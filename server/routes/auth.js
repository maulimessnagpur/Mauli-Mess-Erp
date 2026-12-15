import express from 'express'
import User from '../models/User.js'
import Customer from '../models/Customer.js'
import { authenticate, asyncHandler } from '../middleware/auth.js'

const router = express.Router()

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const customer =
      req.user.role === 'customer'
        ? await Customer.findOne({ userId: req.user._id }).lean()
        : null

    res.json({
      success: true,
      data: {
        id: req.user._id,
        clerkId: req.user.clerkId,
        name: req.user.name,
        mobile: req.user.mobile,
        email: req.user.email,
        avatar: req.user.avatar,
        role: req.user.role,
        customer,
      },
    })
  })
)

router.post(
  '/sync',
  authenticate,
  asyncHandler(async (req, res) => {
    const {
      name,
      mobile,
      area = 'Dharampeth',
      address = '',
      deliveryInstructions = '',
      lat = 21.1458,
      lng = 79.0882,
    } = req.body

    const cleanMobile = mobile !== undefined ? String(mobile).replace(/\D/g, '') : ''
    if (mobile !== undefined && !/^[6-9]\d{9}$/.test(cleanMobile)) {
      return res.status(400).json({ success: false, message: 'A valid 10-digit Indian mobile number is required.' })
    }

    const userUpdates = { lastLogin: new Date() }
    if (name) userUpdates.name = name
    if (cleanMobile) userUpdates.mobile = cleanMobile
    userUpdates.locations = [{ area, address: address || `${area}, Nagpur`, latitude: lat, longitude: lng, isDefault: true }]

    const user = await User.findByIdAndUpdate(req.user._id, userUpdates, { new: true })

    let customer = null
    if (user.role === 'customer') {
      customer = await Customer.findOneAndUpdate(
        { userId: user._id },
        {
          userId: user._id,
          area,
          address: address || `${area}, Nagpur`,
          deliveryInstructions,
          lat,
          lng,
        },
        { upsert: true, new: true }
      )
    }

    res.json({
      success: true,
      data: {
        id: user._id,
        clerkId: user.clerkId,
        name: user.name,
        mobile: user.mobile,
        email: user.email,
        avatar: user.avatar,
        role: user.role,
        customer,
      },
    })
  })
)

export default router
