import express from 'express'
import Complaint from '../models/Complaint.js'
import Customer from '../models/Customer.js'
import { authenticate, authorize, asyncHandler } from '../middleware/auth.js'

const router = express.Router()

router.get(
  '/mine',
  authenticate,
  asyncHandler(async (req, res) => {
    const customer = await Customer.findOne({ userId: req.user._id }).lean()
    if (!customer) return res.json({ success: true, data: [] })
    const list = await Complaint.find({ customerId: customer._id }).sort({ createdAt: -1 }).lean()
    res.json({ success: true, data: list })
  })
)

router.post(
  '/',
  authenticate,
  asyncHandler(async (req, res) => {
    const customer = await Customer.findOne({ userId: req.user._id })
    if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' })
    const item = await Complaint.create({
      customerId: customer._id,
      category: req.body.category,
      subject: req.body.subject,
      description: req.body.description,
    })
    res.status(201).json({ success: true, data: item })
  })
)

router.get(
  '/',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (_req, res) => {
    const list = await Complaint.find()
      .populate({ path: 'customerId', populate: { path: 'userId', select: 'name' } })
      .sort({ createdAt: -1 })
      .lean()
    res.json({ success: true, data: list })
  })
)

router.patch(
  '/:id',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (req, res) => {
    const VALID_STATUSES = ['open', 'in_progress', 'resolved']
    const patch = { resolvedBy: req.user._id }
    if (req.body.status !== undefined) {
      if (!VALID_STATUSES.includes(req.body.status)) {
        return res.status(400).json({ success: false, message: 'Invalid complaint status' })
      }
      patch.status = req.body.status
    }
    if (req.body.adminResponse !== undefined) {
      patch.adminResponse = String(req.body.adminResponse)
    }

    const doc = await Complaint.findByIdAndUpdate(req.params.id, patch, { new: true })
    if (!doc) return res.status(404).json({ success: false, message: 'Complaint not found' })
    res.json({ success: true, data: doc })
  })
)

export default router
