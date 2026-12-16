import express from 'express'
import Setting, { bulkSetSettings, buildNormalizedSettingsMap } from '../models/Setting.js'
import { AuditLog } from '../src/models/AuditLog.js'
import { logAction } from '../src/utils/logAction.js'
import { uploadQr } from '../middleware/upload.js'
import { isCloudinaryConfigured, uploadBufferToCloudinary } from '../config/cloudinary.js'
import { authenticate, authorize, asyncHandler } from '../middleware/auth.js'

const router = express.Router()

const OWNER_ONLY_SETTING_KEYS = new Set([
  'upiId',
  'upi_id',
  'upiMerchantName',
  'upi_merchant_name',
  'upiQrLabel',
  'upi_qr_label',
  'upiQrImageUrl',
  'upi_qr_image',
  'default_vupi_id',
  'default_vupi_qr_id',
  'bankAccountHolder',
  'bank_account_holder',
  'bankName',
  'bank_name',
  'bankAccountNumber',
  'bank_account_number',
  'bankIfsc',
  'bank_ifsc',
  'bankBranch',
  'bank_branch',
])

const SENSITIVE_LOG_KEYS = new Set([
  'bankAccountHolder',
  'bank_account_holder',
  'bankName',
  'bank_name',
  'bankAccountNumber',
  'bank_account_number',
  'bankIfsc',
  'bank_ifsc',
  'bankBranch',
  'bank_branch',
  'deliveryZones',
  'areas',
])

const SETTING_LABELS = {
  extraTiffinPrice: 'Extra Guest Tiffin Charge',
  extra_tiffin_price: 'Extra Guest Tiffin Charge',
  extraTiffinCutoffMinutes: 'Request Cutoff Minutes',
  extra_tiffin_cutoff_minutes: 'Request Cutoff Minutes',
  skipDayPolicy: 'Skipped-Day Policy',
  skip_day_policy: 'Skipped-Day Policy',
  minSkipDaysForExtension: 'Minimum Skipped Days Threshold',
  min_skip_days_for_extension: 'Minimum Skipped Days Threshold',
  skipExtensionDays: 'Membership Extension Days',
  skip_extension_days: 'Membership Extension Days',
  pauseApprovalRequired: 'Pause Approval Required',
  pause_approval_required: 'Pause Approval Required',
  screenshotRequired: 'Payment Screenshot Required',
  screenshot_required: 'Payment Screenshot Required',
  payment_proof_required: 'Payment Proof Required',
  cancellation_days_before: 'Cancellation Notice Days',
  suspension_threshold_days: 'Unpaid Suspension Threshold Days',
  lunchWindow: 'Lunch Delivery Window',
  dinnerWindow: 'Dinner Delivery Window',
  kitchenHubLabel: 'Kitchen Hub Label',
  kitchenAddress: 'Central Kitchen Address',
  supportPhone: 'Support Phone Number',
  whatsappNumber: 'WhatsApp Number',
  upiId: 'Official UPI ID',
  upiMerchantName: 'UPI Merchant Name',
}

const isOwnerOnlyKey = (key) =>
  OWNER_ONLY_SETTING_KEYS.has(key) ||
  key.startsWith('upi_') ||
  key.startsWith('bank_') ||
  key.startsWith('bank')

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const docs = await Setting.find().lean()
    const map = buildNormalizedSettingsMap(docs)
    res.json({ success: true, data: map })
  })
)

router.get(
  '/logs',
  asyncHandler(async (_req, res) => {
    const [auditEntries, settingDocs] = await Promise.all([
      AuditLog.find({ action: 'UPDATE_SETTINGS' }).sort({ createdAt: -1 }).limit(25).lean(),
      Setting.find({ key: { $nin: Array.from(SENSITIVE_LOG_KEYS) } })
        .sort({ updatedAt: -1 })
        .limit(30)
        .lean(),
    ])

    const logs = []
    for (const entry of auditEntries) {
      const changes = entry.details?.changes || {}
      for (const [key, val] of Object.entries(changes)) {
        if (SENSITIVE_LOG_KEYS.has(key)) continue
        logs.push({
          id: `${entry._id}-${key}`,
          key,
          label: SETTING_LABELS[key] || key,
          value: val,
          actorRole: entry.actorRole || 'admin',
          updatedAt: entry.createdAt,
        })
      }
    }

    if (logs.length === 0) {
      for (const doc of settingDocs) {
        logs.push({
          id: String(doc._id),
          key: doc.key,
          label: SETTING_LABELS[doc.key] || doc.key,
          value: doc.value,
          actorRole: 'admin',
          updatedAt: doc.updatedAt,
        })
      }
    }

    const latestTimestamp = logs[0]?.updatedAt || settingDocs[0]?.updatedAt || null
    res.json({
      success: true,
      data: {
        lastUpdatedAt: latestTimestamp,
        logs: logs.slice(0, 20),
      },
    })
  })
)

router.put(
  '/',
  authenticate,
  authorize('super_admin', 'admin'),
  asyncHandler(async (req, res) => {
    const entries = Object.entries(req.body || {})
    const touchesOwnerFields = entries.some(([key]) => isOwnerOnlyKey(key))

    if (touchesOwnerFields && req.user.role !== 'super_admin') {
      return res.status(403).json({
        success: false,
        message: 'Only Super Admin (Owner) can update UPI QR or bank details.',
      })
    }

    const pairs = entries.map(([key, value]) => ({ key, value }))
    await bulkSetSettings(pairs)

    const safeChanges = Object.fromEntries(
      entries.filter(([key]) => !SENSITIVE_LOG_KEYS.has(key))
    )
    if (Object.keys(safeChanges).length > 0) {
      await logAction({
        req,
        action: 'UPDATE_SETTINGS',
        entityType: 'Setting',
        details: { updatedKeys: Object.keys(safeChanges), changes: safeChanges },
      })
    }

    res.json({ success: true, message: 'Settings updated' })
  })
)

router.post(
  '/upi-qr',
  authenticate,
  authorize('super_admin'),
  uploadQr.single('qr'),
  asyncHandler(async (req, res) => {
    if (!req.file) return res.status(400).json({ success: false, message: 'QR image required' })

    let qrUrl
    let storage = 'local'

    if (isCloudinaryConfigured() && req.file.buffer) {
      const uploaded = await uploadBufferToCloudinary(req.file.buffer, {
        folder: 'mauli-mess/qrcodes',
        publicId: `official-upi-qr-${Date.now()}`,
      })
      qrUrl = uploaded.url
      storage = 'cloudinary'
    } else {
      qrUrl = `/uploads/qrcodes/${req.file.filename}`
    }

    await bulkSetSettings([
      { key: 'upiQrImageUrl', value: qrUrl },
      { key: 'upi_qr_image', value: qrUrl },
    ])

    await logAction({
      req,
      action: 'UPDATE_SETTINGS',
      entityType: 'Setting',
      details: { updatedKeys: ['upiQrImageUrl'], changes: { upiQrImageUrl: 'Updated Official UPI QR' } },
    })

    res.json({ success: true, data: { qrUrl, storage } })
  })
)

export default router
