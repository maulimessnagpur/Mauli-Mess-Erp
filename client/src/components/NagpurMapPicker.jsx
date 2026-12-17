import { useState } from 'react'
import { ExternalLink, LocateFixed, MapPin, Search } from 'lucide-react'
import {
  NAGPUR_CENTER,
  findNearestNagpurZone,
  getOsmEmbedUrl,
  getOsmPlaceUrl,
  reverseGeocodeNagpur,
  searchNagpurNominatim,
} from '../data/nagpurZones'
import Button from './ui/Button'
import Input from './ui/Input'
import Select from './ui/Select'
import useErp from '../hooks/useErp'

export default function NagpurMapPicker({
  area,
  address,
  lat,
  lng,
  onSelectLocation,
  compact = false,
}) {
  const { activeDeliveryZones } = useErp()
  const zonesList = activeDeliveryZones || []
  const activeZone = zonesList.find((z) => z.name === area) || zonesList[0] || {
    name: area || 'Nagpur',
    hub: 'Nagpur',
    pincode: '440010',
    lat: NAGPUR_CENTER.lat,
    lng: NAGPUR_CENTER.lng,
    etaLunch: '12:45 PM',
    etaDinner: '8:15 PM',
  }
  const currentLat = lat ?? activeZone.lat
  const currentLng = lng ?? activeZone.lng

  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [locating, setLocating] = useState(false)
  const [results, setResults] = useState([])
  const [locationNote, setLocationNote] = useState('')
  const [searchError, setSearchError] = useState('')

  const handleZoneChange = (zoneName) => {
    const zone = zonesList.find((z) => z.name === zoneName)
    if (!zone) return
    setLocationNote('')
    onSelectLocation({
      area: zone.name,
      lat: zone.lat,
      lng: zone.lng,
      address: address || `${zone.name}, Nagpur ${zone.pincode}`,
    })
  }

  const handleUseCurrentLocation = () => {
    setSearchError('')
    setLocationNote('')

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setSearchError('GPS location is not supported by your browser. Search or pick a zone above.')
      return
    }

    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const gpsLat = Number(pos.coords.latitude.toFixed(6))
        const gpsLng = Number(pos.coords.longitude.toFixed(6))
        const { address: resolvedAddress, zone, distanceKm } = await reverseGeocodeNagpur(
          gpsLat,
          gpsLng
        )

        onSelectLocation({
          area: zone.name,
          lat: gpsLat,
          lng: gpsLng,
          address: resolvedAddress,
        })

        if (distanceKm > 25) {
          setLocationNote(
            `Pinned current GPS (${gpsLat.toFixed(4)}, ${gpsLng.toFixed(
              4
            )}). Nearest Nagpur delivery zone auto-selected: ${zone.name}.`
          )
        } else {
          setLocationNote(
            `Current GPS location fetched · Matched zone: ${zone.name} (${distanceKm.toFixed(1)} km away).`
          )
        }
        setLocating(false)
      },
      (err) => {
        setLocating(false)
        if (err.code === 1) {
          setSearchError('Location permission denied. Please allow location access in your browser.')
        } else if (err.code === 3) {
          setSearchError('Location request timed out. Try again or search your Nagpur landmark.')
        } else {
          setSearchError('Unable to detect your current GPS position right now.')
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    )
  }

  const handleOsmSearch = async () => {
    if (!query.trim()) return
    setSearching(true)
    setSearchError('')
    setLocationNote('')
    try {
      const items = await searchNagpurNominatim(query)
      setResults(items)
      if (items.length === 0) {
        setSearchError('No matching spot found in Nagpur. Try a landmark or street name.')
      }
    } catch {
      setSearchError('Could not reach OpenStreetMap Nominatim right now. Select a zone above.')
    } finally {
      setSearching(false)
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="h-4 w-4 text-brand-700" />
          <span className="text-sm font-semibold text-stone-900">
            Nagpur Delivery Pin (OpenStreetMap)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="secondary"
            onClick={handleUseCurrentLocation}
            loading={locating}
          >
            <LocateFixed className="h-3.5 w-3.5 text-brand-700" />
            {locating ? 'Fetching GPS...' : 'Use Current Location'}
          </Button>
          <a
            href={getOsmPlaceUrl(currentLat, currentLng)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
          >
            Open in OSM
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      <Select
        label="Nagpur Delivery Zone"
        value={activeZone.name}
        onChange={(e) => handleZoneChange(e.target.value)}
        options={zonesList.map((z) => ({
          value: z.name,
          label: `${z.name} (${z.hub} · ${z.pincode})`,
        }))}
      />

      <div className="flex gap-2">
        <Input
          placeholder="Search street or landmark in Nagpur (e.g. VNIT, Lokmat Square)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              handleOsmSearch()
            }
          }}
          className="flex-1"
        />
        <Button type="button" variant="secondary" onClick={handleOsmSearch} loading={searching}>
          <Search className="h-4 w-4" />
          Find
        </Button>
      </div>

      {locationNote && (
        <p className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-800">
          {locationNote}
        </p>
      )}

      {searchError && <p className="text-xs text-amber-700">{searchError}</p>}

      {results.length > 0 && (
        <ul className="max-h-36 divide-y divide-stone-100 overflow-y-auto rounded-lg border border-stone-200 bg-stone-50 text-xs">
          {results.map((r, idx) => (
            <li key={idx}>
              <button
                type="button"
                onClick={() => {
                  const { zone } = findNearestNagpurZone(r.lat, r.lng)
                  onSelectLocation({
                    area: zone.name,
                    lat: r.lat,
                    lng: r.lng,
                    address: r.displayName,
                  })
                  setResults([])
                }}
                className="w-full px-3 py-2 text-left text-stone-700 hover:bg-brand-50 hover:text-brand-800"
              >
                {r.displayName}
              </button>
            </li>
          ))}
        </ul>
      )}

      <div className="overflow-hidden rounded-lg border border-stone-200">
        <iframe
          title="Nagpur Delivery Location Map"
          src={getOsmEmbedUrl(currentLat, currentLng, compact ? 0.01 : 0.015)}
          className={`w-full border-0 ${compact ? 'h-44' : 'h-60'}`}
          loading="lazy"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-500">
        <span className="font-mono">
          {Number(currentLat).toFixed(4)}, {Number(currentLng).toFixed(4)}
        </span>
        <span>
          Lunch ETA {activeZone.etaLunch} · Dinner ETA {activeZone.etaDinner}
        </span>
      </div>
    </div>
  )
}
