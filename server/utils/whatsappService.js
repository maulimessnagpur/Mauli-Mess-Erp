import User from '../models/User.js'
import logger from './logger.js'

/**
 * Normalizes Indian / international phone numbers to digits with country code (e.g. 919823012345).
 */
export function normalizeWhatsAppNumber(raw) {
  if (!raw) return null
  const digits = String(raw).replace(/^whatsapp:/i, '').replace(/\D/g, '')
  if (!digits) return null
  if (digits.length === 10) return `91${digits}`
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`
  return digits
}

/**
 * Formats the exact WhatsApp alert message for Admin & Staff.
 */
export function formatAdminSubscriptionAlert(payload) {
  const {
    customerName,
    customerPhone,
    customerEmail,
    deliveryAddress,
    googleMapsLink,
    planName,
    mealSlots,
    startDate,
    endDate,
    amountPaid,
    utrNumber,
  } = payload

  const formattedAmount = Number(amountPaid || 0).toLocaleString('en-IN')

  return [
    '🍱 *NEW MEMBER JOINED — MAULI MESS NAGPUR* 🍱',
    '',
    `👤 *Name:* ${customerName || 'N/A'}`,
    `📞 *Phone:* ${customerPhone || 'N/A'}`,
    `📧 *Email:* ${customerEmail || 'N/A'}`,
    `📍 *Location:* ${deliveryAddress || 'N/A'}`,
    `🗺️ *Map Pin:* ${googleMapsLink || 'N/A'}`,
    '',
    '📋 *Membership Details:*',
    `• *Plan:* ${planName || 'N/A'} (${mealSlots || 'Lunch & Dinner'})`,
    `• *Duration:* ${startDate} to ${endDate}`,
    `• *Amount Paid:* ₹${formattedAmount} (UTR: ${utrNumber || 'N/A'})`,
    '',
    "✅ Action: Please assign delivery route & add to today's kitchen prep count.",
  ].join('\n')
}

/**
 * Collects unique WhatsApp recipient numbers from ADMIN_WHATSAPP_NUMBERS and active Admin/Manager users.
 */
export async function resolveAdminWhatsAppRecipients() {
  const numbers = new Set()

  const envList = (process.env.ADMIN_WHATSAPP_NUMBERS || '')
    .split(',')
    .map((item) => normalizeWhatsAppNumber(item.trim()))
    .filter(Boolean)

  for (const num of envList) {
    numbers.add(num)
  }

  try {
    const staffUsers = await User.find({
      role: { $in: ['super_admin', 'admin', 'manager'] },
      status: 'active',
      mobile: { $exists: true, $nin: [null, ''] },
    })
      .select('mobile')
      .lean()

    for (const user of staffUsers) {
      const normalized = normalizeWhatsAppNumber(user.mobile)
      if (normalized) numbers.add(normalized)
    }
  } catch (err) {
    logger.warn('Unable to query active Admin/Manager phones from User model; using .env numbers only', {
      error: err.message,
    })
  }

  return Array.from(numbers)
}

async function sendViaMetaCloudApi(recipientDigits, messageBody) {
  const token = process.env.WHATSAPP_API_TOKEN
  const phoneNumberId = process.env.WHATSAPP_PHONE_ID

  if (!token || !phoneNumberId) {
    throw new Error('Meta WhatsApp Cloud API requires WHATSAPP_API_TOKEN and WHATSAPP_PHONE_ID')
  }

  const version = process.env.WHATSAPP_GRAPH_VERSION || 'v21.0'
  const endpoint = `https://graph.facebook.com/${version}/${phoneNumberId}/messages`

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      recipient_type: 'individual',
      to: recipientDigits,
      type: 'text',
      text: {
        preview_url: true,
        body: messageBody,
      },
    }),
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const detail = data?.error?.message || `HTTP ${response.status}`
    throw new Error(`Meta WhatsApp API error: ${detail}`)
  }

  return {
    provider: 'meta',
    recipient: recipientDigits,
    messageId: data?.messages?.[0]?.id || null,
  }
}

async function sendViaTwilioApi(recipientDigits, messageBody) {
  const accountSid = process.env.TWILIO_ACCOUNT_SID || process.env.WHATSAPP_PHONE_ID
  const authToken = process.env.TWILIO_AUTH_TOKEN || process.env.WHATSAPP_API_TOKEN
  const fromNumber = process.env.TWILIO_WHATSAPP_FROM || 'whatsapp:+14155238886'

  if (!accountSid || !authToken) {
    throw new Error(
      'Twilio WhatsApp API requires WHATSAPP_PHONE_ID (Account SID) and WHATSAPP_API_TOKEN (Auth Token)'
    )
  }

  const formattedFrom = fromNumber.startsWith('whatsapp:') ? fromNumber : `whatsapp:${fromNumber}`
  const formattedTo = `whatsapp:+${recipientDigits}`
  const endpoint = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`

  const formBody = new URLSearchParams({
    From: formattedFrom,
    To: formattedTo,
    Body: messageBody,
  })

  const basicAuth = Buffer.from(`${accountSid}:${authToken}`).toString('base64')
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: formBody.toString(),
  })

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const detail = data?.message || `HTTP ${response.status}`
    throw new Error(`Twilio WhatsApp API error: ${detail}`)
  }

  return {
    provider: 'twilio',
    recipient: recipientDigits,
    messageId: data?.sid || null,
  }
}

export async function sendAdminWhatsAppAlert(payload) {
  const recipients = await resolveAdminWhatsAppRecipients()

  if (recipients.length === 0) {
    logger.warn('Skipping WhatsApp alert: no Admin/Staff WhatsApp numbers configured')
    return { sent: false, skipped: true, reason: 'no_admin_recipients' }
  }

  const provider = (process.env.WHATSAPP_PROVIDER || 'meta').toLowerCase().trim()
  const messageBody = formatAdminSubscriptionAlert(payload)

  const deliveries = await Promise.allSettled(
    recipients.map((recipient) =>
      provider === 'twilio'
        ? sendViaTwilioApi(recipient, messageBody)
        : sendViaMetaCloudApi(recipient, messageBody)
    )
  )

  const succeeded = []
  const failed = []

  deliveries.forEach((result, idx) => {
    const recipient = recipients[idx]
    if (result.status === 'fulfilled') {
      succeeded.push(result.value)
    } else {
      failed.push({ recipient, error: result.reason?.message || 'Unknown WhatsApp error' })
      logger.error('Failed to send WhatsApp alert to recipient', {
        recipient,
        provider,
        error: result.reason?.message,
      })
    }
  })

  logger.info('Admin WhatsApp alert dispatch completed', {
    provider,
    sentCount: succeeded.length,
    failedCount: failed.length,
  })

  return {
    sent: succeeded.length > 0,
    provider,
    succeeded,
    failed,
  }
}

export async function sendCustomerWhatsAppMessage(rawPhone, messageBody) {
  const recipient = normalizeWhatsAppNumber(rawPhone)
  if (!recipient) {
    return { sent: false, skipped: true, reason: 'invalid_phone' }
  }
  if (!process.env.WHATSAPP_API_TOKEN || !process.env.WHATSAPP_PHONE_ID) {
    return { sent: false, skipped: true, reason: 'whatsapp_not_configured' }
  }
  const provider = (process.env.WHATSAPP_PROVIDER || 'meta').toLowerCase().trim()
  try {
    const res =
      provider === 'twilio'
        ? await sendViaTwilioApi(recipient, messageBody)
        : await sendViaMetaCloudApi(recipient, messageBody)
    return { sent: true, ...res }
  } catch (err) {
    logger.warn('Customer WhatsApp nudge failed', { recipient, error: err.message })
    return { sent: false, error: err.message }
  }
}

export default {
  sendAdminWhatsAppAlert,
  sendCustomerWhatsAppMessage,
  formatAdminSubscriptionAlert,
  resolveAdminWhatsAppRecipients,
  normalizeWhatsAppNumber,
}
