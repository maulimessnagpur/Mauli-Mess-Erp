import { getSetting } from '../models/Setting.js'
import DeliveryZone from '../models/DeliveryZone.js'

export const NAGPUR_CENTER = { lat: 21.1458, lng: 79.0882 }

export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const R = 6371
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function hasValidDeliveryAddress(address, area = '', zones = []) {
  const clean = String(address || '').trim()
  if (clean.length < 8) return false

  const normalized = clean.toLowerCase().replace(/\s+/g, ' ')
  const cleanArea = String(area || '').trim().toLowerCase()

  const barePlaceholders = new Set([
    'nagpur',
    'nagpur, maharashtra',
    'nagpur, maharashtra, india',
    ...(cleanArea
      ? [
          cleanArea,
          `${cleanArea}, nagpur`,
          `${cleanArea} nagpur`,
          `${cleanArea}, nagpur, maharashtra`,
        ]
      : []),
    ...zones.flatMap((z) => {
      const zn = String(z.name || '').toLowerCase()
      return [
        zn,
        `${zn}, nagpur`,
        `${zn} nagpur`,
        `${zn}, nagpur ${z.pincode || ''}`.trim(),
        `${zn}, nagpur, ${z.pincode || ''}`.trim(),
      ]
    }),
  ])

  return !barePlaceholders.has(normalized)
}

export async function getConfiguredDeliveryZones() {
  const dbZones = await DeliveryZone.find().sort({ sortOrder: 1, name: 1 }).lean()
  if (dbZones.length > 0) {
    return dbZones.map((z) => ({ ...z, id: String(z._id) }))
  }

  const rawZones = await getSetting('deliveryZones', null)
  if (Array.isArray(rawZones)) return rawZones
  if (typeof rawZones === 'string') {
    try {
      const parsed = JSON.parse(rawZones)
      if (Array.isArray(parsed)) return parsed
    } catch {
      return []
    }
  }
  return []
}

export async function validateCustomerDeliveryEligibility(customer) {
  const zones = await getConfiguredDeliveryZones()
  if (!customer || !hasValidDeliveryAddress(customer.address, customer.area, zones)) {
    return {
      ok: false,
      statusCode: 400,
      message: 'Please provide your complete Nagpur delivery address before completing payment.',
    }
  }

  if (zones.length === 0) {
    return {
      ok: false,
      statusCode: 503,
      message: 'Delivery zones are not configured yet. Please contact the admin.',
    }
  }

  const activeZones = zones.filter((z) => z.available !== false)
  const pool = activeZones.length > 0 ? activeZones : zones

  const lat = Number(customer.lat ?? NAGPUR_CENTER.lat)
  const lng = Number(customer.lng ?? NAGPUR_CENTER.lng)
  const haystack = `${customer.address || ''} ${customer.area || ''}`.toLowerCase()

  let nearestActive = pool[0]
  let distActive = Infinity
  for (const z of pool) {
    const d = haversineKm(lat, lng, Number(z.lat), Number(z.lng))
    if (d < distActive) {
      distActive = d
      nearestActive = z
    }
  }

  const isNagpurCity =
    haystack.includes('nagpur') ||
    haversineKm(lat, lng, NAGPUR_CENTER.lat, NAGPUR_CENTER.lng) <= 22

  const nameMatchedZone =
    isNagpurCity &&
    zones.find((z) => haystack.includes(String(z.name || '').toLowerCase()))

  if (nameMatchedZone && nameMatchedZone.available === false) {
    return {
      ok: false,
      statusCode: 400,
      message: `Delivery in ${nameMatchedZone.name} is temporarily paused. Please choose another active Nagpur delivery location.`,
    }
  }

  const isCovered =
    (nameMatchedZone && nameMatchedZone.available !== false && distActive <= 6) ||
    distActive <= 4.2

  if (!isCovered) {
    return {
      ok: false,
      statusCode: 400,
      message: `Selected address is outside our active Nagpur delivery zones (nearest active zone: ${nearestActive.name}, ${distActive.toFixed(1)} km away).`,
    }
  }

  return { ok: true, zone: nameMatchedZone || nearestActive }
}
