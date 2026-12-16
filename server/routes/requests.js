import express from 'express'
import MealRequest from '../models/MealRequest.js'
import Customer from '../models/Customer.js'
import Membership from '../models/Membership.js'
import Setting, { buildNormalizedSettingsMap } from '../models/Setting.js'
import { authenticate, authorize, asyncHandler } from '../middleware/auth.js'

const router = express.Router()

function parseWindowStartMinutes(windowStr, fallbackMinutes) {
  if (!windowStr || typeof windowStr !== 'string') return fallbackMinutes
  const firstPart = windowStr.split(/[–-]/)[0]?.trim() || ''
  const match = firstPart.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)?$/i)
  if (!match) return fallbackMinutes
  let hours = Number(match[1])
  const mins = Number(match[2])
  const meridiem = (match[3] || '').toUpperCase()
  if (meridiem === 'PM' && hours !== 12) hours += 12
  if (meridiem === 'AM' && hours === 12) hours = 0
  return hours * 60 + mins
}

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

    const sMap = buildNormalizedSettingsMap(await Setting.find().lean())
    const cutoffMins = Math.max(0, Number(sMap.extraTiffinCutoffMinutes ?? sMap.extra_tiffin_cutoff_minutes ?? 120))

    // Enforce cutoff window if request is for today
    const now = new Date()
    const istNow = new Date(now.getTime() + 5.5 * 60 * 60 * 1000)
    const istTodayStr = istNow.toISOString().slice(0, 10)
    const reqDateStr = String(startDate).slice(0, 10)
    if (reqDateStr === istTodayStr && cutoffMins > 0) {
      const nowMins = istNow.getUTCHours() * 60 + istNow.getUTCMinutes()
      const lunchStartMins = parseWindowStartMinutes(sMap.lunchWindow, 12 * 60 + 30)
      const dinnerStartMins = parseWindowStartMinutes(sMap.dinnerWindow, 20 * 60)

      if ((slot === 'lunch' || slot === 'both') && nowMins > lunchStartMins - cutoffMins) {
        return res.status(400).json({
          success: false,
          message: `Lunch requests must be submitted at least ${cutoffMins} minutes before ${sMap.lunchWindow || '12:30 PM'}.`,
        })
      }
      if (slot === 'dinner' && nowMins > dinnerStartMins - cutoffMins) {
        return res.status(400).json({
          success: false,
          message: `Dinner requests must be submitted at least ${cutoffMins} minutes before ${sMap.dinnerWindow || '8:00 PM'}.`,
        })
      }
    }

    const pauseApproval = sMap.pauseApprovalRequired ?? sMap.pause_approval_required ?? true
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

    const sMap = buildNormalizedSettingsMap(await Setting.find().lean())
    const extraPrice = Number(sMap.extraTiffinPrice ?? sMap.extra_tiffin_price ?? 75)

    if (status === 'approved' && doc.requestType === 'extra') {
      const membership = await Membership.findOne({ customerId: doc.customerId, status: { $in: ['active', 'pending'] } }).sort({ createdAt: -1 })
      if (membership) {
        const qty = (doc.days || []).reduce((sum, d) => sum + Math.max(1, Number(d.quantity || 1)), 0) || 1
        const addCharge = extraPrice * qty
        membership.extraCharges = Number(membership.extraCharges || 0) + addCharge
        membership.totalAmount = Number(membership.totalAmount || 0) + addCharge
        await membership.save()
      }
    }

    if (status === 'approved' && doc.requestType === 'skip') {
      const policy = sMap.skipDayPolicy ?? sMap.skip_day_policy ?? 'extend_end_date'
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
          const threshold = Number(sMap.minSkipDaysForExtension ?? sMap.min_skip_days_for_extension ?? 3)
          const configuredExtendDays = Number(sMap.skipExtensionDays ?? sMap.skip_extension_days ?? 0)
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
