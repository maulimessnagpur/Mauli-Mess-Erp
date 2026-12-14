import Payment from '../models/Payment.js'
import Customer from '../models/Customer.js'
import Membership from '../models/Membership.js'
import Notification from '../models/Notification.js'
import { getSetting } from '../models/Setting.js'
import { isCloudinaryConfigured, uploadBufferToCloudinary } from '../config/cloudinary.js'
import { asyncHandler } from '../middleware/auth.js'
import { triggerSubscriptionConfirmedNotifications } from '../services/subscriptionNotificationService.js'

/**
 * GET /api/v1/payments/mine
 */
export const getMyPayments = asyncHandler(async (req, res) => {
  const customer = await Customer.findOne({ userId: req.user._id }).lean()
  if (!customer) return res.json({ success: true, data: [] })

  const list = await Payment.find({ customerId: customer._id }).sort({ createdAt: -1 }).lean()
  res.json({ success: true, data: list })
})

/**
 * POST /api/v1/payments
 * Customer submits UPI payment UTR & optional screenshot proof.
 */
export const submitUpiPayment = asyncHandler(async (req, res) => {
  const customer = await Customer.findOne({ userId: req.user._id })
  if (!customer) return res.status(404).json({ success: false, message: 'Customer record not found' })

  const { amount, utr, notes = '' } = req.body
  const cleanUtr = (utr || '').trim()
  if (!cleanUtr) return res.status(400).json({ success: false, message: 'UTR reference is required' })

  const duplicate = await Payment.findOne({ utr: cleanUtr, status: { $ne: 'rejected' } })
  if (duplicate) {
    return res.status(409).json({ success: false, message: 'Duplicate UTR detected' })
  }

  const screenshotRequired = await getSetting('screenshot_required', false)
  if (screenshotRequired && !req.file && !req.body.proofUrl) {
    return res.status(400).json({ success: false, message: 'Payment screenshot is required' })
  }

  let proofUrl = req.body.proofUrl || null
  if (req.file) {
    if (isCloudinaryConfigured() && req.file.buffer) {
      const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
        folder: 'mauli-mess/payment-proofs',
        publicId: `proof-${cleanUtr}-${Date.now()}`,
      })
      proofUrl = uploaded.url
    } else {
      proofUrl = `/uploads/proofs/${req.file.filename}`
    }
  }

  const payment = await Payment.create({
    customerId: customer._id,
    userId: req.user._id,
    amount: Number(amount),
    type: 'upi',
    utr: cleanUtr,
    proofUrl,
    status: 'pending',
    notes,
  })

  const { sendOwnerPaymentSubmittedEmail, sendCustomerPaymentSubmittedEmail } = await import(
    '../utils/emailService.js'
  )
  const emailPayload = {
    customerName: req.user?.name || 'Member',
    customerEmail: req.user?.email || '',
    customerPhone: req.user?.mobile || 'Not provided',
    deliveryAddress: [customer.address, customer.area].filter(Boolean).join(', ') || 'Nagpur',
    planName: 'Mauli Mess Tiffin Plan',
    mealSlots: 'Lunch + Dinner',
    amountPaid: Number(amount),
    utrNumber: cleanUtr,
    proofUrl,
  }
  void Promise.allSettled([
    sendOwnerPaymentSubmittedEmail(emailPayload),
    sendCustomerPaymentSubmittedEmail(emailPayload),
  ])

  res.status(201).json({ success: true, data: payment })
})

/**
 * POST /api/v1/payments/upload-proof
 * Uploads a customer payment screenshot to Cloudinary (or local storage fallback) and returns the URL.
 */
export const uploadPaymentScreenshot = asyncHandler(async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ success: false, message: 'Payment screenshot file is required' })
  }

  let proofUrl
  let storage = 'local'

  if (isCloudinaryConfigured() && req.file.buffer) {
    const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
      folder: 'mauli-mess/payment-proofs',
      publicId: `proof-${req.user._id}-${Date.now()}`,
    })
    proofUrl = uploaded.url
    storage = 'cloudinary'
  } else {
    proofUrl = `/uploads/proofs/${req.file.filename}`
  }

  res.status(201).json({ success: true, data: { proofUrl, storage } })
})

/**
 * GET /api/v1/payments
 */
export const listPayments = asyncHandler(async (req, res) => {
  const filter = req.query.status ? { status: req.query.status } : {}
  const list = await Payment.find(filter)
    .populate({ path: 'customerId', populate: { path: 'userId', select: 'name mobile email' } })
    .sort({ createdAt: -1 })
    .lean()

  res.json({ success: true, data: list })
})

/**
 * PATCH /api/v1/payments/:id/verify
 * Admin / Super Admin verifies a UPI payment -> activates any pending membership & triggers Email + WhatsApp alerts.
 */
export const verifyPayment = asyncHandler(async (req, res) => {
  const { status, notes = '' } = req.body
  const normalizedStatus = String(status || '').toLowerCase()

  if (!['verified', 'rejected', 'pending'].includes(normalizedStatus)) {
    return res.status(400).json({ success: false, message: 'Invalid verification status' })
  }

  const existing = await Payment.findById(req.params.id)
  if (!existing) return res.status(404).json({ success: false, message: 'Payment not found' })

  const wasAlreadyVerified = existing.status === 'verified'

  existing.status = normalizedStatus
  existing.notes = notes || existing.notes
  existing.verifiedBy = req.user._id
  existing.verifiedAt = normalizedStatus === 'verified' ? new Date() : null
  if (normalizedStatus === 'rejected' && notes) {
    existing.rejectedReason = notes
  }
  await existing.save()

  if (normalizedStatus === 'verified' && !wasAlreadyVerified) {
    // Activate the customer's latest pending membership if one exists
    const pendingMembership = await Membership.findOne({
      customerId: existing.customerId,
      status: 'pending',
    })
      .populate('planId')
      .sort({ createdAt: -1 })

    if (pendingMembership) {
      pendingMembership.status = 'active'
      await pendingMembership.save()

      const slots = pendingMembership.planId?.slots || []
      await Customer.findByIdAndUpdate(existing.customerId, {
        lunchQty: slots.includes('lunch') ? 1 : 0,
        dinnerQty: slots.includes('dinner') ? 1 : 0,
      })
    }

    // Fire-and-forget non-blocking Email + Admin WhatsApp alerts
    void triggerSubscriptionConfirmedNotifications({
      customerId: existing.customerId,
      membershipId: pendingMembership?._id || null,
      paymentId: existing._id,
      utrNumber: existing.utr,
      amountPaid: existing.amount,
    })
  } else if (normalizedStatus === 'rejected') {
    await Notification.create({
      targetRole: 'customer',
      customerId: existing.customerId,
      title: 'Payment Rejected',
      message: `₹${existing.amount} (UTR: ${existing.utr}) was marked rejected${notes ? ` — ${notes}` : '.'}`,
    }).catch(() => {})

    const custDoc = await Customer.findById(existing.customerId).populate('userId').lean()
    if (custDoc?.userId?.email) {
      const { sendCustomerPaymentRejectedEmail } = await import('../utils/emailService.js')
      void sendCustomerPaymentRejectedEmail({
        customerName: custDoc.userId.name || 'Member',
        customerEmail: custDoc.userId.email,
        amountPaid: existing.amount,
        utrNumber: existing.utr,
        reason: notes || 'UTR could not be verified in bank statement',
      }).catch(() => {})
    }
  }

  res.json({ success: true, data: existing })
})

/**
 * POST /api/v1/payments/offline
 */
export const recordOfflinePayment = asyncHandler(async (req, res) => {
  const { customerId, amount, type = 'cash', notes = '' } = req.body
  const cust = await Customer.findById(customerId).lean()
  if (!cust) return res.status(404).json({ success: false, message: 'Customer not found' })

  const payment = await Payment.create({
    customerId,
    userId: cust.userId,
    amount: Number(amount),
    type,
    utr: `${type.toUpperCase()}-${Date.now()}`,
    status: 'verified',
    offlineNote: notes,
    verifiedBy: req.user._id,
    verifiedAt: new Date(),
  })

  void triggerSubscriptionConfirmedNotifications({
    customerId,
    paymentId: payment._id,
    utrNumber: payment.utr,
    amountPaid: payment.amount,
  })

  res.status(201).json({ success: true, data: payment })
})


/**
 * POST /api/v1/payments/notify-confirmed
 * Allows Admin/Super Admin portal to trigger confirmation email & WhatsApp alert directly
 * even when verifying payments from client-synced ERP state.
 */
export const notifyPaymentSubmitted = asyncHandler(async (req, res) => {
  const isStaff = ['super_admin', 'admin', 'manager'].includes(req.user.role)
  const {
    customerName,
    customerEmail,
    customerPhone,
    deliveryAddress,
    planName,
    mealSlots,
    amountPaid,
    utrNumber,
    proofUrl,
  } = req.body

  const cleanUtr = String(utrNumber || '').trim()
  if (!isStaff) {
    if (!cleanUtr) {
      return res.status(400).json({ success: false, message: 'UTR reference is required' })
    }
    const ownCustomer = await Customer.findOne({ userId: req.user._id }).lean()
    const ownPayment = ownCustomer
      ? await Payment.findOne({ customerId: ownCustomer._id, utr: cleanUtr }).lean()
      : null
    if (!ownPayment) {
      return res.status(403).json({
        success: false,
        message: 'A matching submitted payment record is required before sending notifications',
      })
    }
  }

  const {
    sendOwnerPaymentSubmittedEmail,
    sendCustomerPaymentSubmittedEmail,
  } = await import('../utils/emailService.js')

  const payload = isStaff
    ? {
        customerName: customerName || req.user?.name || 'Member',
        customerEmail: customerEmail || req.user?.email || '',
        customerPhone: customerPhone || req.user?.mobile || 'Not provided',
        deliveryAddress: deliveryAddress || 'Nagpur',
        planName: planName || 'Mauli Mess Tiffin Plan',
        mealSlots: mealSlots || 'Lunch + Dinner',
        amountPaid: Number(amountPaid || 0),
        utrNumber: cleanUtr || 'SUBMITTED',
        proofUrl: proofUrl || null,
      }
    : {
        customerName: req.user?.name || customerName || 'Member',
        customerEmail: req.user?.email || '',
        customerPhone: req.user?.mobile || 'Not provided',
        deliveryAddress: deliveryAddress || 'Nagpur',
        planName: planName || 'Mauli Mess Tiffin Plan',
        mealSlots: mealSlots || 'Lunch + Dinner',
        amountPaid: Number(amountPaid || 0),
        utrNumber: cleanUtr,
        proofUrl: proofUrl || null,
      }

  const [ownerEmailResult, customerEmailResult] = await Promise.allSettled([
    sendOwnerPaymentSubmittedEmail(payload),
    sendCustomerPaymentSubmittedEmail(payload),
  ])

  res.json({
    success: true,
    ownerEmail:
      ownerEmailResult.status === 'fulfilled'
        ? ownerEmailResult.value
        : { sent: false, error: ownerEmailResult.reason?.message },
    customerEmail:
      customerEmailResult.status === 'fulfilled'
        ? customerEmailResult.value
        : { sent: false, error: customerEmailResult.reason?.message },
  })
})

export const notifyPaymentConfirmed = asyncHandler(async (req, res) => {
  const {
    customerName,
    customerEmail,
    customerPhone,
    deliveryAddress,
    planName,
    mealSlots,
    durationDays,
    startDate,
    endDate,
    amountPaid,
    utrNumber,
  } = req.body

  const {
    sendCustomerConfirmationEmail,
    sendOwnerPaymentVerifiedEmail,
  } = await import('../utils/emailService.js')
  const { sendAdminWhatsAppAlert } = await import('../utils/whatsappService.js')

  let resolvedEmail = customerEmail || ''
  let resolvedEndDate = endDate || ''
  let resolvedStartDate = startDate || new Date().toISOString().slice(0, 10)
  let mapsLink = `https://maps.google.com/?q=${encodeURIComponent(deliveryAddress || 'Nagpur')}`

  if (customerEmail || customerPhone) {
    const User = (await import('../models/User.js')).default
    const cleanEmail = customerEmail ? String(customerEmail).trim().toLowerCase() : ''
    const cleanPhone = customerPhone ? String(customerPhone).replace(/^\+91/, '').trim() : ''
    const userDoc =
      (cleanEmail && (await User.findOne({ email: cleanEmail }).lean())) ||
      (cleanPhone && (await User.findOne({ mobile: cleanPhone }).lean()))
    if (userDoc) {
      if (!resolvedEmail && userDoc.email) resolvedEmail = userDoc.email
      const custDoc = await Customer.findOne({ userId: userDoc._id }).lean()
      if (custDoc) {
        if (typeof custDoc.lat === 'number' && typeof custDoc.lng === 'number') {
          mapsLink = `https://maps.google.com/?q=${custDoc.lat},${custDoc.lng}`
        }
        const activeMem = await Membership.findOne({ customerId: custDoc._id })
          .sort({ createdAt: -1 })
          .lean()
        if (activeMem) {
          if (!resolvedEndDate && activeMem.endDate) {
            resolvedEndDate = new Date(activeMem.endDate).toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })
          }
          if (!startDate && activeMem.startDate) {
            resolvedStartDate = new Date(activeMem.startDate).toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
            })
          }
        }
      }
    }
  }

  if (!resolvedEndDate && durationDays) {
    const computedEnd = new Date()
    computedEnd.setDate(computedEnd.getDate() + Number(durationDays))
    resolvedEndDate = computedEnd.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  }

  const payload = {
    customerName: customerName || 'Valued Member',
    customerPhone: customerPhone || 'Not provided',
    customerEmail: resolvedEmail,
    deliveryAddress: deliveryAddress || 'Nagpur',
    googleMapsLink: mapsLink,
    planName: planName || 'Mauli Mess Tiffin Plan',
    mealSlots: mealSlots || 'Lunch + Dinner',
    durationDays: durationDays || 30,
    startDate: resolvedStartDate,
    endDate: resolvedEndDate,
    amountPaid: Number(amountPaid || 0),
    utrNumber: utrNumber || 'CONFIRMED',
  }

  const [emailResult, ownerEmailResult, whatsappResult] = await Promise.allSettled([
    sendCustomerConfirmationEmail(payload),
    sendOwnerPaymentVerifiedEmail(payload),
    sendAdminWhatsAppAlert(payload),
  ])

  res.json({
    success: true,
    email: emailResult.status === 'fulfilled' ? emailResult.value : { sent: false, error: emailResult.reason?.message },
    ownerEmail:
      ownerEmailResult.status === 'fulfilled'
        ? ownerEmailResult.value
        : { sent: false, error: ownerEmailResult.reason?.message },
    whatsapp: whatsappResult.status === 'fulfilled' ? whatsappResult.value : { sent: false, error: whatsappResult.reason?.message },
  })
})


/**
 * POST /api/v1/payments/sync
 * Persists a frontend-submitted or verified payment record into MongoDB Payment collection
 * (upserts by UTR when owned by the same customer; enforces RBAC so only staff can verify/reject).
 */
export const syncPaymentRecord = asyncHandler(async (req, res) => {
  const isStaff = ['super_admin', 'admin', 'manager'].includes(req.user.role)
  const {
    customerEmail,
    customerMobile,
    amount,
    type = 'upi',
    utr,
    proofUrl = null,
    status = 'pending',
    notes = '',
  } = req.body

  const cleanUtr = String(utr || '').trim()
  if (!cleanUtr) {
    return res.status(400).json({ success: false, message: 'UTR is required' })
  }

  let targetUser = req.user
  if ((customerEmail || customerMobile) && isStaff) {
    const User = (await import('../models/User.js')).default
    const foundUser =
      (customerEmail && (await User.findOne({ email: customerEmail.toLowerCase().trim() }))) ||
      (customerMobile && (await User.findOne({ mobile: customerMobile.trim() })))
    if (foundUser) targetUser = foundUser
  }

  let customer = await Customer.findOne({ userId: targetUser._id })
  if (!customer) {
    customer = await Customer.create({
      userId: targetUser._id,
      area: 'Dharampeth',
      address: 'Dharampeth, Nagpur',
    })
  }

  const existingByUtr = await Payment.findOne({ utr: cleanUtr }).lean()
  if (existingByUtr && String(existingByUtr.customerId) !== String(customer._id)) {
    return res.status(409).json({
      success: false,
      message: 'Duplicate UTR detected for another customer',
    })
  }

  // Customers may only submit/sync pending UPI payments; only staff can mark verified/rejected
  const normalizedStatus = isStaff
    ? ['pending', 'verified', 'rejected', 'pending_payment'].includes(status)
      ? status
      : 'pending'
    : 'pending'

  const normalizedType = isStaff
    ? ['upi', 'cash', 'other'].includes(type)
      ? type
      : 'upi'
    : 'upi'

  const wasAlreadyVerified = existingByUtr?.status === 'verified'

  const payment = await Payment.findOneAndUpdate(
    { utr: cleanUtr },
    {
      $set: {
        customerId: customer._id,
        userId: targetUser._id,
        amount: Number(amount || 0),
        type: normalizedType,
        utr: cleanUtr,
        ...(proofUrl ? { proofUrl } : {}),
        status: normalizedStatus,
        notes: notes || 'Synced from Mauli Mess Portal',
        ...(normalizedStatus === 'verified'
          ? { verifiedBy: req.user._id, verifiedAt: new Date() }
          : {}),
        ...(normalizedStatus === 'rejected' && notes
          ? { rejectedReason: notes, verifiedBy: req.user._id, verifiedAt: null }
          : {}),
      },
    },
    { upsert: true, new: true }
  )

  if (normalizedStatus === 'pending' && !existingByUtr) {
    await Notification.create({
      targetRole: 'admin',
      customerId: customer._id,
      title: 'New UPI Proof Submitted',
      message: `${targetUser.name || 'Member'} submitted ₹${Number(amount || 0)} (UTR: ${cleanUtr}) for verification.`,
    }).catch(() => {})
  }

  if (isStaff && normalizedStatus === 'verified' && !wasAlreadyVerified) {
    const pendingMembership = await Membership.findOne({
      customerId: customer._id,
      status: 'pending',
    })
      .populate('planId')
      .sort({ createdAt: -1 })

    if (pendingMembership) {
      pendingMembership.status = 'active'
      await pendingMembership.save()

      const slots = pendingMembership.planId?.slots || []
      await Customer.findByIdAndUpdate(customer._id, {
        lunchQty: slots.includes('lunch') ? 1 : 0,
        dinnerQty: slots.includes('dinner') ? 1 : 0,
      })
    }

    await Notification.create({
      targetRole: 'customer',
      customerId: customer._id,
      title: 'Payment verified',
      message: `₹${Number(amount || 0)} (UTR: ${cleanUtr}) was marked verified.`,
    }).catch(() => {})
  } else if (isStaff && normalizedStatus === 'rejected') {
    await Notification.create({
      targetRole: 'customer',
      customerId: customer._id,
      title: 'Payment rejected',
      message: `₹${Number(amount || 0)} (UTR: ${cleanUtr}) was marked rejected${notes ? ` — ${notes}` : '.'}`,
    }).catch(() => {})

    if (targetUser.email) {
      const { sendCustomerPaymentRejectedEmail } = await import('../utils/emailService.js')
      void sendCustomerPaymentRejectedEmail({
        customerName: targetUser.name || 'Member',
        customerEmail: targetUser.email,
        amountPaid: Number(amount || 0),
        utrNumber: cleanUtr,
        reason: notes || 'UTR could not be verified in bank statement',
      }).catch(() => {})
    }
  }

  res.status(201).json({ success: true, data: payment })
})

export default {
  getMyPayments,
  submitUpiPayment,
  listPayments,
  verifyPayment,
  recordOfflinePayment,
}
