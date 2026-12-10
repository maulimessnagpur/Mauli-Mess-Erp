import express from 'express'
import User from '../models/User.js'
import Customer from '../models/Customer.js'
import { authenticate, asyncHandler } from '../middleware/auth.js'

const router = express.Router()

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const { name, mobile, password, email = '', area = 'Dharampeth', address = '', deliveryInstructions = '', lat = 21.1458, lng = 79.0882 } = req.body

    if (!name || !mobile || !password) {
      return res.status(400).json({ success: false, message: 'Name, mobile, and password are required' })
    }

    const existing = await User.findOne({ mobile })
    if (existing) {
      return res.status(409).json({ success: false, message: 'Mobile number already registered' })
    }

    const user = await User.create({
      clerkId: `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name,
      mobile,
      email,
      password,
      role: 'customer',
      locations: [{ area, address, latitude: lat, longitude: lng, isDefault: true }],
    })

    await Customer.create({
      userId: user._id,
      area,
      address: address || `${area}, Nagpur`,
      deliveryInstructions,
      lat,
      lng,
    })

    const accessToken = user.generateAuthToken()
    res.status(201).json({
      success: true,
      data: {
        accessToken,
        user: { id: user._id, name: user.name, mobile: user.mobile, email: user.email, role: user.role },
      },
    })
  })
)

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const { mobile, password } = req.body
    const user = await User.findOne({ mobile }).select('+password')
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ success: false, message: 'Invalid mobile number or password' })
    }

    user.lastLogin = new Date()
    await user.save()

    const accessToken = user.generateAuthToken()
    res.json({
      success: true,
      data: {
        accessToken,
        user: { id: user._id, name: user.name, mobile: user.mobile, email: user.email, role: user.role },
      },
    })
  })
)

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    res.json({
      success: true,
      data: {
        id: req.user._id,
        clerkId: req.user.clerkId,
        name: req.user.name,
        mobile: req.user.mobile,
        email: req.user.email,
        role: req.user.role,
      },
    })
  })
)

export default router
