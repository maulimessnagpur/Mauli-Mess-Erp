import express from 'express'
import Plan from '../models/Plan.js'
import { authenticate, authorize, asyncHandler } from '../middleware/auth.js'

const router = express.Router()

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const plans = await Plan.find({ active: true }).sort({ price: 1 }).lean()
    res.json({ success: true, data: plans })
  })
)

const ALLOWED_PLAN_FIELDS = [
  'name',
  'description',
  'slots',
  'schedule',
  'durationDays',
  'price',
  'badgeText',
  'features',
  'sortOrder',
  'popular',
  'active',
]

function pickPlanFields(body = {}) {
  const out = {}
  for (const key of ALLOWED_PLAN_FIELDS) {
    if (body[key] !== undefined) out[key] = body[key]
  }
  return out
}

router.post(
  '/',
  authenticate,
  authorize('super_admin', 'admin'),
  asyncHandler(async (req, res) => {
    const fields = pickPlanFields(req.body)
    if (Array.isArray(fields.slots) && fields.slots.includes('breakfast')) {
      return res.status(400).json({ success: false, message: 'Only lunch and dinner slots are supported' })
    }
    const plan = await Plan.create({
      ...fields,
      code: req.body.code || `plan-${Date.now()}`,
    })
    res.status(201).json({ success: true, data: plan })
  })
)

router.patch(
  '/:id',
  authenticate,
  authorize('super_admin', 'admin'),
  asyncHandler(async (req, res) => {
    const fields = pickPlanFields(req.body)
    if (Array.isArray(fields.slots) && fields.slots.includes('breakfast')) {
      return res.status(400).json({ success: false, message: 'Only lunch and dinner slots are supported' })
    }
    const plan = await Plan.findByIdAndUpdate(req.params.id, fields, {
      new: true,
      runValidators: true,
    })
    if (!plan) return res.status(404).json({ success: false, message: 'Plan not found' })
    res.json({ success: true, data: plan })
  })
)

export default router
