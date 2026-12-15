import Membership from '../models/Membership.js'
import Plan from '../models/Plan.js'
import Customer from '../models/Customer.js'
import Payment from '../models/Payment.js'
import { asyncHandler } from '../middleware/auth.js'
import { triggerSubscriptionConfirmedNotifications } from '../services/subscriptionNotificationService.js'
import { validateCustomerDeliveryEligibility } from '../utils/deliveryAreaCheck.js'

/**
 * GET /api/v1/memberships/mine
 */
export const getMyMembership = asyncHandler(async (req, res) => {
  const customer = await Customer.findOne({ userId: req.user._id }).lean()
  if (!customer) return res.json({ success: true, data: null })

  const membership = await Membership.findOne({ customerId: customer._id })
    .populate('planId')
    .sort({ createdAt: -1 })
    .lean()

  res.json({ success: true, data: membership })
})

/**
 * GET /api/v1/memberships
 */
export const listMemberships = asyncHandler(async (req, res) => {
  const filter = req.query.status ? { status: req.query.status } : {}
  const list = await Membership.find(filter)
    .populate({ path: 'customerId', populate: { path: 'userId', select: 'name mobile email' } })
    .populate('planId')
    .sort({ endDate: 1 })
    .lean()

  res.json({ success: true, data: list })
})

/**
 * POST /api/v1/memberships/purchase
 * Customer self-purchase or renewal of a subscription plan.
 * Activates immediately when verified/gateway-paid or creates pending verification record.
 */
export const purchaseSubscription = asyncHandler(async (req, res) => {
  const customer = await Customer.findOne({ userId: req.user._id })
  if (!customer) {
    return res.status(404).json({ success: false, message: 'Customer profile not found' })
  }

  const eligibility = await validateCustomerDeliveryEligibility(customer)
  if (!eligibility.ok) {
    return res.status(eligibility.statusCode || 400).json({ success: false, message: eligibility.message })
  }

  const {
    planId,
    startDate = new Date(),
    utrNumber,
    transactionId,
    paymentMethod = 'upi',
    autoActivate = true,
  } = req.body

  const plan = await Plan.findById(planId)
  if (!plan || !plan.active) {
    return res.status(404).json({ success: false, message: 'Selected plan not found or inactive' })
  }

  const start = new Date(startDate)
  const end = new Date(start)
  end.setDate(end.getDate() + plan.durationDays)

  const cleanRef = (utrNumber || transactionId || `${paymentMethod.toUpperCase()}-${Date.now()}`).trim()
  const isConfirmed = Boolean(autoActivate)

  const membership = await Membership.create({
    customerId: customer._id,
    planId: plan._id,
    startDate: start,
    endDate: end,
    renewalDate: end,
    status: isConfirmed ? 'active' : 'pending',
    monthlyCharges: plan.price,
  })

  const payment = await Payment.create({
    customerId: customer._id,
    userId: req.user._id,
    amount: plan.price,
    type: ['upi', 'cash', 'other'].includes(paymentMethod) ? paymentMethod : 'upi',
    utr: cleanRef,
    status: isConfirmed ? 'verified' : 'pending',
    verifiedAt: isConfirmed ? new Date() : null,
    notes: `Subscription purchase: ${plan.name}`,
  })

  if (isConfirmed) {
    await Customer.findByIdAndUpdate(customer._id, {
      lunchQty: plan.slots.includes('lunch') ? 1 : 0,
      dinnerQty: plan.slots.includes('dinner') ? 1 : 0,
    })

    // Fire-and-forget non-blocking Email + Admin WhatsApp alerts
    void triggerSubscriptionConfirmedNotifications({
      customerId: customer._id,
      membershipId: membership._id,
      paymentId: payment._id,
      utrNumber: cleanRef,
      amountPaid: plan.price,
    })
  }

  res.status(201).json({
    success: true,
    data: { membership, payment },
  })
})

/**
 * POST /api/v1/memberships
 * Admin / Manager assigns or activates a customer membership directly.
 */
export const activateSubscriptionByAdmin = asyncHandler(async (req, res) => {
  const {
    customerId,
    planId,
    startDate = new Date(),
    adjustment = 0,
    reason = '',
    utrNumber = null,
  } = req.body

  const plan = await Plan.findById(planId)
  if (!plan) return res.status(404).json({ success: false, message: 'Plan not found' })

  const start = new Date(startDate)
  const end = new Date(start)
  end.setDate(end.getDate() + plan.durationDays)

  const finalCharge = Math.max(0, plan.price + Number(adjustment || 0))

  const membership = await Membership.create({
    customerId,
    planId,
    startDate: start,
    endDate: end,
    renewalDate: end,
    status: 'active',
    monthlyCharges: finalCharge,
    adjustmentHistory: adjustment
      ? [{ amountChange: Number(adjustment), reason, adjustedBy: req.user._id }]
      : [],
  })

  await Customer.findByIdAndUpdate(customerId, {
    lunchQty: plan.slots.includes('lunch') ? 1 : 0,
    dinnerQty: plan.slots.includes('dinner') ? 1 : 0,
  })

  // Fire-and-forget non-blocking Email + Admin WhatsApp alerts
  void triggerSubscriptionConfirmedNotifications({
    customerId,
    membershipId: membership._id,
    utrNumber,
    amountPaid: finalCharge,
  })

  res.status(201).json({ success: true, data: membership })
})

export default {
  getMyMembership,
  listMemberships,
  purchaseSubscription,
  activateSubscriptionByAdmin,
}
