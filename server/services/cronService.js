import cron from 'node-cron'
import Membership from '../models/Membership.js'
import Notification from '../models/Notification.js'
import { logger } from '../utils/logger.js'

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
        const oneDayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000)
        const expiringSoon = await Membership.find({
          status: 'active',
          endDate: { $gte: now, $lte: inThreeDays },
        }).lean()

        for (const m of expiringSoon) {
          const alreadyNotified = await Notification.exists({
            targetRole: 'customer',
            customerId: m.customerId,
            title: 'Membership Expiring Soon',
            createdAt: { $gte: oneDayAgo },
          })
          if (alreadyNotified) continue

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
}
