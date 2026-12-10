import express from 'express'
import Customer from '../models/Customer.js'
import Membership from '../models/Membership.js'
import Payment from '../models/Payment.js'
import Delivery from '../models/Delivery.js'
import { generateDailyMealSheet } from '../services/mealSheetService.js'
import { authenticate, authorize, asyncHandler } from '../middleware/auth.js'

const router = express.Router()

router.use(authenticate, authorize('super_admin', 'admin', 'manager'))

router.get(
  '/dashboard',
  asyncHandler(async (_req, res) => {
    const today = new Date().toISOString().slice(0, 10)
    const [totalCustomers, activeMemberships, pausedMemberships, collectedAgg, pendingPaymentsCount, deliveriesToday, mealSheet] =
      await Promise.all([
        Customer.countDocuments({ isActive: true }),
        Membership.countDocuments({ status: 'active' }),
        Membership.countDocuments({ status: 'paused' }),
        Payment.aggregate([{ $match: { status: 'verified' } }, { $group: { _id: null, total: { $sum: '$amount' } } }]),
        Payment.countDocuments({ status: 'pending' }),
        Delivery.countDocuments({ date: today }),
        generateDailyMealSheet(today),
      ])

    res.json({
      success: true,
      data: {
        totalCustomers,
        activeMemberships,
        pausedMemberships,
        totalCollected: collectedAgg[0]?.total || 0,
        pendingPaymentsCount,
        deliveriesToday,
        mealTotals: mealSheet.totals,
      },
    })
  })
)

router.get(
  '/collections',
  asyncHandler(async (_req, res) => {
    const byMonth = await Payment.aggregate([
      { $match: { status: 'verified' } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ])
    res.json({ success: true, data: byMonth })
  })
)

export default router
