import express from 'express'
import Setting, { bulkSetSettings, defaultSettings } from '../models/Setting.js'
import { uploadQr } from '../middleware/upload.js'
import { authenticate, authorize, asyncHandler } from '../middleware/auth.js'

const router = express.Router()

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const docs = await Setting.find().lean()
    const map = { ...defaultSettings }
    for (const d of docs) {
      map[d.key] = d.value
    }
    res.json({ success: true, data: map })
  })
)

router.put(
  '/',
  authenticate,
  authorize('super_admin', 'admin'),
  asyncHandler(async (req, res) => {
    const pairs = Object.entries(req.body || {}).map(([key, value]) => ({ key, value }))
    await bulkSetSettings(pairs)
    res.json({ success: true, message: 'Settings updated' })
  })
)

router.post(
  '/upi-qr',
  authenticate,
  authorize('super_admin', 'admin'),
  uploadQr.single('qr'),
  asyncHandler(async (req, res) => {
    if (!req.file) return res.status(400).json({ success: false, message: 'QR image required' })
    const qrUrl = `/uploads/qrcodes/${req.file.filename}`
    await bulkSetSettings([{ key: 'upi_qr_image', value: qrUrl }])
    res.json({ success: true, data: { qrUrl } })
  })
)

export default router
