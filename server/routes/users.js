import express from 'express'
import { clerkClient } from '@clerk/express'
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
    const { clerkId, name, mobile, email, role = 'delivery', area = 'Dharampeth' } = req.body
    const cleanMobile = String(mobile || '').replace(/\D/g, '')
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      return res.status(400).json({ success: false, message: 'A valid 10-digit Indian mobile number is required.' })
    }

    if (clerkId && !clerkId.startsWith('staff_')) {
      await clerkClient.users.updateUserMetadata(clerkId, {
        publicMetadata: { role },
      })
    }

    const user = await User.create({
      clerkId: clerkId || `staff_${Date.now()}`,
      name,
      mobile: cleanMobile,
      email,
      role,
      locations: [{ area, address: `${area}, Nagpur`, isDefault: true }],
    })
    res.status(201).json({ success: true, data: user })
  })
)

router.patch(
  '/:id/role',
  asyncHandler(async (req, res) => {
    const { role } = req.body
    const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true })
    if (!user) return res.status(404).json({ success: false, message: 'User not found' })

    if (user.clerkId && user.clerkId.startsWith('user_')) {
      await clerkClient.users.updateUserMetadata(user.clerkId, {
        publicMetadata: { role },
      })
    }

    res.json({ success: true, data: user })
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
