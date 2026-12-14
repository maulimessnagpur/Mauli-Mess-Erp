import express from 'express'
import { clerkClient } from '@clerk/express'
import User from '../models/User.js'
import { authenticate, authorize, asyncHandler } from '../middleware/auth.js'

const router = express.Router()
const ROLE_LEVEL = {
  super_admin: 5,
  admin: 4,
  manager: 3,
  delivery: 2,
  customer: 1,
}
const VALID_STATUSES = ['active', 'inactive', 'suspended']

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
    if (!ROLE_LEVEL[role]) {
      return res.status(400).json({ success: false, message: 'Invalid role' })
    }
    if ((ROLE_LEVEL[role] || 0) >= (ROLE_LEVEL[req.user.role] || 0)) {
      return res.status(403).json({
        success: false,
        message: 'Cannot create a user at or above your privilege level',
      })
    }

    if (clerkId && !clerkId.startsWith('staff_')) {
      await clerkClient.users.updateUserMetadata(clerkId, {
        publicMetadata: { role },
      })
    }

    const user = await User.create({
      clerkId: clerkId || `staff_${Date.now()}`,
      name,
      ...(mobile ? { mobile } : {}),
      ...(email ? { email } : {}),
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
    if (!ROLE_LEVEL[role]) {
      return res.status(400).json({ success: false, message: 'Invalid role' })
    }

    const target = await User.findById(req.params.id)
    if (!target) return res.status(404).json({ success: false, message: 'User not found' })

    const actorLevel = ROLE_LEVEL[req.user.role] || 0
    if ((ROLE_LEVEL[target.role] || 0) >= actorLevel || ROLE_LEVEL[role] >= actorLevel) {
      return res.status(403).json({
        success: false,
        message: 'Cannot modify a user or assign a role at or above your privilege level',
      })
    }

    target.role = role
    await target.save()

    if (target.clerkId && target.clerkId.startsWith('user_')) {
      await clerkClient.users.updateUserMetadata(target.clerkId, {
        publicMetadata: { role },
      })
    }

    res.json({ success: true, data: target })
  })
)

router.patch(
  '/:id/status',
  asyncHandler(async (req, res) => {
    const { status } = req.body
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status' })
    }

    const target = await User.findById(req.params.id)
    if (!target) return res.status(404).json({ success: false, message: 'Staff member not found' })

    const actorLevel = ROLE_LEVEL[req.user.role] || 0
    if ((ROLE_LEVEL[target.role] || 0) >= actorLevel) {
      return res.status(403).json({
        success: false,
        message: 'Cannot change status of a user at or above your privilege level',
      })
    }

    target.status = status
    await target.save()
    res.json({ success: true, data: target })
  })
)

export default router
