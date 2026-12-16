import nodemailer from 'nodemailer'
import logger from './logger.js'

let cachedTransporter = null

function getTransporter() {
  if (cachedTransporter) return cachedTransporter

  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_SECURE } = process.env
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    return null
  }

  const port = Number(SMTP_PORT) || 587
  const secure =
    typeof SMTP_SECURE === 'string'
      ? SMTP_SECURE.toLowerCase() === 'true'
      : port === 465

  cachedTransporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure,
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  })

  return cachedTransporter
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function renderMobileEmailShell({ title, preheader, headerBg, badgeText, badgeBg, heading, subheading, bodyHtml, footerHtml }) {
  return `<!DOCTYPE html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="X-UA-Compatible" content="IE=edge" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="format-detection" content="telephone=no,address=no,email=no,date=no" />
  <title>${escapeHtml(title)}</title>
  <style type="text/css">
    body, table, td, a { -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
    table, td { mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
    body { margin: 0 !important; padding: 0 !important; width: 100% !important; background-color: #FDF6E9; }
    .wrap-break { word-break: break-word; overflow-wrap: anywhere; }
    @media only screen and (max-width: 600px) {
      .email-outer { padding: 12px 8px !important; }
      .email-card { width: 100% !important; max-width: 100% !important; border-radius: 12px !important; }
      .email-header { padding: 22px 16px !important; }
      .email-title { font-size: 21px !important; line-height: 1.25 !important; }
      .email-body { padding: 18px 16px !important; }
      .detail-cell { padding: 11px 12px !important; }
      .cta-btn { display: block !important; width: 100% !important; box-sizing: border-box !important; text-align: center !important; }
      .email-footer { padding: 16px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:#FDF6E9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1C1917;">
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:#FDF6E9;">
    ${escapeHtml(preheader || title)}
  </div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" class="email-outer" style="background-color:#FDF6E9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" class="email-card" style="max-width:560px;width:100%;background-color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E7D8C1;box-shadow:0 4px 18px rgba(28,25,23,0.06);">
          <tr>
            <td class="email-header" style="background:${headerBg};padding:24px 24px;text-align:center;border-bottom:3px solid #D98A1C;">
              <div style="display:inline-block;background-color:${badgeBg};color:#FFFFFF;font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;padding:4px 12px;border-radius:999px;margin-bottom:10px;">
                ${badgeText}
              </div>
              <h1 class="email-title" style="margin:0;color:#FFFFFF;font-size:23px;font-weight:800;line-height:1.25;letter-spacing:-0.01em;">
                ${escapeHtml(heading)}
              </h1>
              ${
                subheading
                  ? `<p style="margin:6px 0 0;color:#FDE68A;font-size:14px;font-weight:600;line-height:1.4;">${subheading}</p>`
                  : ''
              }
            </td>
          </tr>
          <tr>
            <td class="email-body" style="padding:22px 24px;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td class="email-footer" style="background-color:#292524;padding:18px 20px;text-align:center;color:#FAF8F4;">
              ${footerHtml}
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
}

function renderStackedRows(items) {
  const rows = items
    .map((item, idx) => {
      const bg = idx % 2 === 0 ? '#FAF8F4' : '#FFFFFF'
      const borderBottom = idx < items.length - 1 ? 'border-bottom:1px solid #E7E2DA;' : ''
      return `
        <tr>
          <td class="detail-cell" style="background-color:${bg};padding:12px 14px;${borderBottom}">
            <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;color:#78716C;margin-bottom:4px;">
              ${escapeHtml(item.label)}
            </div>
            <div class="wrap-break" style="font-size:15px;font-weight:600;color:#1C1917;line-height:1.45;">
              ${item.valueHtml}
            </div>
          </td>
        </tr>`
    })
    .join('')

  return `
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="width:100%;border-collapse:separate;border-spacing:0;border:1px solid #E7E2DA;border-radius:12px;overflow:hidden;">
      ${rows}
    </table>`
}

export function buildSubscriptionConfirmationHtml(payload) {
  const {
    customerName,
    customerPhone,
    planName,
    mealSlots,
    durationDays,
    startDate,
    endDate,
    deliveryAddress,
    googleMapsLink,
    amountPaid,
    utrNumber,
  } = payload

  const supportPhone = process.env.SUPPORT_PHONE || '+91 98230 12345'
  const formattedAmount = Number(amountPaid || 0).toLocaleString('en-IN')

  const detailItems = [
    {
      label: 'Member Name & Phone',
      valueHtml: `${escapeHtml(customerName)}<br /><span style="font-size:13px;font-weight:500;color:#57534E;">${escapeHtml(customerPhone || 'Not provided')}</span>`,
    },
    {
      label: 'Membership Plan',
      valueHtml: `<span style="color:#7A1212;font-weight:700;">${escapeHtml(planName)}</span>${durationDays ? ` <span style="font-size:13px;color:#57534E;">(${escapeHtml(durationDays)} Days)</span>` : ''}`,
    },
    {
      label: 'Meal Slots Included',
      valueHtml: `<span style="color:#1F7A3E;font-weight:700;">${escapeHtml(mealSlots)}</span>`,
    },
    {
      label: 'Validity Period',
      valueHtml: `<strong>Start:</strong> ${escapeHtml(startDate)}<br /><strong>Expiry:</strong> ${escapeHtml(endDate)}`,
    },
    {
      label: 'Delivery Location',
      valueHtml: `${escapeHtml(deliveryAddress)}${
        googleMapsLink
          ? `<div style="margin-top:8px;"><a href="${escapeHtml(googleMapsLink)}" class="cta-btn" style="display:inline-block;background-color:#7A1212;color:#FFFFFF;font-size:13px;font-weight:700;text-decoration:none;padding:8px 14px;border-radius:8px;">Open Pin in Google Maps &rarr;</a></div>`
          : ''
      }`,
    },
    {
      label: 'Amount Paid & UTR Reference',
      valueHtml: `<span style="font-size:18px;font-weight:800;color:#1F7A3E;">&#8377;${escapeHtml(formattedAmount)}</span><div style="font-size:13px;font-weight:500;color:#57534E;margin-top:3px;">UTR / Ref: <strong style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#1C1917;">${escapeHtml(utrNumber || 'Confirmed')}</strong></div>`,
    },
  ]

  const bodyHtml = `
    <div style="background-color:#FDF6E9;border-left:4px solid #D98A1C;padding:12px 14px;border-radius:8px;margin-bottom:18px;">
      <p style="margin:0;font-size:15px;font-weight:700;color:#7A1212;line-height:1.45;">
        नमस्कार ${escapeHtml(customerName)} जी, आपले माऊली मेस परिवारामध्ये मनःपूर्वक स्वागत आहे!
      </p>
      <p style="margin:6px 0 0;font-size:13px;color:#57534E;line-height:1.5;">
        Your payment has been verified by our team and your tiffin subscription is now active!
      </p>
    </div>

    <h2 style="margin:0 0 10px;font-size:13px;font-weight:800;color:#7A1212;text-transform:uppercase;letter-spacing:0.06em;">
      Subscription &amp; Payment Details
    </h2>

    ${renderStackedRows(detailItems)}

    <p style="margin:18px 0 0;font-size:13px;color:#57534E;line-height:1.6;">
      Need to skip a meal, pause your tiffin, or request an extra dabba? Manage everything anytime from your <strong>Mauli Mess Customer Portal</strong> or call our Nagpur desk at <a href="tel:${escapeHtml(supportPhone.replace(/\s+/g, ''))}" style="color:#7A1212;font-weight:700;text-decoration:none;">${escapeHtml(supportPhone)}</a>.
    </p>
  `

  const footerHtml = `
    <p style="margin:0;font-size:13px;font-weight:700;color:#FDE68A;">
      &ldquo;आपल्या सेवेत सदैव तत्पर — माऊली मेस, नागपूर.&rdquo;
    </p>
    <p style="margin:5px 0 0;font-size:11px;color:#D6D3D1;">
      Fresh Homestyle Pure Veg Tiffins &middot; Dharampeth &amp; Across Nagpur
    </p>
  `

  return renderMobileEmailShell({
    title: 'Mauli Mess Subscription Confirmed',
    preheader: `${planName} (${mealSlots}) confirmed from ${startDate} to ${endDate}.`,
    headerBg: 'linear-gradient(135deg,#7A1212 0%,#5A0C0C 100%)',
    badgeText: '&#9679; 100% Pure Veg Kitchen &middot; Nagpur',
    badgeBg: '#1F7A3E',
    heading: 'Mauli Mess Nagpur',
    subheading: '&ldquo;घरची चव, माऊलीची माया!&rdquo;',
    bodyHtml,
    footerHtml,
  })
}

export async function sendCustomerConfirmationEmail(payload) {
  const { customerEmail, customerName } = payload

  if (!customerEmail) {
    logger.warn('Skipping confirmation email: customer email is missing', { customerName })
    return { sent: false, skipped: true, reason: 'missing_recipient_email' }
  }

  const transporter = getTransporter()
  if (!transporter) {
    logger.warn('Skipping confirmation email: SMTP credentials not configured in .env', {
      customerEmail,
    })
    return { sent: false, skipped: true, reason: 'smtp_not_configured' }
  }

  const senderName = process.env.SENDER_NAME || 'Mauli Mess Nagpur'
  const senderAddress = process.env.SENDER_EMAIL || process.env.SMTP_USER
  const subject = 'Payment Verified & Subscription Activated ✅ — Mauli Mess Nagpur'

  const textFallback = [
    `Namaskar ${customerName},`,
    'घरची चव, माऊलीची माया!',
    '',
    'Your Mauli Mess Nagpur subscription is confirmed:',
    `- Plan: ${payload.planName} (${payload.mealSlots})`,
    `- Validity: ${payload.startDate} to ${payload.endDate}`,
    `- Delivery Location: ${payload.deliveryAddress}`,
    `- Map Pin: ${payload.googleMapsLink}`,
    `- Amount Paid: Rs. ${payload.amountPaid} (UTR: ${payload.utrNumber})`,
    '',
    'आपल्या सेवेत सदैव तत्पर — माऊली मेस, नागपूर.',
  ].join('\n')

  const info = await transporter.sendMail({
    from: `"${senderName}" <${senderAddress}>`,
    to: customerEmail,
    subject,
    text: textFallback,
    html: buildSubscriptionConfirmationHtml(payload),
  })

  logger.info('Customer subscription confirmation email sent', {
    to: customerEmail,
    messageId: info.messageId,
  })

  return { sent: true, messageId: info.messageId }
}

export async function resolveOwnerAndAdminEmails() {
  const recipients = new Set()

  const envEmails = [
    process.env.OWNER_EMAIL,
    ...(process.env.ADMIN_EMAILS || '').split(','),
  ]
  for (const raw of envEmails) {
    const clean = String(raw || '').trim().toLowerCase()
    if (clean && clean.includes('@')) recipients.add(clean)
  }

  try {
    const User = (await import('../models/User.js')).default
    const admins = await User.find({
      role: { $in: ['super_admin', 'admin'] },
      status: { $ne: 'inactive' },
    })
      .select('email')
      .lean()
    for (const a of admins) {
      const clean = String(a.email || '').trim().toLowerCase()
      if (clean && clean.includes('@')) recipients.add(clean)
    }
  } catch (err) {
    logger.warn('Could not query admin user emails from DB', { error: err.message })
  }

  return Array.from(recipients)
}

export async function sendOwnerPaymentSubmittedEmail(payload) {
  const recipients = await resolveOwnerAndAdminEmails()
  if (recipients.length === 0) {
    logger.warn('Skipping owner payment-submitted email: no OWNER_EMAIL or admin user email found')
    return { sent: false, skipped: true, reason: 'missing_owner_email' }
  }

  const transporter = getTransporter()
  if (!transporter) {
    logger.warn('Skipping owner payment-submitted email: SMTP credentials not configured in .env')
    return { sent: false, skipped: true, reason: 'smtp_not_configured' }
  }

  const senderName = process.env.SENDER_NAME || 'Mauli Mess Nagpur'
  const senderAddress = process.env.SENDER_EMAIL || process.env.SMTP_USER
  const formattedAmount = Number(payload.amountPaid || 0).toLocaleString('en-IN')
  const subject = `New Membership Joined — Please Verify Payment: ₹${formattedAmount} from ${payload.customerName} (UTR: ${payload.utrNumber})`

  const detailItems = [
    {
      label: 'Customer & Phone',
      valueHtml: `${escapeHtml(payload.customerName)}<br /><span style="font-size:13px;font-weight:500;color:#57534E;">${escapeHtml(payload.customerPhone || 'No phone provided')}</span>`,
    },
    {
      label: 'Email Address',
      valueHtml: `<span style="font-size:14px;font-weight:500;">${escapeHtml(payload.customerEmail || 'N/A')}</span>`,
    },
    {
      label: 'Plan & Meal Slots',
      valueHtml: `${escapeHtml(payload.planName || 'Tiffin Plan')} <span style="font-size:13px;color:#57534E;">(${escapeHtml(payload.mealSlots || 'Lunch + Dinner')})</span>`,
    },
    {
      label: 'Amount Paid',
      valueHtml: `<span style="font-size:18px;font-weight:800;color:#1F7A3E;">&#8377;${escapeHtml(formattedAmount)}</span>`,
    },
    {
      label: 'UTR / Transaction Reference',
      valueHtml: `<span style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:15px;font-weight:700;color:#1C1917;">${escapeHtml(payload.utrNumber)}</span>`,
    },
    {
      label: 'Delivery Location',
      valueHtml: escapeHtml(payload.deliveryAddress || 'Nagpur'),
    },
  ]

  const bodyHtml = `
    <p style="margin:0 0 14px;font-size:14px;color:#44403C;line-height:1.5;">
      <strong>${escapeHtml(payload.customerName)}</strong> has joined a membership plan and completed their UPI payment. Please verify their payment details below:
    </p>
    ${renderStackedRows(detailItems)}
    ${
      payload.proofUrl
        ? `<div style="margin-top:16px;"><a href="${escapeHtml(payload.proofUrl)}" class="cta-btn" style="display:inline-block;background-color:#1F7A3E;color:#FFFFFF;font-size:13px;font-weight:700;text-decoration:none;padding:10px 16px;border-radius:8px;">View Payment Screenshot &rarr;</a></div>`
        : ''
    }
    <p style="margin:16px 0 0;font-size:12px;color:#57534E;line-height:1.55;">
      Open <strong>Admin Portal &rarr; UPI Verification &amp; Payments</strong> and click <strong>Verify Paid</strong> after confirming the UTR in your bank statement.
    </p>
  `

  const footerHtml = `
    <p style="margin:0;font-size:12px;font-weight:700;color:#FDE68A;">Mauli Mess Nagpur · Admin Alert</p>
  `

  const html = renderMobileEmailShell({
    title: 'New Membership Payment Submitted',
    preheader: `₹${formattedAmount} from ${payload.customerName} (UTR: ${payload.utrNumber})`,
    headerBg: '#7A1212',
    badgeText: 'Action Required &middot; Verify UPI Payment',
    badgeBg: '#B45309',
    heading: 'New Member Joined — Verify Payment',
    subheading: null,
    bodyHtml,
    footerHtml,
  })

  const info = await transporter.sendMail({
    from: `"${senderName}" <${senderAddress}>`,
    to: recipients.join(', '),
    subject,
    text: `New UPI Payment Proof: Rs. ${formattedAmount} from ${payload.customerName} (${payload.customerEmail || ''}) | Plan: ${payload.planName} | UTR: ${payload.utrNumber}`,
    html,
  })

  logger.info('Owner payment-submitted alert email sent', { to: recipients, messageId: info.messageId })
  return { sent: true, recipients, messageId: info.messageId }
}

export async function sendCustomerPaymentSubmittedEmail(payload) {
  const { customerEmail, customerName } = payload
  if (!customerEmail) {
    return { sent: false, skipped: true, reason: 'missing_recipient_email' }
  }

  const transporter = getTransporter()
  if (!transporter) {
    return { sent: false, skipped: true, reason: 'smtp_not_configured' }
  }

  const senderName = process.env.SENDER_NAME || 'Mauli Mess Nagpur'
  const senderAddress = process.env.SENDER_EMAIL || process.env.SMTP_USER
  const formattedAmount = Number(payload.amountPaid || 0).toLocaleString('en-IN')
  const subject = `Payment Proof Received (UTR: ${payload.utrNumber}) — Mauli Mess Nagpur`

  const detailItems = [
    {
      label: 'Plan Selected',
      valueHtml: escapeHtml(payload.planName || 'Mauli Mess Tiffin Plan'),
    },
    {
      label: 'Amount Submitted',
      valueHtml: `<span style="font-size:18px;font-weight:800;color:#1F7A3E;">&#8377;${escapeHtml(formattedAmount)}</span>`,
    },
    {
      label: 'UTR / Reference Number',
      valueHtml: `<span style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:15px;font-weight:700;">${escapeHtml(payload.utrNumber)}</span>`,
    },
    {
      label: 'Status',
      valueHtml: `<span style="color:#B45309;font-weight:700;">Pending Admin Verification</span>`,
    },
  ]

  const bodyHtml = `
    <p style="margin:0 0 14px;font-size:15px;color:#1C1917;line-height:1.5;">
      Namaskar <strong>${escapeHtml(customerName)}</strong> ji,
    </p>
    <p style="margin:0 0 16px;font-size:14px;color:#44403C;line-height:1.55;">
      We have received your UPI payment proof. Our team will verify the UTR against our bank statement shortly and send you a confirmation email once your subscription is activated.
    </p>
    ${renderStackedRows(detailItems)}
  `

  const footerHtml = `
    <p style="margin:0;font-size:12px;font-weight:700;color:#FDE68A;">Mauli Mess Nagpur · 100% Pure Veg Kitchen</p>
  `

  const html = renderMobileEmailShell({
    title: 'Payment Proof Received',
    preheader: `We received your UPI payment proof of ₹${formattedAmount} (UTR: ${payload.utrNumber}).`,
    headerBg: '#1F7A3E',
    badgeText: 'Payment Proof Received',
    badgeBg: '#14532D',
    heading: 'Submitted for Verification',
    subheading: 'Mauli Mess Nagpur',
    bodyHtml,
    footerHtml,
  })

  const info = await transporter.sendMail({
    from: `"${senderName}" <${senderAddress}>`,
    to: customerEmail,
    subject,
    text: `Namaskar ${customerName} ji, we received your UPI payment proof of Rs. ${formattedAmount} (UTR: ${payload.utrNumber}) for ${payload.planName}. We will notify you as soon as it is verified.`,
    html,
  })

  return { sent: true, messageId: info.messageId }
}

export async function sendOwnerPaymentVerifiedEmail(payload) {
  const recipients = await resolveOwnerAndAdminEmails()
  if (recipients.length === 0) {
    logger.warn('Skipping owner payment-verified email: no OWNER_EMAIL or admin user email found')
    return { sent: false, skipped: true, reason: 'missing_owner_email' }
  }

  const transporter = getTransporter()
  if (!transporter) {
    logger.warn('Skipping owner payment-verified email: SMTP credentials not configured in .env')
    return { sent: false, skipped: true, reason: 'smtp_not_configured' }
  }

  const senderName = process.env.SENDER_NAME || 'Mauli Mess Nagpur'
  const senderAddress = process.env.SENDER_EMAIL || process.env.SMTP_USER
  const formattedAmount = Number(payload.amountPaid || 0).toLocaleString('en-IN')
  const subject = `Payment Verified & Subscription Activated: ${payload.customerName} (₹${formattedAmount})`

  const detailItems = [
    {
      label: 'Member & Phone',
      valueHtml: `${escapeHtml(payload.customerName)}<br /><span style="font-size:13px;font-weight:500;color:#57534E;">${escapeHtml(payload.customerPhone || 'No phone provided')}</span>`,
    },
    {
      label: 'Email Address',
      valueHtml: `<span style="font-size:14px;font-weight:500;">${escapeHtml(payload.customerEmail || 'N/A')}</span>`,
    },
    {
      label: 'Plan & Meal Slots',
      valueHtml: `${escapeHtml(payload.planName)} <span style="font-size:13px;color:#57534E;">(${escapeHtml(payload.mealSlots)})</span>`,
    },
    {
      label: 'Subscription Cycle',
      valueHtml: `${escapeHtml(payload.startDate)} to ${escapeHtml(payload.endDate || 'N/A')}`,
    },
    {
      label: 'Verified Amount & UTR',
      valueHtml: `<span style="font-size:18px;font-weight:800;color:#1F7A3E;">&#8377;${escapeHtml(formattedAmount)}</span><div style="font-size:13px;font-weight:500;color:#57534E;margin-top:3px;">UTR: <strong style="font-family:ui-monospace,SFMono-Regular,Menlo,monospace;color:#1C1917;">${escapeHtml(payload.utrNumber)}</strong></div>`,
    },
    {
      label: 'Delivery Address',
      valueHtml: escapeHtml(payload.deliveryAddress || 'Nagpur'),
    },
  ]

  const bodyHtml = `
    ${renderStackedRows(detailItems)}
  `

  const footerHtml = `
    <p style="margin:0;font-size:12px;font-weight:700;color:#FDE68A;">Mauli Mess ERP · Subscription Activated</p>
  `

  const html = renderMobileEmailShell({
    title: 'Subscription Activated',
    preheader: `Payment verified for ${payload.customerName} (₹${formattedAmount}).`,
    headerBg: '#1F7A3E',
    badgeText: 'Mauli Mess ERP &middot; Payment Verified',
    badgeBg: '#14532D',
    heading: `Activated: ${payload.customerName}`,
    subheading: null,
    bodyHtml,
    footerHtml,
  })

  const info = await transporter.sendMail({
    from: `"${senderName}" <${senderAddress}>`,
    to: recipients.join(', '),
    subject,
    text: `Payment Verified: Rs. ${formattedAmount} (UTR: ${payload.utrNumber}) from ${payload.customerName} (${payload.customerEmail}). Plan: ${payload.planName} (${payload.mealSlots}), ${payload.startDate} to ${payload.endDate}.`,
    html,
  })

  logger.info('Owner payment-verified email sent', { to: recipients, messageId: info.messageId })
  return { sent: true, recipients, messageId: info.messageId }
}

export default {
  sendCustomerConfirmationEmail,
  sendOwnerPaymentSubmittedEmail,
  sendCustomerPaymentSubmittedEmail,
  sendOwnerPaymentVerifiedEmail,
  buildSubscriptionConfirmationHtml,
}
