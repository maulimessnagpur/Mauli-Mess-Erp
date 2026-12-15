import { getSetting } from '../models/Setting.js'

export const NAGPUR_CENTER = { lat: 21.1458, lng: 79.0882 }

export const DEFAULT_NAGPUR_ZONES = [
  { id: 'dharampeth', name: 'Dharampeth', hub: 'West Nagpur', pincode: '440010', lat: 21.1422, lng: 79.0626, available: true },
  { id: 'sitabuldi', name: 'Sitabuldi', hub: 'Central Nagpur', pincode: '440012', lat: 21.1445, lng: 79.0819, available: true },
  { id: 'civil-lines', name: 'Civil Lines', hub: 'Central Nagpur', pincode: '440001', lat: 21.1538, lng: 79.0717, available: true },
  { id: 'ramdaspeth', name: 'Ramdaspeth', hub: 'Central Nagpur', pincode: '440010', lat: 21.1355, lng: 79.0715, available: true },
  { id: 'dhantoli', name: 'Dhantoli', hub: 'Central Nagpur', pincode: '440012', lat: 21.1341, lng: 79.0825, available: true },
  { id: 'sadar', name: 'Sadar', hub: 'North-Central Nagpur', pincode: '440001', lat: 21.1588, lng: 79.0804, available: true },
  { id: 'shankar-nagar', name: 'Shankar Nagar', hub: 'West Nagpur', pincode: '440010', lat: 21.1369, lng: 79.0574, available: true },
  { id: 'bajaj-nagar', name: 'Bajaj Nagar', hub: 'West Nagpur', pincode: '440010', lat: 21.1292, lng: 79.0558, available: true },
  { id: 'laxmi-nagar', name: 'Laxmi Nagar', hub: 'West Nagpur', pincode: '440022', lat: 21.1235, lng: 79.0628, available: true },
  { id: 'pratap-nagar', name: 'Pratap Nagar', hub: 'South-West Nagpur', pincode: '440022', lat: 21.1157, lng: 79.0537, available: true },
  { id: 'trimurti-nagar', name: 'Trimurti Nagar', hub: 'South-West Nagpur', pincode: '440022', lat: 21.1112, lng: 79.0428, available: true },
  { id: 'manish-nagar', name: 'Manish Nagar', hub: 'South Nagpur', pincode: '440015', lat: 21.0894, lng: 79.0706, available: true },
  { id: 'wardhaman-nagar', name: 'Wardhaman Nagar', hub: 'East Nagpur', pincode: '440008', lat: 21.1476, lng: 79.1235, available: true },
  { id: 'jaripatka', name: 'Jaripatka', hub: 'North Nagpur', pincode: '440014', lat: 21.1835, lng: 79.0938, available: true },
  { id: 'hingna-road', name: 'Hingna Road', hub: 'West Industrial', pincode: '440016', lat: 21.1145, lng: 79.0185, available: true },
  { id: 'ambazari', name: 'Ambazari', hub: 'West Nagpur', pincode: '440033', lat: 21.1296, lng: 79.0445, available: true },
  { id: 'seminary-hills', name: 'Seminary Hills', hub: 'North-West Nagpur', pincode: '440006', lat: 21.1636, lng: 79.0558, available: true },
  { id: 'koradi-road', name: 'Koradi Road', hub: 'North Nagpur', pincode: '440030', lat: 21.1965, lng: 79.0815, available: true },
  { id: 'nandanvan', name: 'Nandanvan', hub: 'East Nagpur', pincode: '440009', lat: 21.1322, lng: 79.1188, available: true },
  { id: 'besa', name: 'Besa', hub: 'South Nagpur', pincode: '440037', lat: 21.0846, lng: 79.0942, available: true },
  { id: 'beltarodi', name: 'Beltarodi', hub: 'South Nagpur', pincode: '440037', lat: 21.0764, lng: 79.0768, available: true },
  { id: 'hudkeshwar', name: 'Hudkeshwar', hub: 'South-East Nagpur', pincode: '440034', lat: 21.0972, lng: 79.1246, available: true },
]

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

export function hasValidDeliveryAddress(address, area = '') {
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
    ...DEFAULT_NAGPUR_ZONES.flatMap((z) => {
      const zn = z.name.toLowerCase()
      return [
        zn,
        `${zn}, nagpur`,
        `${zn} nagpur`,
        `${zn}, nagpur ${z.pincode}`,
        `${zn}, nagpur, ${z.pincode}`,
      ]
    }),
  ])

  return !barePlaceholders.has(normalized)
}

export async function getConfiguredDeliveryZones() {
  const rawZones = await getSetting('deliveryZones', null)
  let zones = DEFAULT_NAGPUR_ZONES

  if (Array.isArray(rawZones) && rawZones.length > 0) {
    zones = rawZones
  } else if (typeof rawZones === 'string') {
    try {
      const parsed = JSON.parse(rawZones)
      if (Array.isArray(parsed) && parsed.length > 0) zones = parsed
    } catch {
      // fall back to default zones
    }
  }

  return zones
}

export async function validateCustomerDeliveryEligibility(customer) {
  if (!customer || !hasValidDeliveryAddress(customer.address, customer.area)) {
    return {
      ok: false,
      statusCode: 400,
      message: 'Please provide your complete Nagpur delivery address before completing payment.',
    }
  }

  const zones = await getConfiguredDeliveryZones()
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
      message: `Your selected location is outside our active Nagpur Mess Availability Area (nearest active hub: ${nearestActive.name}, ${distActive.toFixed(1)} km away).`,
    }
  }

  return { ok: true, zone: nameMatchedZone || nearestActive }
}
