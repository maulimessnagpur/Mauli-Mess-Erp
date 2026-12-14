import express from 'express'
import Delivery from '../models/Delivery.js'
import Customer from '../models/Customer.js'
import User from '../models/User.js'
import { generateDailyMealSheet } from '../services/mealSheetService.js'
import { authenticate, authorize, asyncHandler } from '../middleware/auth.js'

const router = express.Router()

router.get(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const date = req.query.date || new Date().toISOString().slice(0, 10)
    const filter = { date }
    if (req.query.slot) filter.slot = req.query.slot
    if (req.user.role === 'delivery') filter.assignedTo = req.user._id
    if (req.user.role === 'customer') {
      const customer = await Customer.findOne({ userId: req.user._id }).lean()
      if (!customer) return res.json({ success: true, data: [] })
      filter.customerId = customer._id
    }
    const list = await Delivery.find(filter)
      .populate({ path: 'customerId', populate: { path: 'userId', select: 'name mobile' } })
      .sort({ area: 1, slot: 1 })
      .lean()
    res.json({ success: true, data: list })
  })
)

router.post(
  '/generate',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (req, res) => {
    const date = req.body.date || new Date().toISOString().slice(0, 10)
    const sheet = await generateDailyMealSheet(date)
    const created = []

    for (const row of sheet.rows) {
      const cust = await Customer.findById(row.customerId).lean()
      if (!cust) continue

      for (const slot of ['lunch', 'dinner']) {
        const qty = slot === 'lunch' ? row.lunchTotal : row.dinnerTotal
        if (qty <= 0) continue

        const exists = await Delivery.findOne({ date, customerId: cust._id, slot })
        if (!exists) {
          created.push(
            await Delivery.create({
              date,
              customerId: cust._id,
              slot,
              quantity: qty,
              area: cust.area,
              address: cust.address || `${cust.area}, Nagpur`,
              instructions: cust.deliveryInstructions || '',
              lat: cust.lat,
              lng: cust.lng,
            })
          )
        }
      }
    }

    res.status(201).json({ success: true, data: created })
  })
)

router.patch(
  '/bulk-assign',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (req, res) => {
    const { date, area, riderId } = req.body
    const rider = await User.findById(riderId).lean()
    if (!rider) return res.status(404).json({ success: false, message: 'Rider not found' })

    const result = await Delivery.updateMany(
      { date, area },
      { $set: { assignedTo: rider._id, riderName: rider.name } }
    )
    res.json({ success: true, modified: result.modifiedCount })
  })
)

const VALID_DELIVERY_STATUSES = ['pending', 'out_for_delivery', 'delivered', 'not_delivered']

router.patch(
  '/:id/status',
  authenticate,
  authorize('super_admin', 'admin', 'manager', 'delivery'),
  asyncHandler(async (req, res) => {
    const { status, note = '' } = req.body
    if (!VALID_DELIVERY_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid delivery status' })
    }

    const doc = await Delivery.findById(req.params.id)
    if (!doc) return res.status(404).json({ success: false, message: 'Delivery not found' })

    if (req.user.role === 'delivery') {
      const assignedById = doc.assignedTo && String(doc.assignedTo) === String(req.user._id)
      const assignedByName =
        doc.riderName &&
        req.user.name &&
        doc.riderName.toLowerCase().trim() === req.user.name.toLowerCase().trim()
      if (!assignedById && !assignedByName) {
        return res.status(403).json({
          success: false,
          message: 'You can only update deliveries assigned to you',
        })
      }
    }

    doc.status = status
    doc.note = note
    if (status === 'delivered') {
      doc.deliveredAt = new Date()
    }
    await doc.save()
    res.json({ success: true, data: doc })
  })
)

export default router
