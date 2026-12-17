// Pure OpenStreetMap & Nagpur geo helpers (zones are loaded dynamically from MongoDB /api/v1/zones)
export const NAGPUR_CENTER = {
  lat: 21.1458,
  lng: 79.0882,
  label: 'Mauli Mess Central Kitchen, Nagpur',
}

export function getOsmEmbedUrl(lat, lng, delta = 0.014) {
  const left = (lng - delta).toFixed(5)
  const bottom = (lat - delta).toFixed(5)
  const right = (lng + delta).toFixed(5)
  const top = (lat + delta).toFixed(5)
  return `https://www.openstreetmap.org/export/embed.html?bbox=${left}%2C${bottom}%2C${right}%2C${top}&layer=mapnik&marker=${lat}%2C${lng}`
}

export function getOsmPlaceUrl(lat, lng) {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`
}

export async function searchNagpurNominatim(query) {
  const q = `${query.trim()}, Nagpur, Maharashtra, India`
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&addressdetails=1&q=${encodeURIComponent(q)}`
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) throw new Error('Map lookup unavailable')
  const results = await res.json()
  return results.map((item) => ({
    displayName: item.display_name,
    lat: Number(item.lat),
    lng: Number(item.lon),
    addressDetails: item.address || {},
  }))
}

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

export function findNearestNagpurZone(lat, lng, zones = []) {
  const list = Array.isArray(zones) ? zones : []
  if (list.length === 0) {
    return {
      zone: { id: 'nagpur', name: 'Nagpur', hub: 'Nagpur', pincode: '440010', lat: NAGPUR_CENTER.lat, lng: NAGPUR_CENTER.lng },
      distanceKm: haversineKm(lat, lng, NAGPUR_CENTER.lat, NAGPUR_CENTER.lng),
    }
  }
  let best = list[0]
  let bestDist = Infinity
  for (const zone of list) {
    const d = haversineKm(lat, lng, Number(zone.lat), Number(zone.lng))
    if (d < bestDist) {
      bestDist = d
      best = zone
    }
  }
  return { zone: best, distanceKm: bestDist }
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
    ...(Array.isArray(zones) ? zones : []).flatMap((z) => {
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

export function evaluateDeliveryAvailability({
  lat,
  lng,
  displayName = '',
  addressDetails = {},
  zones = [],
}) {
  const list = Array.isArray(zones) ? zones : []
  if (list.length === 0) {
    return {
      status: 'unavailable',
      isAvailable: false,
      zone: null,
      nearestActiveZone: null,
      distanceKm: 0,
      lat,
      lng,
      displayName: displayName || `${Number(lat).toFixed(4)}, ${Number(lng).toFixed(4)}`,
      reason: 'Delivery zones are loading or not configured yet.',
    }
  }

  const activeZones = list.filter((z) => z.available !== false)
  const searchPool = activeZones.length > 0 ? activeZones : list

  const { distanceKm: distAll } = findNearestNagpurZone(lat, lng, list)
  const { zone: nearestActive, distanceKm: distActive } = findNearestNagpurZone(lat, lng, searchPool)

  const haystack = [
    displayName,
    addressDetails.suburb,
    addressDetails.neighbourhood,
    addressDetails.city_district,
    addressDetails.town,
    addressDetails.village,
    addressDetails.city,
    addressDetails.postcode,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()

  const isNagpurCity =
    haystack.includes('nagpur') ||
    haversineKm(lat, lng, NAGPUR_CENTER.lat, NAGPUR_CENTER.lng) <= 22

  const nameMatchedZone =
    isNagpurCity &&
    list.find((z) => haystack.includes(String(z.name || '').toLowerCase()))

  const postcodeMatchedZone =
    isNagpurCity &&
    addressDetails.postcode &&
    list.find(
      (z) =>
        String(z.pincode || '').trim() === String(addressDetails.postcode).trim() &&
        haversineKm(lat, lng, Number(z.lat), Number(z.lng)) <= 5.5
    )

  if (nameMatchedZone && nameMatchedZone.available === false && distAll <= 3.5) {
    return {
      status: 'paused',
      isAvailable: false,
      zone: nameMatchedZone,
      nearestActiveZone: nearestActive,
      distanceKm: distAll,
      lat,
      lng,
      displayName: displayName || `${nameMatchedZone.name}, Nagpur`,
      reason: `Delivery in ${nameMatchedZone.name} (${nameMatchedZone.pincode}) is temporarily paused. Nearest active hub is ${nearestActive.name} (${distActive.toFixed(1)} km away).`,
    }
  }

  if (
    (nameMatchedZone && nameMatchedZone.available !== false && distActive <= 6) ||
    (postcodeMatchedZone && postcodeMatchedZone.available !== false) ||
    distActive <= 4.2
  ) {
    const matched =
      (nameMatchedZone && nameMatchedZone.available !== false && nameMatchedZone) ||
      (postcodeMatchedZone && postcodeMatchedZone.available !== false && postcodeMatchedZone) ||
      nearestActive

    const finalDist = haversineKm(lat, lng, Number(matched.lat), Number(matched.lng))
    return {
      status: 'available',
      isAvailable: true,
      zone: matched,
      nearestActiveZone: matched,
      distanceKm: finalDist,
      lat,
      lng,
      displayName: displayName || `${matched.name}, Nagpur ${matched.pincode}`,
      reason: `Tiffin delivery is available via our ${matched.name} (${matched.hub}) route.`,
    }
  }

  return {
    status: 'unavailable',
    isAvailable: false,
    zone: nearestActive,
    nearestActiveZone: nearestActive,
    distanceKm: distActive,
    lat,
    lng,
    displayName: displayName || `${Number(lat).toFixed(4)}, ${Number(lng).toFixed(4)}`,
    reason: isNagpurCity
      ? `This spot is ${distActive.toFixed(1)} km from our nearest active zone (${nearestActive.name}). Contact us to request route coverage.`
      : `Your detected location is outside our Nagpur delivery radius (${distActive.toFixed(0)} km from ${nearestActive.name}, Nagpur).`,
  }
}

export async function reverseGeocodeNagpur(lat, lng, zones = []) {
  const { zone, distanceKm } = findNearestNagpurZone(lat, lng, zones)
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}&zoom=18&addressdetails=1`
    const res = await fetch(url, {
      headers: { Accept: 'application/json' },
    })
    if (!res.ok) throw new Error('Reverse geocode failed')
    const data = await res.json()
    return {
      address: data.display_name || `${zone.name}, Nagpur ${zone.pincode}`,
      addressDetails: data.address || {},
      zone,
      distanceKm,
    }
  } catch {
    return {
      address: `${zone.name}, Nagpur ${zone.pincode}`,
      addressDetails: {},
      zone,
      distanceKm,
    }
  }
}
