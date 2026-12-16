import express from 'express'
import MealRequest from '../models/MealRequest.js'
import Customer from '../models/Customer.js'
import Membership from '../models/Membership.js'
import { getSetting } from '../models/Setting.js'
import { authenticate, authorize, asyncHandler } from '../middleware/auth.js'

const router = express.Router()

router.get(
  '/mine',
  authenticate,
  asyncHandler(async (req, res) => {
    const customer = await Customer.findOne({ userId: req.user._id }).lean()
    if (!customer) return res.json({ success: true, data: [] })
    const list = await MealRequest.find({ customerId: customer._id }).sort({ createdAt: -1 }).lean()
    res.json({ success: true, data: list })
  })
)

router.post(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const customer = await Customer.findOne({ userId: req.user._id })
    if (!customer) return res.status(404).json({ success: false, message: 'Customer profile not found' })

    const { requestType, startDate, endDate, slot = 'lunch', quantity = 1, notes = '' } = req.body
    if (slot === 'breakfast') {
      return res.status(400).json({ success: false, message: 'Only lunch and dinner slots are available' })
    }

    const reqStart = new Date(startDate)
    const todayStart = new Date()
    todayStart.setUTCHours(0, 0, 0, 0)
    if (reqStart < todayStart) {
      return res.status(400).json({ success: false, message: 'Cannot submit meal requests for past dates' })
    }

    const pauseApproval = await getSetting('pause_approval_required', true)
    const autoApprove = requestType === 'pause' && pauseApproval === false

    const slotsList = slot === 'both' ? ['lunch', 'dinner'] : [slot]
    const days = slotsList.map((s) => ({ date: reqStart, slot: s, quantity: Number(quantity) || 1 }))

    const doc = await MealRequest.create({
      customerId: customer._id,
      requestType,
      startDate: reqStart,
      endDate: endDate ? new Date(endDate) : reqStart,
      days,
      notes,
      status: autoApprove ? 'approved' : 'pending',
    })

    res.status(201).json({ success: true, data: doc })
  })
)

router.get(
  '/',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (_req, res) => {
    const list = await MealRequest.find()
      .populate({ path: 'customerId', populate: { path: 'userId', select: 'name mobile' } })
      .sort({ createdAt: -1 })
      .lean()
    res.json({ success: true, data: list })
  })
)

router.patch(
  '/:id/decide',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (req, res) => {
    const { status, adminNotes = '' } = req.body
    const doc = await MealRequest.findByIdAndUpdate(
      req.params.id,
      { status, adminNotes, processedBy: req.user._id, processedAt: new Date() },
      { new: true }
    )
    if (!doc) return res.status(404).json({ success: false, message: 'Request not found' })

    if (status === 'approved' && doc.requestType === 'skip') {
      const policy = await getSetting('skipDayPolicy', await getSetting('skip_day_policy', 'extend_end_date'))
      const spanDays = (sDate, eDate) => {
        const d1 = new Date(sDate)
        const d2 = new Date(eDate || sDate)
        if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime()) || d2 < d1) return 1
        return Math.floor((d2.getTime() - d1.getTime()) / (24 * 60 * 60 * 1000)) + 1
      }
      const currentDays = spanDays(doc.startDate, doc.endDate)
      if (policy === 'extend_end_date') {
        const membership = await Membership.findOne({ customerId: doc.customerId, status: 'active' }).sort({ createdAt: -1 })
        if (membership) {
          const threshold = Number(await getSetting('minSkipDaysForExtension', await getSetting('min_skip_days_for_extension', 3)))
          const configuredExtendDays = Number(await getSetting('skipExtensionDays', await getSetting('skip_extension_days', 0)))
          const otherApproved = await MealRequest.find({
            customerId: doc.customerId,
            requestType: 'skip',
            status: 'approved',
            _id: { $ne: doc._id },
            ...(membership.startDate ? { startDate: { $gte: membership.startDate } } : {}),
          }).lean()
          const prevDays = otherApproved.reduce((sum, r) => sum + spanDays(r.startDate, r.endDate), 0)
          const totalDays = prevDays + currentDays
          if (totalDays > threshold) {
            const extendBy =
              configuredExtendDays > 0
                ? configuredExtendDays
                : prevDays <= threshold
                  ? totalDays
                  : currentDays
            membership.endDate = new Date(membership.endDate.getTime() + extendBy * 24 * 60 * 60 * 1000)
            await membership.save()
          }
        }
      } else if (policy === 'create_credit') {
        const extraPrice = await getSetting('extra_tiffin_price', 75)
        await Customer.findByIdAndUpdate(doc.customerId, { $inc: { creditAmount: extraPrice * currentDays } })
      }
    }

    res.json({ success: true, data: doc })
  })
)

router.delete(
  '/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const customer = await Customer.findOne({ userId: req.user._id })
    const deleted = await MealRequest.findOneAndDelete({
      _id: req.params.id,
      customerId: customer?._id,
      status: 'pending',
    })
    if (!deleted) return res.status(404).json({ success: false, message: 'Pending request not found' })
    res.json({ success: true, message: 'Request cancelled' })
  })
)

export default router
