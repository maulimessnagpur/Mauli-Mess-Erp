import express from 'express'
import { getAuth } from '@clerk/express'
import Setting, { bulkSetSettings, defaultSettings } from '../models/Setting.js'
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

const isOwnerOnlyKey = (key) =>
  OWNER_ONLY_SETTING_KEYS.has(key) ||
  key.startsWith('upi_') ||
  key.startsWith('bank_') ||
  key.startsWith('bank')

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const isAuthenticated = Boolean(getAuth(req)?.userId)
    const docs = await Setting.find().lean()
    const map = { ...defaultSettings }
    for (const d of docs) {
      map[d.key] = d.value
    }
    if (!isAuthenticated) {
      for (const key of Object.keys(map)) {
        if (isOwnerOnlyKey(key)) {
          delete map[key]
        }
      }
    }
    res.json({ success: true, data: map })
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

    res.json({ success: true, data: { qrUrl, storage } })
  })
)

export default router
