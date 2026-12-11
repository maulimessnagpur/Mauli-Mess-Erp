// 22 active Nagpur delivery zones (Mauli Mess Kitchen Hub: Dharampeth, Nagpur)
export const NAGPUR_CENTER = {
  lat: 21.1458,
  lng: 79.0882,
  label: 'Mauli Mess Central Kitchen, Dharampeth, Nagpur',
}

export const NAGPUR_ZONES = [
  { id: 'dharampeth', name: 'Dharampeth', hub: 'West Nagpur', pincode: '440010', lat: 21.1422, lng: 79.0626, etaLunch: '12:30 PM', etaDinner: '8:00 PM', rider: 'Ramesh Kawale' },
  { id: 'sitabuldi', name: 'Sitabuldi', hub: 'Central Nagpur', pincode: '440012', lat: 21.1445, lng: 79.0819, etaLunch: '12:40 PM', etaDinner: '8:10 PM', rider: 'Ramesh Kawale' },
  { id: 'civil-lines', name: 'Civil Lines', hub: 'Central Nagpur', pincode: '440001', lat: 21.1538, lng: 79.0717, etaLunch: '12:45 PM', etaDinner: '8:15 PM', rider: 'Ramesh Kawale' },
  { id: 'ramdaspeth', name: 'Ramdaspeth', hub: 'Central Nagpur', pincode: '440010', lat: 21.1355, lng: 79.0715, etaLunch: '12:35 PM', etaDinner: '8:05 PM', rider: 'Ramesh Kawale' },
  { id: 'dhantoli', name: 'Dhantoli', hub: 'Central Nagpur', pincode: '440012', lat: 21.1341, lng: 79.0825, etaLunch: '12:45 PM', etaDinner: '8:15 PM', rider: 'Ramesh Kawale' },
  { id: 'sadar', name: 'Sadar', hub: 'North-Central Nagpur', pincode: '440001', lat: 21.1588, lng: 79.0804, etaLunch: '12:55 PM', etaDinner: '8:25 PM', rider: 'Prashant Meshram' },
  { id: 'shankar-nagar', name: 'Shankar Nagar', hub: 'West Nagpur', pincode: '440010', lat: 21.1369, lng: 79.0574, etaLunch: '12:35 PM', etaDinner: '8:05 PM', rider: 'Ramesh Kawale' },
  { id: 'bajaj-nagar', name: 'Bajaj Nagar', hub: 'West Nagpur', pincode: '440010', lat: 21.1292, lng: 79.0558, etaLunch: '12:45 PM', etaDinner: '8:15 PM', rider: 'Suresh Thakare' },
  { id: 'laxmi-nagar', name: 'Laxmi Nagar', hub: 'West Nagpur', pincode: '440022', lat: 21.1235, lng: 79.0628, etaLunch: '12:50 PM', etaDinner: '8:20 PM', rider: 'Suresh Thakare' },
  { id: 'pratap-nagar', name: 'Pratap Nagar', hub: 'South-West Nagpur', pincode: '440022', lat: 21.1157, lng: 79.0537, etaLunch: '1:00 PM', etaDinner: '8:30 PM', rider: 'Suresh Thakare' },
  { id: 'trimurti-nagar', name: 'Trimurti Nagar', hub: 'South-West Nagpur', pincode: '440022', lat: 21.1112, lng: 79.0428, etaLunch: '1:10 PM', etaDinner: '8:40 PM', rider: 'Vikram Gadkari' },
  { id: 'manish-nagar', name: 'Manish Nagar', hub: 'South Nagpur', pincode: '440015', lat: 21.0894, lng: 79.0706, etaLunch: '1:15 PM', etaDinner: '8:45 PM', rider: 'Suresh Thakare' },
  { id: 'wardhaman-nagar', name: 'Wardhaman Nagar', hub: 'East Nagpur', pincode: '440008', lat: 21.1476, lng: 79.1235, etaLunch: '1:05 PM', etaDinner: '8:35 PM', rider: 'Prashant Meshram' },
  { id: 'jaripatka', name: 'Jaripatka', hub: 'North Nagpur', pincode: '440014', lat: 21.1835, lng: 79.0938, etaLunch: '1:15 PM', etaDinner: '8:45 PM', rider: 'Prashant Meshram' },
  { id: 'hingna-road', name: 'Hingna Road', hub: 'West Industrial', pincode: '440016', lat: 21.1145, lng: 79.0185, etaLunch: '1:20 PM', etaDinner: '8:50 PM', rider: 'Vikram Gadkari' },
  { id: 'ambazari', name: 'Ambazari', hub: 'West Nagpur', pincode: '440033', lat: 21.1296, lng: 79.0445, etaLunch: '12:55 PM', etaDinner: '8:25 PM', rider: 'Vikram Gadkari' },
  { id: 'seminary-hills', name: 'Seminary Hills', hub: 'North-West Nagpur', pincode: '440006', lat: 21.1636, lng: 79.0558, etaLunch: '12:55 PM', etaDinner: '8:25 PM', rider: 'Prashant Meshram' },
  { id: 'koradi-road', name: 'Koradi Road', hub: 'North Nagpur', pincode: '440030', lat: 21.1965, lng: 79.0815, etaLunch: '1:20 PM', etaDinner: '8:50 PM', rider: 'Prashant Meshram' },
  { id: 'nandanvan', name: 'Nandanvan', hub: 'East Nagpur', pincode: '440009', lat: 21.1322, lng: 79.1188, etaLunch: '1:10 PM', etaDinner: '8:40 PM', rider: 'Prashant Meshram' },
  { id: 'besa', name: 'Besa', hub: 'South Nagpur', pincode: '440037', lat: 21.0846, lng: 79.0942, etaLunch: '1:20 PM', etaDinner: '8:50 PM', rider: 'Suresh Thakare' },
  { id: 'beltarodi', name: 'Beltarodi', hub: 'South Nagpur', pincode: '440037', lat: 21.0764, lng: 79.0768, etaLunch: '1:25 PM', etaDinner: '8:55 PM', rider: 'Suresh Thakare' },
  { id: 'hudkeshwar', name: 'Hudkeshwar', hub: 'South-East Nagpur', pincode: '440034', lat: 21.0972, lng: 79.1246, etaLunch: '1:20 PM', etaDinner: '8:50 PM', rider: 'Suresh Thakare' },
]

export const NAGPUR_HUBS = [
  'All Zones',
  'West Nagpur',
  'Central Nagpur',
  'South Nagpur',
  'South-West Nagpur',
  'East Nagpur',
  'North Nagpur',
  'North-Central Nagpur',
  'North-West Nagpur',
  'West Industrial',
  'South-East Nagpur',
]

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
  }))
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const R = 6371
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

export function findNearestNagpurZone(lat, lng) {
  let best = NAGPUR_ZONES[0]
  let bestDist = Infinity
  for (const zone of NAGPUR_ZONES) {
    const d = haversineKm(lat, lng, zone.lat, zone.lng)
    if (d < bestDist) {
      bestDist = d
      best = zone
    }
  }
  return { zone: best, distanceKm: bestDist }
}

export async function reverseGeocodeNagpur(lat, lng) {
  const { zone, distanceKm } = findNearestNagpurZone(lat, lng)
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
      zone,
      distanceKm,
    }
  } catch {
    return {
      address: `${zone.name}, Nagpur ${zone.pincode}`,
      zone,
      distanceKm,
    }
  }
}
