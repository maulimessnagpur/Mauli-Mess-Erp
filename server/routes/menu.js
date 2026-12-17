import express from 'express'
import { z } from 'zod'
import MenuDay from '../models/MenuDay.js'
import { authenticate, authorize, asyncHandler } from '../middleware/auth.js'
import { validateBody } from '../middleware/validate.js'

const router = express.Router()

const menuDaySchema = z.object({
  lunch: z.object({
    main: z.string().trim().min(2),
    sides: z.string().trim().optional().default(''),
  }),
  dinner: z.object({
    main: z.string().trim().min(2),
    sides: z.string().trim().optional().default(''),
  }),
})

const DAY_ORDER = {
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
  Sunday: 7,
}

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const items = await MenuDay.find({ active: true }).sort({ sortOrder: 1 }).lean()
    res.json({
      success: true,
      data: items.map((m) => ({
        id: String(m._id),
        day: m.day,
        lunch: m.lunch,
        dinner: m.dinner,
      })),
    })
  })
)

router.put(
  '/:day',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  validateBody(menuDaySchema),
  asyncHandler(async (req, res) => {
    const day = req.params.day
    if (!DAY_ORDER[day]) {
      return res.status(400).json({ success: false, message: 'Invalid day of week' })
    }
    const { lunch, dinner } = req.body
    if (!lunch?.main || !dinner?.main) {
      return res.status(400).json({ success: false, message: 'Lunch and dinner main items are required' })
    }
    const updated = await MenuDay.findOneAndUpdate(
      { day },
      {
        day,
        sortOrder: DAY_ORDER[day],
        lunch: { main: String(lunch.main).trim(), sides: String(lunch.sides || '').trim() },
        dinner: { main: String(dinner.main).trim(), sides: String(dinner.sides || '').trim() },
        active: true,
      },
      { upsert: true, new: true }
    )
    res.json({
      success: true,
      data: {
        id: String(updated._id),
        day: updated.day,
        lunch: updated.lunch,
        dinner: updated.dinner,
      },
    })
  })
)

export default router
