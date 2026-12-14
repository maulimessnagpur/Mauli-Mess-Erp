import express from 'express'
import Customer from '../models/Customer.js'
import User from '../models/User.js'
import Membership from '../models/Membership.js'
import Payment from '../models/Payment.js'
import Delivery from '../models/Delivery.js'
import { authenticate, authorize, asyncHandler } from '../middleware/auth.js'

const router = express.Router()

router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    let customer = await Customer.findOne({ userId: req.user._id }).populate('userId', 'name mobile email').lean()
    if (!customer) {
      customer = await Customer.create({ userId: req.user._id, area: 'Dharampeth', address: 'Dharampeth, Nagpur' })
    }
    res.json({ success: true, data: customer })
  })
)

router.patch(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const allowed = ['area', 'address', 'deliveryInstructions', 'lat', 'lng', 'spicyPreference', 'dietaryRestrictions', 'notes']
    const patch = {}
    for (const key of allowed) {
      if (req.body[key] !== undefined) patch[key] = req.body[key]
    }
    if (req.body.name || req.body.email) {
      await User.findByIdAndUpdate(req.user._id, {
        ...(req.body.name ? { name: req.body.name } : {}),
        ...(req.body.email ? { email: req.body.email } : {}),
      })
    }
    const customer = await Customer.findOneAndUpdate({ userId: req.user._id }, patch, { new: true, upsert: true })
    res.json({ success: true, data: customer })
  })
)

router.get(
  '/',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (req, res) => {
    const filter = {}
    if (req.query.area) filter.area = req.query.area
    if (req.query.active !== undefined) filter.isActive = req.query.active === 'true'
    const customers = await Customer.find(filter).populate('userId', 'name mobile email').sort({ createdAt: -1 }).lean()
    res.json({ success: true, data: customers })
  })
)

router.post(
  '/',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (req, res) => {
    const {
      name,
      mobile,
      email = '',
      area = 'Dharampeth',
      address = '',
      deliveryInstructions = '',
      lat = 21.1458,
      lng = 79.0882,
      spicyPreference = 'medium',
    } = req.body
    const cleanEmail = email ? String(email).trim().toLowerCase() : undefined
    const cleanMobile = mobile ? String(mobile).trim() : undefined

    const user = await User.create({
      clerkId: `cust_${Date.now()}`,
      name,
      ...(cleanMobile ? { mobile: cleanMobile } : {}),
      ...(cleanEmail ? { email: cleanEmail } : {}),
      role: 'customer',
    })
    const customer = await Customer.create({
      userId: user._id,
      area,
      address: address || `${area}, Nagpur`,
      deliveryInstructions,
      lat,
      lng,
      spicyPreference,
    })
    res.status(201).json({ success: true, data: customer })
  })
)

router.get(
  '/:id',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (req, res) => {
    const [customer, memberships, payments, deliveries] = await Promise.all([
      Customer.findById(req.params.id).populate('userId', 'name mobile email').lean(),
      Membership.find({ customerId: req.params.id }).sort({ createdAt: -1 }).lean(),
      Payment.find({ customerId: req.params.id }).sort({ createdAt: -1 }).lean(),
      Delivery.find({ customerId: req.params.id }).sort({ date: -1 }).limit(30).lean(),
    ])
    if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' })
    res.json({ success: true, data: { customer, memberships, payments, deliveries } })
  })
)

router.patch(
  '/:id',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (req, res) => {
    const allowed = [
      'area',
      'address',
      'deliveryInstructions',
      'lat',
      'lng',
      'spicyPreference',
      'dietaryRestrictions',
      'foodAllergies',
      'lunchQty',
      'dinnerQty',
      'creditAmount',
      'notes',
      'isActive',
      'isBusiness',
      'businessName',
      'alternateContact',
    ]
    const patch = {}
    for (const key of allowed) {
      if (req.body[key] !== undefined) patch[key] = req.body[key]
    }

    const customer = await Customer.findByIdAndUpdate(req.params.id, patch, {
      new: true,
      runValidators: true,
    })
    if (!customer) return res.status(404).json({ success: false, message: 'Customer not found' })
    res.json({ success: true, data: customer })
  })
)

export default router
