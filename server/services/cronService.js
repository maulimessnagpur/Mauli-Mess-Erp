import cron from 'node-cron'
import Membership from '../models/Membership.js'
import Notification from '../models/Notification.js'
import { runPreCutoffNudgeJob } from './kitchenForecastService.js'
import { logger } from '../utils/logger.js'

function todayIstIso() {
  const now = new Date()
  const istOffsetMs = 5.5 * 60 * 60 * 1000
  return new Date(now.getTime() + istOffsetMs).toISOString().slice(0, 10)
}

export function startScheduledJobs() {
  // Run daily at 00:15 AM IST to expire ended memberships & notify expiring soon
  cron.schedule(
    '15 0 * * *',
    async () => {
      try {
        const now = new Date()
        const expired = await Membership.updateMany(
          { status: 'active', endDate: { $lt: now } },
          { $set: { status: 'expired' } }
        )

        const inThreeDays = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000)
        const expiringSoon = await Membership.find({
          status: 'active',
          endDate: { $gte: now, $lte: inThreeDays },
        }).lean()

        for (const m of expiringSoon) {
          await Notification.create({
            targetRole: 'customer',
            customerId: m.customerId,
            title: 'Membership Expiring Soon',
            message: `Your Mauli Mess Nagpur membership expires on ${new Date(m.endDate).toLocaleDateString('en-IN')}.`,
          })
        }

        logger.info(`Cron: expired=${expired.modifiedCount}, expiringSoon=${expiringSoon.length}`)
      } catch (err) {
        logger.error(`Cron error: ${err.message}`)
      }
    },
    { timezone: 'Asia/Kolkata' }
  )

  // 8:30 AM IST — Pre-Lunch Skip-Probability Scoring & Targeted High-Skip-Risk Nudges
  cron.schedule(
    '30 8 * * *',
    async () => {
      try {
        await runPreCutoffNudgeJob(todayIstIso(), 'lunch', { sendWhatsApp: true })
      } catch (err) {
        logger.error(`Lunch Forecast Cron error: ${err.message}`)
      }
    },
    { timezone: 'Asia/Kolkata' }
  )

  // 4:30 PM IST — Pre-Dinner Skip-Probability Scoring & Targeted High-Skip-Risk Nudges
  cron.schedule(
    '30 16 * * *',
    async () => {
      try {
        await runPreCutoffNudgeJob(todayIstIso(), 'dinner', { sendWhatsApp: true })
      } catch (err) {
        logger.error(`Dinner Forecast Cron error: ${err.message}`)
      }
    },
    { timezone: 'Asia/Kolkata' }
  )
}
