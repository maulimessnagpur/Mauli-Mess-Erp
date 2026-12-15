import express from 'express'
import { Webhook } from 'svix'
import User from '../models/User.js'
import Customer from '../models/Customer.js'

const router = express.Router()
const VALID_ROLES = ['super_admin', 'admin', 'manager', 'delivery', 'customer']

router.post(
  '/clerk',
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    const webhookSecret = process.env.CLERK_WEBHOOK_SECRET
    if (!webhookSecret) {
      return res.status(500).json({ success: false, message: 'CLERK_WEBHOOK_SECRET is not configured' })
    }

    const svixId = req.headers['svix-id']
    const svixTimestamp = req.headers['svix-timestamp']
    const svixSignature = req.headers['svix-signature']

    if (!svixId || !svixTimestamp || !svixSignature) {
      return res.status(400).json({ success: false, message: 'Missing Svix webhook headers' })
    }

    let evt
    try {
      const wh = new Webhook(webhookSecret)
      const payload = Buffer.isBuffer(req.body) ? req.body.toString('utf8') : JSON.stringify(req.body)
      evt = wh.verify(payload, {
        'svix-id': svixId,
        'svix-timestamp': svixTimestamp,
        'svix-signature': svixSignature,
      })
    } catch (err) {
      return res.status(400).json({ success: false, message: `Webhook verification failed: ${err.message}` })
    }

    const { type, data } = evt

    if (type === 'user.created' || type === 'user.updated') {
      const email =
        data.email_addresses?.find((e) => e.id === data.primary_email_address_id)?.email_address ||
        data.email_addresses?.[0]?.email_address ||
        undefined
      const rawPhone =
        data.phone_numbers?.find((p) => p.id === data.primary_phone_number_id)?.phone_number ||
        data.phone_numbers?.[0]?.phone_number ||
        ''
      const mobile = rawPhone ? rawPhone.replace(/^\+91/, '') : undefined
      const name = [data.first_name, data.last_name].filter(Boolean).join(' ') || data.username || 'Mauli Member'
      const metaRole = data.public_metadata?.role || data.unsafe_metadata?.role
      const role = VALID_ROLES.includes(metaRole) ? metaRole : 'customer'

      const user = await User.findOneAndUpdate(
        { clerkId: data.id },
        {
          clerkId: data.id,
          name,
          ...(email ? { email } : {}),
          ...(mobile ? { mobile } : {}),
          avatar: data.image_url || null,
          role,
        },
        { upsert: true, new: true }
      )

      if (role === 'customer') {
        await Customer.findOneAndUpdate(
          { userId: user._id },
          {
            $setOnInsert: {
              userId: user._id,
              area: 'Dharampeth',
              address: 'Dharampeth, Nagpur',
            },
          },
          { upsert: true, new: true }
        )
      }
    }

    if (type === 'user.deleted' && data?.id) {
      await User.findOneAndUpdate({ clerkId: data.id }, { status: 'inactive' })
    }

    res.json({ success: true, received: type })
  }
)

export default router
