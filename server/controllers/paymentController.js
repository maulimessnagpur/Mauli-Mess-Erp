import Payment from '../models/Payment.js'
import Customer from '../models/Customer.js'
import Membership from '../models/Membership.js'
import { getSetting } from '../models/Setting.js'
import { isCloudinaryConfigured, uploadBufferToCloudinary } from '../config/cloudinary.js'
import { asyncHandler } from '../middleware/auth.js'
import { triggerSubscriptionConfirmedNotifications } from '../services/subscriptionNotificationService.js'
import { validateCustomerDeliveryEligibility } from '../utils/deliveryAreaCheck.js'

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

  const eligibility = await validateCustomerDeliveryEligibility(customer)
  if (!eligibility.ok) {
    return res.status(eligibility.statusCode || 400).json({ success: false, message: eligibility.message })
  }

  const { amount, utr, notes = '' } = req.body
  const cleanUtr = (utr || '').trim()
  if (!cleanUtr) return res.status(400).json({ success: false, message: 'UTR reference is required' })

  const activeMembership = await Membership.findOne({
    customerId: customer._id,
    status: 'active',
  }).sort({ createdAt: -1 })
  if (activeMembership && Number(activeMembership.monthlyCharges || 0) > 0) {
    const verifiedAgg = await Payment.aggregate([
      { $match: { customerId: customer._id, status: 'verified' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ])
    const paidTotal = verifiedAgg[0]?.total || 0
    if (paidTotal >= Number(activeMembership.monthlyCharges || 0)) {
      return res.status(403).json({
        success: false,
        message: 'Payment is already completed and verified. You cannot update payment once completed.',
      })
    }
  }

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
async function resolveCustomerRecipientEmail({ customerEmail, customerPhone, customerName, utrNumber, fallbackUser }) {
  const direct = String(customerEmail || '').trim().toLowerCase()
  if (direct && direct.includes('@')) return direct

  const User = (await import('../models/User.js')).default
  const cleanUtr = String(utrNumber || '').trim()
  if (cleanUtr) {
    const payDoc = await Payment.findOne({ utr: cleanUtr })
      .populate('userId', 'email clerkId')
      .populate({ path: 'customerId', populate: { path: 'userId', select: 'email clerkId' } })
      .lean()
    const payEmail = payDoc?.userId?.email || payDoc?.customerId?.userId?.email
    if (payEmail && String(payEmail).includes('@')) return String(payEmail).trim().toLowerCase()

    const clerkId = payDoc?.userId?.clerkId || payDoc?.customerId?.userId?.clerkId
    if (clerkId && !String(clerkId).startsWith('cust_')) {
      try {
        const { clerkClient } = await import('@clerk/express')
        const cu = await clerkClient.users.getUser(clerkId)
        const cEmail =
          cu.emailAddresses?.find((e) => e.id === cu.primaryEmailAddressId)?.emailAddress ||
          cu.emailAddresses?.[0]?.emailAddress
        if (cEmail && cEmail.includes('@')) {
          await User.updateOne({ clerkId }, { $set: { email: cEmail.trim().toLowerCase() } })
          return cEmail.trim().toLowerCase()
        }
      } catch {
        // ignore Clerk lookup errors
      }
    }
  }

  const cleanMobile = String(customerPhone || '').replace(/\D/g, '')
  if (cleanMobile) {
    const userByPhone = await User.findOne({ mobile: cleanMobile }).lean()
    if (userByPhone?.email && String(userByPhone.email).includes('@')) {
      return String(userByPhone.email).trim().toLowerCase()
    }
  }

  if (customerName) {
    const userByName = await User.findOne({
      name: new RegExp(`^${String(customerName).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
      role: 'customer',
    }).lean()
    if (userByName?.email && String(userByName.email).includes('@')) {
      return String(userByName.email).trim().toLowerCase()
    }
  }

  if (fallbackUser?.email && String(fallbackUser.email).includes('@')) {
    return String(fallbackUser.email).trim().toLowerCase()
  }

  return ''
}

export const notifyPaymentSubmitted = asyncHandler(async (req, res) => {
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

  const { sendOwnerPaymentSubmittedEmail } = await import('../utils/emailService.js')
  const resolvedEmail = await resolveCustomerRecipientEmail({
    customerEmail,
    customerPhone,
    customerName,
    utrNumber,
    fallbackUser: req.user,
  })

  const payload = {
    customerName: customerName || req.user?.name || 'Member',
    customerEmail: resolvedEmail,
    customerPhone: customerPhone || req.user?.mobile || 'Not provided',
    deliveryAddress: deliveryAddress || 'Nagpur',
    planName: planName || 'Mauli Mess Tiffin Plan',
    mealSlots: mealSlots || 'Lunch + Dinner',
    amountPaid: Number(amountPaid || 0),
    utrNumber: utrNumber || 'SUBMITTED',
    proofUrl: proofUrl || null,
  }

  const ownerEmail = await sendOwnerPaymentSubmittedEmail(payload)

  res.json({
    success: true,
    ownerEmail,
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

  const { sendCustomerConfirmationEmail } = await import('../utils/emailService.js')
  const { sendAdminWhatsAppAlert } = await import('../utils/whatsappService.js')

  const resolvedEmail = await resolveCustomerRecipientEmail({
    customerEmail,
    customerPhone,
    customerName,
    utrNumber,
  })

  const payload = {
    customerName: customerName || 'Valued Member',
    customerPhone: customerPhone || 'Not provided',
    customerEmail: resolvedEmail,
    deliveryAddress: deliveryAddress || 'Nagpur',
    googleMapsLink: `https://maps.google.com/?q=${encodeURIComponent(deliveryAddress || 'Nagpur')}`,
    planName: planName || 'Mauli Mess Tiffin Plan',
    mealSlots: mealSlots || 'Lunch + Dinner',
    durationDays: durationDays || 30,
    startDate: startDate || new Date().toISOString().slice(0, 10),
    endDate: endDate || '',
    amountPaid: Number(amountPaid || 0),
    utrNumber: utrNumber || 'CONFIRMED',
  }

  const [emailResult, whatsappResult] = await Promise.allSettled([
    sendCustomerConfirmationEmail(payload),
    sendAdminWhatsAppAlert(payload),
  ])

  res.json({
    success: true,
    email: emailResult.status === 'fulfilled' ? emailResult.value : { sent: false, error: emailResult.reason?.message },
    whatsapp: whatsappResult.status === 'fulfilled' ? whatsappResult.value : { sent: false, error: whatsappResult.reason?.message },
  })
})


/**
 * POST /api/v1/payments/sync
 * Persists a frontend-submitted or verified payment record into MongoDB Payment collection
 * (upserts by UTR so duplicate submissions update status cleanly without E11000 errors).
 */
export const syncPaymentRecord = asyncHandler(async (req, res) => {
  const {
    customerDbId,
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

  const existingByUtr = await Payment.findOne({ utr: cleanUtr })
  if (existingByUtr && existingByUtr.status === 'verified' && req.user.role === 'customer') {
    return res.status(403).json({
      success: false,
      message: 'Payment is already completed and verified. You cannot update payment once completed.',
    })
  }

  let customer = null
  let targetUserId = existingByUtr?.userId || null

  if (existingByUtr?.customerId) {
    customer = await Customer.findById(existingByUtr.customerId)
  }

  if (!customer && customerDbId && /^[a-f\d]{24}$/i.test(String(customerDbId))) {
    customer = await Customer.findById(customerDbId)
    if (customer) targetUserId = customer.userId
  }

  if (!customer) {
    let targetUser = req.user
    if ((customerEmail || customerMobile) && ['super_admin', 'admin', 'manager'].includes(req.user.role)) {
      const User = (await import('../models/User.js')).default
      const cleanEmail = String(customerEmail || '').toLowerCase().trim()
      const cleanMobile = String(customerMobile || '').replace(/\D/g, '').replace(/^91(?=[6-9]\d{9}$)/, '')
      const foundUser =
        (cleanEmail && (await User.findOne({ email: cleanEmail }))) ||
        (cleanMobile && (await User.findOne({ mobile: cleanMobile })))
      if (foundUser) targetUser = foundUser
    }
    targetUserId = targetUser._id
    customer = await Customer.findOne({ userId: targetUser._id })
    if (!customer) {
      customer = await Customer.create({
        userId: targetUser._id,
        area: 'Dharampeth',
        address: 'Dharampeth, Nagpur',
      })
    }
  }

  const normalizedStatus = ['pending', 'verified', 'rejected', 'pending_payment'].includes(status)
    ? status
    : 'pending'

  const payment = await Payment.findOneAndUpdate(
    { utr: cleanUtr },
    {
      $set: {
        customerId: customer._id,
        userId: targetUserId || customer.userId,
        amount: Number(amount || 0),
        type: ['upi', 'cash', 'other'].includes(type) ? type : 'upi',
        utr: cleanUtr,
        ...(proofUrl ? { proofUrl } : {}),
        status: normalizedStatus,
        notes: notes || 'Synced from Mauli Mess Portal',
        ...(normalizedStatus === 'verified'
          ? { verifiedBy: req.user._id, verifiedAt: new Date() }
          : {}),
      },
    },
    { upsert: true, new: true }
  )

  // Activate any pending membership once payment is verified
  if (normalizedStatus === 'verified') {
    const pendingMembership = await Membership.findOne({
      customerId: customer._id,
      status: 'pending',
    })
      .populate('planId')
      .sort({ createdAt: -1 })

    if (pendingMembership) {
      const verifiedAgg = await Payment.aggregate([
        { $match: { customerId: customer._id, status: 'verified' } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ])
      const totalVerifiedPaid = verifiedAgg[0]?.total || Number(amount || 0)
      if (totalVerifiedPaid >= Number(pendingMembership.monthlyCharges || 0)) {
        pendingMembership.status = 'active'
        await pendingMembership.save()

        const slots = pendingMembership.planId?.slots || []
        await Customer.findByIdAndUpdate(customer._id, {
          lunchQty: slots.includes('lunch') ? Math.max(1, customer.lunchQty || 1) : 0,
          dinnerQty: slots.includes('dinner') ? Math.max(1, customer.dinnerQty || 1) : 0,
        })
      }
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
