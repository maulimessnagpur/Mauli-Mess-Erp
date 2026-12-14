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

  const rawSupportPhone = process.env.SUPPORT_PHONE || ''
  const supportPhone = rawSupportPhone && !rawSupportPhone.includes('*') ? rawSupportPhone : ''
  const formattedAmount = Number(amountPaid || 0).toLocaleString('en-IN')

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Mauli Mess Subscription Confirmed</title>
</head>
<body style="margin:0;padding:0;background-color:#FDF6E9;font-family:'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#292524;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#FDF6E9;padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="max-width:600px;width:100%;background-color:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E7D8C1;box-shadow:0 6px 24px rgba(122,18,18,0.08);">
          
          <!-- Branded Deep Maroon Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#7A1212 0%,#5A0C0C 100%);padding:28px 32px;text-align:center;border-bottom:4px solid #D98A1C;">
              <div style="display:inline-block;background-color:#1F7A3E;color:#FFFFFF;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;padding:5px 12px;border-radius:999px;margin-bottom:12px;">
                &#9679; 100% Pure Veg Kitchen &middot; Nagpur
              </div>
              <h1 style="margin:0;color:#FFFFFF;font-size:26px;font-weight:800;letter-spacing:-0.01em;">
                Mauli Mess Nagpur
              </h1>
              <p style="margin:8px 0 0;color:#FDE68A;font-size:15px;font-weight:600;">
                &ldquo;घरची चव, माऊलीची माया!&rdquo;
              </p>
            </td>
          </tr>

          <!-- Greeting & Confirmation Banner -->
          <tr>
            <td style="padding:28px 32px 12px;">
              <div style="background-color:#FDF6E9;border-left:4px solid #D98A1C;padding:14px 16px;border-radius:8px;margin-bottom:20px;">
                <p style="margin:0;font-size:14px;font-weight:700;color:#7A1212;">
                  नमस्कार ${escapeHtml(customerName)} जी, आपले माऊली मेस परिवारामध्ये मनःपूर्वक स्वागत आहे!
                </p>
                <p style="margin:6px 0 0;font-size:13px;color:#57534E;line-height:1.5;">
                  Your tiffin subscription has been confirmed and scheduled with our Nagpur kitchen dispatch team.
                </p>
              </div>

              <h2 style="margin:0 0 12px;font-size:16px;font-weight:700;color:#7A1212;text-transform:uppercase;letter-spacing:0.04em;">
                Subscription &amp; Payment Summary
              </h2>

              <!-- Summary Table -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="border-collapse:collapse;border:1px solid #E7E2DA;border-radius:10px;overflow:hidden;font-size:14px;">
                <tr style="background-color:#FDF6E9;">
                  <td style="padding:12px 16px;font-weight:600;color:#57534E;width:42%;border-bottom:1px solid #E7E2DA;">
                    Member Name &amp; Phone
                  </td>
                  <td style="padding:12px 16px;font-weight:700;color:#1C1917;border-bottom:1px solid #E7E2DA;">
                    ${escapeHtml(customerName)}<br />
                    <span style="font-size:12px;font-weight:500;color:#57534E;">${escapeHtml(customerPhone || 'Not provided')}</span>
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px 16px;font-weight:600;color:#57534E;border-bottom:1px solid #E7E2DA;">
                    Membership Plan
                  </td>
                  <td style="padding:12px 16px;font-weight:700;color:#7A1212;border-bottom:1px solid #E7E2DA;">
                    ${escapeHtml(planName)} ${durationDays ? `(${escapeHtml(durationDays)} Days)` : ''}
                  </td>
                </tr>
                <tr style="background-color:#FDF6E9;">
                  <td style="padding:12px 16px;font-weight:600;color:#57534E;border-bottom:1px solid #E7E2DA;">
                    Meal Slots Included
                  </td>
                  <td style="padding:12px 16px;font-weight:700;color:#1F7A3E;border-bottom:1px solid #E7E2DA;">
                    ${escapeHtml(mealSlots)}
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px 16px;font-weight:600;color:#57534E;border-bottom:1px solid #E7E2DA;">
                    Validity Period
                  </td>
                  <td style="padding:12px 16px;font-weight:600;color:#1C1917;border-bottom:1px solid #E7E2DA;">
                    <strong>Start:</strong> ${escapeHtml(startDate)}<br />
                    <strong>Expiry:</strong> ${escapeHtml(endDate)}
                  </td>
                </tr>
                <tr style="background-color:#FDF6E9;">
                  <td style="padding:12px 16px;font-weight:600;color:#57534E;border-bottom:1px solid #E7E2DA;">
                    Delivery Location
                  </td>
                  <td style="padding:12px 16px;color:#1C1917;line-height:1.45;border-bottom:1px solid #E7E2DA;">
                    ${escapeHtml(deliveryAddress)}
                    ${
                      googleMapsLink
                        ? `<div style="margin-top:6px;"><a href="${escapeHtml(
                            googleMapsLink
                          )}" style="color:#7A1212;font-size:12px;font-weight:700;text-decoration:underline;">View Delivery Pin on Google Maps &rarr;</a></div>`
                        : ''
                    }
                  </td>
                </tr>
                <tr>
                  <td style="padding:12px 16px;font-weight:600;color:#57534E;">
                    Amount Paid &amp; UTR
                  </td>
                  <td style="padding:12px 16px;color:#1C1917;">
                    <span style="font-size:16px;font-weight:800;color:#1F7A3E;">&#8377;${escapeHtml(formattedAmount)}</span>
                    <div style="font-size:12px;color:#57534E;margin-top:2px;">
                      Ref / UTR: <strong>${escapeHtml(utrNumber || 'Confirmed')}</strong>
                    </div>
                  </td>
                </tr>
              </table>

              <p style="margin:20px 0 0;font-size:13px;color:#57534E;line-height:1.6;">
                Need to skip a meal, pause your tiffin, or request an extra dabba? Manage everything anytime from your <strong>Mauli Mess Customer Portal</strong>${
                  supportPhone ? ` or call our Nagpur desk at <strong>${escapeHtml(supportPhone)}</strong>` : ''
                }.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color:#7A1212;padding:20px 32px;text-align:center;color:#FDF6E9;">
              <p style="margin:0;font-size:14px;font-weight:700;color:#FDE68A;">
                &ldquo;आपल्या सेवेत सदैव तत्पर — माऊली मेस, नागपूर.&rdquo;
              </p>
              <p style="margin:6px 0 0;font-size:12px;color:#F5D0C5;">
                Fresh Homestyle Pure Veg Tiffins &middot; Dharampeth &amp; Across Nagpur
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`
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
  const subject = 'Welcome to Mauli Mess! Your Subscription is Confirmed 🍱 | घरची चव, माऊलीची माया!'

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
  const subject = `New UPI Payment Proof: ₹${formattedAmount} from ${payload.customerName} (UTR: ${payload.utrNumber})`

  const html = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:20px;background:#FDF6E9;font-family:'Segoe UI',Arial,sans-serif;color:#1C1917;">
  <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:14px;border:1px solid #E7D8C1;overflow:hidden;">
    <div style="background:#7A1212;padding:20px 24px;color:#FFFFFF;">
      <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#FDE68A;">Action Required · Verify UPI Payment</div>
      <h2 style="margin:6px 0 0;font-size:20px;">New Membership Payment Submitted</h2>
    </div>
    <div style="padding:22px 24px;font-size:14px;line-height:1.6;">
      <p style="margin-top:0;">A customer has selected a plan and submitted UPI payment proof for verification:</p>
      <table style="width:100%;border-collapse:collapse;border:1px solid #E7E2DA;font-size:13px;">
        <tr style="background:#FAF8F4;"><td style="padding:10px 12px;font-weight:600;">Customer</td><td style="padding:10px 12px;">${escapeHtml(payload.customerName)} (${escapeHtml(payload.customerPhone || 'No phone')})</td></tr>
        <tr><td style="padding:10px 12px;font-weight:600;">Email</td><td style="padding:10px 12px;">${escapeHtml(payload.customerEmail || 'N/A')}</td></tr>
        <tr style="background:#FAF8F4;"><td style="padding:10px 12px;font-weight:600;">Plan &amp; Slots</td><td style="padding:10px 12px;">${escapeHtml(payload.planName || 'Tiffin Plan')} (${escapeHtml(payload.mealSlots || 'Lunch + Dinner')})</td></tr>
        <tr><td style="padding:10px 12px;font-weight:600;">Amount Paid</td><td style="padding:10px 12px;font-weight:700;color:#1F7A3E;">₹${formattedAmount}</td></tr>
        <tr style="background:#FAF8F4;"><td style="padding:10px 12px;font-weight:600;">UTR / Ref</td><td style="padding:10px 12px;font-family:monospace;font-weight:700;">${escapeHtml(payload.utrNumber)}</td></tr>
        <tr><td style="padding:10px 12px;font-weight:600;">Delivery Area</td><td style="padding:10px 12px;">${escapeHtml(payload.deliveryAddress || 'Nagpur')}</td></tr>
      </table>
      ${
        payload.proofUrl
          ? `<p style="margin:14px 0 0;"><a href="${escapeHtml(payload.proofUrl)}" style="color:#1F7A3E;font-weight:700;">View Payment Screenshot &rarr;</a></p>`
          : ''
      }
      <p style="margin:18px 0 0;font-size:12px;color:#57534E;">Open <strong>Admin Portal &rarr; UPI Verification &amp; Payments</strong> and click <strong>Verify Paid</strong> after confirming the UTR in your bank statement.</p>
    </div>
  </div>
</body>
</html>`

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

  const html = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:20px;background:#FDF6E9;font-family:'Segoe UI',Arial,sans-serif;color:#1C1917;">
  <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:14px;border:1px solid #E7D8C1;overflow:hidden;">
    <div style="background:#1F7A3E;padding:20px 24px;color:#FFFFFF;">
      <h2 style="margin:0;font-size:20px;">Payment Proof Submitted for Verification</h2>
    </div>
    <div style="padding:22px 24px;font-size:14px;line-height:1.6;">
      <p style="margin-top:0;">Namaskar <strong>${escapeHtml(customerName)}</strong> ji,</p>
      <p>We have received your UPI payment proof of <strong>₹${formattedAmount}</strong> (UTR: <code>${escapeHtml(payload.utrNumber)}</code>) for <strong>${escapeHtml(payload.planName || 'Mauli Mess Tiffin Plan')}</strong>.</p>
      <p>Our team will verify the UTR against our bank statement shortly and send you a confirmation email once your subscription is activated.</p>
      <p style="margin-bottom:0;color:#57534E;font-size:12px;">— Mauli Mess Nagpur · 100% Pure Veg Kitchen</p>
    </div>
  </div>
</body>
</html>`

  const info = await transporter.sendMail({
    from: `"${senderName}" <${senderAddress}>`,
    to: customerEmail,
    subject,
    text: `Namaskar ${customerName} ji, we received your UPI payment proof of Rs. ${formattedAmount} (UTR: ${payload.utrNumber}) for ${payload.planName}. We will notify you as soon as it is verified.`,
    html,
  })

  logger.info('Customer payment-submitted email sent', {
    to: customerEmail,
    messageId: info.messageId,
  })

  return { sent: true, messageId: info.messageId }
}

export async function sendCustomerPaymentRejectedEmail(payload) {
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
  const reasonText = payload.reason || 'UTR could not be matched in bank statement'
  const subject = `Payment Verification Issue (UTR: ${payload.utrNumber}) — Mauli Mess Nagpur`

  const html = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:20px;background:#FDF6E9;font-family:'Segoe UI',Arial,sans-serif;color:#1C1917;">
  <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:14px;border:1px solid #E7D8C1;overflow:hidden;">
    <div style="background:#991B1B;padding:20px 24px;color:#FFFFFF;">
      <h2 style="margin:0;font-size:20px;">Payment Proof Needs Attention</h2>
    </div>
    <div style="padding:22px 24px;font-size:14px;line-height:1.6;">
      <p style="margin-top:0;">Namaskar <strong>${escapeHtml(customerName)}</strong> ji,</p>
      <p>Your submitted UPI payment of <strong>₹${formattedAmount}</strong> (UTR: <code>${escapeHtml(payload.utrNumber)}</code>) could not be verified.</p>
      <p style="background:#FEF2F2;border-left:4px solid #DC2626;padding:10px 12px;border-radius:6px;"><strong>Reason:</strong> ${escapeHtml(reasonText)}</p>
      <p>Please re-check your UTR reference or upload a clear screenshot from your Customer Portal.</p>
      <p style="margin-bottom:0;color:#57534E;font-size:12px;">— Mauli Mess Nagpur · 100% Pure Veg Kitchen</p>
    </div>
  </div>
</body>
</html>`

  const info = await transporter.sendMail({
    from: `"${senderName}" <${senderAddress}>`,
    to: customerEmail,
    subject,
    text: `Namaskar ${customerName} ji, your UPI payment of Rs. ${formattedAmount} (UTR: ${payload.utrNumber}) could not be verified. Reason: ${reasonText}. Please re-submit from your Customer Portal.`,
    html,
  })

  logger.info('Customer payment-rejected email sent', {
    to: customerEmail,
    messageId: info.messageId,
  })

  return { sent: true, messageId: info.messageId }
}

export async function sendOwnerContactInquiryEmail(payload) {
  const recipients = await resolveOwnerAndAdminEmails()
  if (recipients.length === 0) {
    return { sent: false, skipped: true, reason: 'missing_owner_email' }
  }

  const transporter = getTransporter()
  if (!transporter) {
    return { sent: false, skipped: true, reason: 'smtp_not_configured' }
  }

  const senderName = process.env.SENDER_NAME || 'Mauli Mess Nagpur'
  const senderAddress = process.env.SENDER_EMAIL || process.env.SMTP_USER
  const subject = `New Website Inquiry from ${payload.name} (${payload.area || 'Nagpur'})`

  const html = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:20px;background:#FDF6E9;font-family:'Segoe UI',Arial,sans-serif;color:#1C1917;">
  <div style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:14px;border:1px solid #E7D8C1;overflow:hidden;">
    <div style="background:#7A1212;padding:18px 22px;color:#FFFFFF;">
      <h2 style="margin:0;font-size:18px;">New Contact Form Inquiry</h2>
    </div>
    <div style="padding:20px 22px;font-size:14px;line-height:1.6;">
      <p><strong>Name:</strong> ${escapeHtml(payload.name)}</p>
      <p><strong>Mobile:</strong> ${escapeHtml(payload.mobile)}</p>
      <p><strong>Nagpur Area:</strong> ${escapeHtml(payload.area || 'Nagpur')}</p>
      <p><strong>Message:</strong><br/>${escapeHtml(payload.message)}</p>
    </div>
  </div>
</body>
</html>`

  const info = await transporter.sendMail({
    from: `"${senderName}" <${senderAddress}>`,
    to: recipients.join(', '),
    subject,
    text: `New Contact Inquiry from ${payload.name} (${payload.mobile}, ${payload.area}): ${payload.message}`,
    html,
  })

  logger.info('Owner contact inquiry email sent', { to: recipients, messageId: info.messageId })
  return { sent: true, recipients, messageId: info.messageId }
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

  const html = `<!DOCTYPE html>
<html>
<body style="margin:0;padding:20px;background:#FDF6E9;font-family:'Segoe UI',Arial,sans-serif;color:#1C1917;">
  <div style="max-width:580px;margin:0 auto;background:#FFFFFF;border-radius:14px;border:1px solid #E7D8C1;overflow:hidden;">
    <div style="background:#1F7A3E;padding:20px 24px;color:#FFFFFF;">
      <div style="font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:#DCFCE7;">Mauli Mess ERP · Payment Verified</div>
      <h2 style="margin:6px 0 0;font-size:20px;">Subscription Activated for ${escapeHtml(payload.customerName)}</h2>
    </div>
    <div style="padding:22px 24px;font-size:14px;line-height:1.6;">
      <table style="width:100%;border-collapse:collapse;border:1px solid #E7E2DA;font-size:13px;">
        <tr style="background:#FAF8F4;"><td style="padding:10px 12px;font-weight:600;">Member</td><td style="padding:10px 12px;">${escapeHtml(payload.customerName)} (${escapeHtml(payload.customerPhone || 'No phone')})</td></tr>
        <tr><td style="padding:10px 12px;font-weight:600;">Email</td><td style="padding:10px 12px;">${escapeHtml(payload.customerEmail || 'N/A')}</td></tr>
        <tr style="background:#FAF8F4;"><td style="padding:10px 12px;font-weight:600;">Plan &amp; Slots</td><td style="padding:10px 12px;">${escapeHtml(payload.planName)} (${escapeHtml(payload.mealSlots)})</td></tr>
        <tr><td style="padding:10px 12px;font-weight:600;">Cycle</td><td style="padding:10px 12px;">${escapeHtml(payload.startDate)} to ${escapeHtml(payload.endDate || 'N/A')}</td></tr>
        <tr style="background:#FAF8F4;"><td style="padding:10px 12px;font-weight:600;">Verified Amount</td><td style="padding:10px 12px;font-weight:700;color:#1F7A3E;">₹${formattedAmount} (UTR: ${escapeHtml(payload.utrNumber)})</td></tr>
        <tr><td style="padding:10px 12px;font-weight:600;">Address</td><td style="padding:10px 12px;">${escapeHtml(payload.deliveryAddress || 'Nagpur')}</td></tr>
      </table>
    </div>
  </div>
</body>
</html>`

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
  sendCustomerPaymentRejectedEmail,
  sendOwnerPaymentVerifiedEmail,
  sendOwnerContactInquiryEmail,
  buildSubscriptionConfirmationHtml,
}
