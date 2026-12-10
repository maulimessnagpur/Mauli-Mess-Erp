import express from 'express'
import Feedback from '../models/Feedback.js'
import Customer from '../models/Customer.js'
import { authenticate, authorize, asyncHandler } from '../middleware/auth.js'

const router = express.Router()

router.get(
  '/',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (_req, res) => {
    const list = await Feedback.find()
      .populate({ path: 'customerId', populate: { path: 'userId', select: 'name' } })
      .sort({ createdAt: -1 })
      .lean()
    res.json({ success: true, data: list })
  })
)

router.post(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const customer = await Customer.findOne({ userId: req.user._id })
    if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' })
    const item = await Feedback.create({
      customerId: customer._id,
      category: req.body.category,
      rating: req.body.rating,
      comment: req.body.comment,
    })
    res.status(201).json({ success: true, data: item })
  })
)

export default router
