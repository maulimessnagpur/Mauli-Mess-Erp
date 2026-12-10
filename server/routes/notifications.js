import express from 'express'
import Notification from '../models/Notification.js'
import Customer from '../models/Customer.js'
import { authenticate, asyncHandler } from '../middleware/auth.js'

const router = express.Router()

router.get(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    let filter = { targetRole: 'admin' }
    if (req.user.role === 'customer') {
      const customer = await Customer.findOne({ userId: req.user._id }).lean()
      filter = { targetRole: 'customer', customerId: customer?._id }
    }
    const list = await Notification.find(filter).sort({ createdAt: -1 }).limit(30).lean()
    res.json({ success: true, data: list })
  })
)

router.patch(
  '/read-all',
  authenticate,
  asyncHandler(async (req, res) => {
    let filter = { targetRole: 'admin' }
    if (req.user.role === 'customer') {
      const customer = await Customer.findOne({ userId: req.user._id }).lean()
      filter = { targetRole: 'customer', customerId: customer?._id }
    }
    await Notification.updateMany(filter, { $set: { read: true } })
    res.json({ success: true })
  })
)

export default router
