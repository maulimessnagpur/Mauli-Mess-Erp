import express from 'express'
import { authenticate, authorize, asyncHandler } from '../middleware/auth.js'
import { generateDailyMealSheet } from '../services/mealSheetService.js'

const router = express.Router()

router.get(
  '/daily',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (req, res) => {
    const date = req.query.date || new Date().toISOString().slice(0, 10)
    const sheet = await generateDailyMealSheet(date)
    res.json({ success: true, data: sheet })
  })
)

export default router
