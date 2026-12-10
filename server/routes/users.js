import express from 'express'
import User from '../models/User.js'
import { authenticate, authorize, asyncHandler } from '../middleware/auth.js'

const router = express.Router()

router.use(authenticate, authorize('super_admin', 'admin'))

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const staff = await User.find({ role: { $ne: 'customer' } }).sort({ createdAt: -1 }).lean()
    res.json({ success: true, data: staff })
  })
)

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { name, mobile, password = 'Test@123', role = 'delivery', area = 'Dharampeth' } = req.body
    const user = await User.create({
      clerkId: `staff_${Date.now()}`,
      name,
      mobile,
      password,
      role,
      locations: [{ area, address: `${area}, Nagpur`, isDefault: true }],
    })
    res.status(201).json({ success: true, data: user })
  })
)

router.patch(
  '/:id/status',
  asyncHandler(async (req, res) => {
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { status: req.body.status },
      { new: true }
    )
    if (!user) return res.status(404).json({ success: false, message: 'Staff member not found' })
    res.json({ success: true, data: user })
  })
)

export default router
