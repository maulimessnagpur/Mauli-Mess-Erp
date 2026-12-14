import Customer from '../models/Customer.js'
import Membership from '../models/Membership.js'
import Payment from '../models/Payment.js'
import Notification from '../models/Notification.js'
import { sendCustomerConfirmationEmail, sendOwnerPaymentVerifiedEmail } from '../utils/emailService.js'
import { sendAdminWhatsAppAlert } from '../utils/whatsappService.js'
import logger from '../utils/logger.js'

const SLOT_LABELS = {
  breakfast: 'Breakfast',
  lunch: 'Lunch',
  dinner: 'Dinner',
}

function formatIndianDate(dateValue) {
  if (!dateValue) return 'N/A'
  const date = new Date(dateValue)
  if (Number.isNaN(date.getTime())) return String(dateValue)
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

function formatMealSlots(slots) {
  if (!Array.isArray(slots) || slots.length === 0) return 'Lunch & Dinner'
  return slots.map((slot) => SLOT_LABELS[slot.toLowerCase()] || slot).join(' + ')
}

function buildGoogleMapsLink(customer, user) {
  const defaultLoc = Array.isArray(user?.locations)
    ? user.locations.find((l) => l.isDefault) || user.locations[0]
    : null

  const lat = customer?.lat ?? defaultLoc?.latitude
  const lng = customer?.lng ?? defaultLoc?.longitude

  if (typeof lat === 'number' && typeof lng === 'number' && !Number.isNaN(lat) && !Number.isNaN(lng)) {
    return `https://maps.google.com/?q=${lat},${lng}`
  }

  const addressText = [customer?.address, customer?.area, 'Nagpur'].filter(Boolean).join(', ')
  return `https://maps.google.com/?q=${encodeURIComponent(addressText)}`
}

/**
 * Hydrates Customer, User, Membership, Plan, and Payment data, records in-app notifications,
 * and dispatches Customer Email + Admin/Staff WhatsApp alerts concurrently via Promise.allSettled.
 */
export async function triggerSubscriptionConfirmedNotifications({
  customerId,
  membershipId = null,
  paymentId = null,
  utrNumber = null,
  amountPaid = null,
}) {
  try {
    const customer = await Customer.findById(customerId).populate('userId').lean()
    if (!customer) {
      logger.warn('Notification pipeline aborted: Customer not found', { customerId })
      return null
    }

    const user = customer.userId || {}

    const membershipQuery = membershipId
      ? Membership.findById(membershipId)
      : Membership.findOne({ customerId: customer._id, status: 'active' }).sort({ createdAt: -1 })

    const membership = await membershipQuery.populate('planId').lean()

    const payment = paymentId
      ? await Payment.findById(paymentId).lean()
      : await Payment.findOne({ customerId: customer._id, status: 'verified' })
          .sort({ verifiedAt: -1, createdAt: -1 })
          .lean()

    const plan = membership?.planId || {}
    const defaultLoc = Array.isArray(user.locations)
      ? user.locations.find((l) => l.isDefault) || user.locations[0]
      : null

    const deliveryAddress =
      [customer.address || defaultLoc?.address, customer.area || defaultLoc?.area]
        .filter(Boolean)
        .join(', ') || 'Nagpur'

    const payload = {
      customerName: user.name || customer.businessName || 'Valued Member',
      customerPhone: user.mobile || customer.alternateContact?.mobile || 'Not provided',
      customerEmail: user.email || '',
      deliveryAddress,
      googleMapsLink: buildGoogleMapsLink(customer, user),
      planName: plan.name || 'Mauli Mess Tiffin Plan',
      mealSlots: formatMealSlots(plan.slots),
      durationDays: plan.durationDays || null,
      startDate: formatIndianDate(membership?.startDate || new Date()),
      endDate: formatIndianDate(membership?.endDate),
      amountPaid: amountPaid ?? payment?.amount ?? membership?.monthlyCharges ?? plan.price ?? 0,
      utrNumber: utrNumber || payment?.utr || 'DIRECT-ACTIVATION',
    }

    // Persist in-app dashboard notifications alongside external Email & WhatsApp channels
    const inAppPromise = Notification.insertMany([
      {
        targetRole: 'admin',
        customerId: customer._id,
        title: `New Subscription: ${payload.customerName}`,
        message: `${payload.planName} (${payload.mealSlots}) · ₹${Number(
          payload.amountPaid
        ).toLocaleString('en-IN')} · ${customer.area || 'Nagpur'}`,
      },
      {
        targetRole: 'customer',
        customerId: customer._id,
        title: 'Subscription Confirmed 🍱',
        message: `Your ${payload.planName} (${payload.mealSlots}) is active from ${payload.startDate} to ${payload.endDate}.`,
      },
    ])

    const [emailResult, ownerEmailResult, whatsappResult, inAppResult] = await Promise.allSettled([
      sendCustomerConfirmationEmail(payload),
      sendOwnerPaymentVerifiedEmail(payload),
      sendAdminWhatsAppAlert(payload),
      inAppPromise,
    ])

    if (emailResult.status === 'rejected') {
      logger.error('Customer confirmation email failed', {
        customerId,
        error: emailResult.reason?.message,
      })
    }

    if (ownerEmailResult.status === 'rejected') {
      logger.error('Owner payment-verified email failed', {
        customerId,
        error: ownerEmailResult.reason?.message,
      })
    }

    if (whatsappResult.status === 'rejected') {
      logger.error('Admin WhatsApp alert failed', {
        customerId,
        error: whatsappResult.reason?.message,
      })
    }

    if (inAppResult.status === 'rejected') {
      logger.error('In-app notification persistence failed', {
        customerId,
        error: inAppResult.reason?.message,
      })
    }

    return {
      payload,
      email: emailResult.status === 'fulfilled' ? emailResult.value : { sent: false, error: emailResult.reason?.message },
      ownerEmail: ownerEmailResult.status === 'fulfilled' ? ownerEmailResult.value : { sent: false, error: ownerEmailResult.reason?.message },
      whatsapp:
        whatsappResult.status === 'fulfilled'
          ? whatsappResult.value
          : { sent: false, error: whatsappResult.reason?.message },
    }
  } catch (err) {
    logger.error('Unexpected error in triggerSubscriptionConfirmedNotifications', {
      customerId,
      membershipId,
      paymentId,
      error: err.message,
    })
    return null
  }
}

export default {
  triggerSubscriptionConfirmedNotifications,
}
