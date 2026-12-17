import express from 'express'
import { z } from 'zod'
import Inquiry from '../models/Inquiry.js'
import Notification from '../models/Notification.js'
import { authenticate, authorize, asyncHandler } from '../middleware/auth.js'
import { validateBody } from '../middleware/validate.js'

const router = express.Router()

const createInquirySchema = z.object({
  name: z.string().trim().min(2),
  mobile: z.string().transform((v) => v.replace(/\D/g, '')).refine((v) => /^[6-9]\d{9}$/.test(v), 'Valid 10-digit mobile required'),
  area: z.string().trim().optional().default(''),
  message: z.string().trim().min(4),
})

// Public: submit contact desk inquiry
router.post(
  '/',
  validateBody(createInquirySchema),
  asyncHandler(async (req, res) => {
    const { name, mobile, area = '', message } = req.body
    const cleanMobile = String(mobile || '').replace(/\D/g, '')
    if (!name || !/^[6-9]\d{9}$/.test(cleanMobile) || !message) {
      return res.status(400).json({
        success: false,
        message: 'Name, valid 10-digit mobile number, and message are required.',
      })
    }

    const doc = await Inquiry.create({
      name: String(name).trim(),
      mobile: cleanMobile,
      area: String(area).trim(),
      message: String(message).trim(),
    })

    await Notification.create({
      targetRole: 'admin',
      title: `New Inquiry from ${doc.name}`,
      message: `${doc.area || 'Nagpur'} · ${doc.mobile}`,
    })

    res.status(201).json({ success: true, data: { id: String(doc._id), ...doc.toObject() } })
  })
)

// Admin/Manager: view inquiries
router.get(
  '/',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (_req, res) => {
    const list = await Inquiry.find().sort({ createdAt: -1 }).limit(100).lean()
    res.json({
      success: true,
      data: list.map((i) => ({ ...i, id: String(i._id) })),
    })
  })
)

router.patch(
  '/:id',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (req, res) => {
    const doc = await Inquiry.findByIdAndUpdate(
      req.params.id,
      {
        ...(req.body.status ? { status: req.body.status } : {}),
        ...(req.body.adminNote !== undefined ? { adminNote: req.body.adminNote } : {}),
      },
      { new: true }
    )
    if (!doc) return res.status(404).json({ success: false, message: 'Inquiry not found' })
    res.json({ success: true, data: { ...doc.toObject(), id: String(doc._id) } })
  })
)

export default router
