import express from 'express'
import Payment from '../models/Payment.js'
import Customer from '../models/Customer.js'
import { getSetting } from '../models/Setting.js'
import { uploadProof } from '../middleware/upload.js'
import { authenticate, authorize, asyncHandler } from '../middleware/auth.js'

const router = express.Router()

router.get(
  '/mine',
  authenticate,
  asyncHandler(async (req, res) => {
    const customer = await Customer.findOne({ userId: req.user._id }).lean()
    if (!customer) return res.json({ success: true, data: [] })
    const list = await Payment.find({ customerId: customer._id }).sort({ createdAt: -1 }).lean()
    res.json({ success: true, data: list })
  })
)

router.post(
  '/',
  authenticate,
  uploadProof.single('screenshot'),
  asyncHandler(async (req, res) => {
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
    if (screenshotRequired && !req.file) {
      return res.status(400).json({ success: false, message: 'Payment screenshot is required' })
    }

    const payment = await Payment.create({
      customerId: customer._id,
      userId: req.user._id,
      amount: Number(amount),
      type: 'upi',
      utr: cleanUtr,
      proofUrl: req.file ? `/uploads/proofs/${req.file.filename}` : null,
      status: 'pending',
      notes,
    })

    res.status(201).json({ success: true, data: payment })
  })
)

router.get(
  '/',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (req, res) => {
    const filter = req.query.status ? { status: req.query.status } : {}
    const list = await Payment.find(filter)
      .populate({ path: 'customerId', populate: { path: 'userId', select: 'name mobile' } })
      .sort({ createdAt: -1 })
      .lean()
    res.json({ success: true, data: list })
  })
)

router.patch(
  '/:id/verify',
  authenticate,
  authorize('super_admin', 'admin'),
  asyncHandler(async (req, res) => {
    const { status, notes = '' } = req.body
    if (!['verified', 'rejected', 'pending'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid verification status' })
    }

    const payment = await Payment.findByIdAndUpdate(
      req.params.id,
      {
        status,
        notes,
        verifiedBy: req.user._id,
        verifiedAt: status === 'verified' ? new Date() : null,
      },
      { new: true }
    )
    if (!payment) return res.status(404).json({ success: false, message: 'Payment not found' })
    res.json({ success: true, data: payment })
  })
)

router.post(
  '/offline',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (req, res) => {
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

    res.status(201).json({ success: true, data: payment })
  })
)

export default router
