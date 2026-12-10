import express from 'express'
import Membership from '../models/Membership.js'
import Plan from '../models/Plan.js'
import Customer from '../models/Customer.js'
import { authenticate, authorize, asyncHandler } from '../middleware/auth.js'

const router = express.Router()

router.get(
  '/mine',
  authenticate,
  asyncHandler(async (req, res) => {
    const customer = await Customer.findOne({ userId: req.user._id }).lean()
    if (!customer) return res.json({ success: true, data: null })
    const membership = await Membership.findOne({ customerId: customer._id })
      .populate('planId')
      .sort({ createdAt: -1 })
      .lean()
    res.json({ success: true, data: membership })
  })
)

router.get(
  '/',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (req, res) => {
    const filter = req.query.status ? { status: req.query.status } : {}
    const list = await Membership.find(filter)
      .populate({ path: 'customerId', populate: { path: 'userId', select: 'name mobile' } })
      .populate('planId')
      .sort({ endDate: 1 })
      .lean()
    res.json({ success: true, data: list })
  })
)

router.post(
  '/',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (req, res) => {
    const { customerId, planId, startDate = new Date(), adjustment = 0, reason = '' } = req.body
    const plan = await Plan.findById(planId)
    if (!plan) return res.status(404).json({ success: false, message: 'Plan not found' })

    const start = new Date(startDate)
    const end = new Date(start)
    end.setDate(end.getDate() + plan.durationDays)

    const membership = await Membership.create({
      customerId,
      planId,
      startDate: start,
      endDate: end,
      renewalDate: end,
      status: 'active',
      monthlyCharges: Math.max(0, plan.price + Number(adjustment || 0)),
      adjustmentHistory: adjustment
        ? [{ amountChange: Number(adjustment), reason, adjustedBy: req.user._id }]
        : [],
    })

    await Customer.findByIdAndUpdate(customerId, {
      lunchQty: plan.slots.includes('lunch') ? 1 : 0,
      dinnerQty: plan.slots.includes('dinner') ? 1 : 0,
    })

    res.status(201).json({ success: true, data: membership })
  })
)

export default router
