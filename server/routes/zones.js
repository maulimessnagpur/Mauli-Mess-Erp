import express from 'express'
import { z } from 'zod'
import DeliveryZone from '../models/DeliveryZone.js'
import { authenticate, authorize, asyncHandler } from '../middleware/auth.js'
import { validateBody } from '../middleware/validate.js'

const router = express.Router()

const createZoneSchema = z.object({
  name: z.string().trim().min(2),
  hub: z.string().trim().optional().default('Nagpur'),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Pincode must be 6 digits'),
  lat: z.coerce.number().min(-90).max(90).optional().default(21.1458),
  lng: z.coerce.number().min(-180).max(180).optional().default(79.0882),
  etaLunch: z.string().trim().optional().default('12:45 PM'),
  etaDinner: z.string().trim().optional().default('8:15 PM'),
  available: z.boolean().optional().default(true),
})

function slugify(name) {
  return String(name || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
}

// Public: list delivery zones (active by default, or all when ?all=true)
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const filter = req.query.all === 'true' ? {} : { available: true }
    const zones = await DeliveryZone.find(filter).sort({ sortOrder: 1, name: 1 }).lean()
    res.json({
      success: true,
      data: zones.map((z) => ({
        id: String(z._id),
        name: z.name,
        slug: z.slug,
        hub: z.hub,
        pincode: z.pincode,
        lat: z.lat,
        lng: z.lng,
        etaLunch: z.etaLunch,
        etaDinner: z.etaDinner,
        available: z.available,
      })),
    })
  })
)

router.post(
  '/',
  authenticate,
  authorize('super_admin', 'admin'),
  validateBody(createZoneSchema),
  asyncHandler(async (req, res) => {
    const { name, hub = 'Nagpur', pincode, lat = 21.1458, lng = 79.0882, etaLunch = '12:45 PM', etaDinner = '8:15 PM', available = true } = req.body
    if (!name || !pincode) {
      return res.status(400).json({ success: false, message: 'Zone name and pincode are required' })
    }
    const cleanName = String(name).trim()
    const zone = await DeliveryZone.create({
      name: cleanName,
      slug: slugify(cleanName) || `zone-${Date.now()}`,
      hub: String(hub).trim(),
      pincode: String(pincode).trim(),
      lat: Number(lat),
      lng: Number(lng),
      etaLunch: String(etaLunch).trim(),
      etaDinner: String(etaDinner).trim(),
      available: Boolean(available),
    })
    res.status(201).json({
      success: true,
      data: {
        id: String(zone._id),
        name: zone.name,
        slug: zone.slug,
        hub: zone.hub,
        pincode: zone.pincode,
        lat: zone.lat,
        lng: zone.lng,
        etaLunch: zone.etaLunch,
        etaDinner: zone.etaDinner,
        available: zone.available,
      },
    })
  })
)

router.patch(
  '/:id',
  authenticate,
  authorize('super_admin', 'admin'),
  asyncHandler(async (req, res) => {
    const allowed = ['name', 'hub', 'pincode', 'lat', 'lng', 'etaLunch', 'etaDinner', 'available', 'sortOrder']
    const patch = {}
    for (const k of allowed) {
      if (req.body[k] !== undefined) patch[k] = req.body[k]
    }
    if (patch.name) patch.slug = slugify(patch.name)
    const zone = await DeliveryZone.findByIdAndUpdate(req.params.id, patch, { new: true })
    if (!zone) return res.status(404).json({ success: false, message: 'Delivery zone not found' })
    res.json({ success: true, data: { ...zone.toObject(), id: String(zone._id) } })
  })
)

router.delete(
  '/:id',
  authenticate,
  authorize('super_admin', 'admin'),
  asyncHandler(async (req, res) => {
    const deleted = await DeliveryZone.findByIdAndDelete(req.params.id)
    if (!deleted) return res.status(404).json({ success: false, message: 'Delivery zone not found' })
    res.json({ success: true, message: 'Zone deleted' })
  })
)

export default router
