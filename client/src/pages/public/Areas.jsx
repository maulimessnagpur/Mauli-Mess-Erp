import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  LocateFixed,
  MapPin,
  Search,
  Truck,
  XCircle,
} from 'lucide-react'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import useAuth from '../../hooks/useAuth'
import useErp from '../../hooks/useErp'
import {
  evaluateDeliveryAvailability,
  getOsmEmbedUrl,
  getOsmPlaceUrl,
  reverseGeocodeNagpur,
  searchNagpurNominatim,
} from '../../data/nagpurZones'

export default function Areas() {
  const { isLoggedIn } = useAuth()
  const { deliveryZones, settings } = useErp()
  const [selectedHub, setSelectedHub] = useState('All Zones')
  const [zoneFilter, setZoneFilter] = useState('')
  const [activeZone, setActiveZone] = useState(deliveryZones[0])
  const [nominatimQuery, setNominatimQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [locating, setLocating] = useState(false)
  const [osmPin, setOsmPin] = useState(null)
  const [availabilityResult, setAvailabilityResult] = useState(null)
  const [searchError, setSearchError] = useState('')

  useEffect(() => {
    if (!deliveryZones.length) return
    if (!activeZone || !deliveryZones.some((z) => z.id === activeZone.id)) {
      setActiveZone(deliveryZones[0])
    }
  }, [deliveryZones, activeZone])

  const hubs = useMemo(
    () => ['All Zones', ...new Set(deliveryZones.map((z) => z.hub))],
    [deliveryZones]
  )

  const activeCount = useMemo(
    () => deliveryZones.filter((z) => z.available !== false).length,
    [deliveryZones]
  )

  const visibleZones = useMemo(() => {
    return deliveryZones.filter((z) => {
      if (selectedHub !== 'All Zones' && z.hub !== selectedHub) return false
      if (zoneFilter.trim()) {
        const q = zoneFilter.toLowerCase()
        return (
          z.name.toLowerCase().includes(q) ||
          z.pincode.includes(q) ||
          z.hub.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [deliveryZones, selectedHub, zoneFilter])

  const currentZone = activeZone || deliveryZones[0]
  const mapLat = osmPin ? osmPin.lat : currentZone?.lat ?? 21.1458
  const mapLng = osmPin ? osmPin.lng : currentZone?.lng ?? 79.0882
  const mapLabel = osmPin
    ? osmPin.label
    : `${currentZone?.name || 'Dharampeth'}, Nagpur (${currentZone?.pincode || '440010'})`

  const applyLocationCheck = ({ lat, lng, displayName, addressDetails }) => {
    const check = evaluateDeliveryAvailability({
      lat,
      lng,
      displayName,
      addressDetails,
      zones: deliveryZones,
    })
    setAvailabilityResult(check)
    setOsmPin({
      lat,
      lng,
      label: check.displayName,
    })
    if (check.zone) {
      setActiveZone(check.zone)
    }
  }

  const handleUseCurrentLocation = () => {
    setSearchError('')
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setSearchError('GPS location is not supported by your browser. Search your street or landmark instead.')
      return
    }

    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const gpsLat = Number(pos.coords.latitude.toFixed(6))
        const gpsLng = Number(pos.coords.longitude.toFixed(6))
        const geo = await reverseGeocodeNagpur(gpsLat, gpsLng, deliveryZones)
        applyLocationCheck({
          lat: gpsLat,
          lng: gpsLng,
          displayName: geo.address,
          addressDetails: geo.addressDetails,
        })
        setLocating(false)
      },
      (err) => {
        setLocating(false)
        if (err.code === 1) {
          setSearchError('Location permission denied. Allow location access in your browser or search your address below.')
        } else if (err.code === 3) {
          setSearchError('GPS request timed out. Try again or type your Nagpur area/landmark.')
        } else {
          setSearchError('Could not detect your current GPS position. Try searching your landmark below.')
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    )
  }

  const handleSearchStreet = async (e) => {
    e.preventDefault()
    if (!nominatimQuery.trim()) return
    setSearching(true)
    setSearchError('')
    try {
      const results = await searchNagpurNominatim(nominatimQuery, { restrictToNagpur: false })
      if (results.length === 0) {
        setSearchError('No matching address found on OpenStreetMap. Try a nearby landmark or pincode.')
      } else {
        const top = results[0]
        applyLocationCheck({
          lat: top.lat,
          lng: top.lng,
          displayName: top.displayName,
          addressDetails: top.addressDetails,
        })
      }
    } catch {
      setSearchError('OpenStreetMap lookup is temporarily unavailable. Select a zone from the directory.')
    } finally {
      setSearching(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-6 md:flex-row md:items-end">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-brand-700">
            OpenStreetMap Live Availability Check
          </span>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-stone-900">
            Check Delivery Availability in Your Area
          </h1>
          <p className="mt-1.5 text-sm text-stone-600">
            Use your current GPS location or search any street/landmark via OpenStreetMap to verify tiffin delivery from our {settings.kitchenHubLabel || 'Dharampeth, Nagpur'} kitchen.
          </p>
        </div>

        <Badge status="active">{activeCount} Active Delivery Zones</Badge>
      </div>

      {/* Live GPS + OpenStreetMap Availability Checker Bar */}
      <div className="mt-6 rounded-2xl border border-stone-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <Button
            type="button"
            variant="spice"
            onClick={handleUseCurrentLocation}
            loading={locating}
            className="shrink-0"
          >
            <LocateFixed className="h-4 w-4" />
            {locating ? 'Detecting GPS Location...' : 'Check Using My Current Location'}
          </Button>

          <span className="text-center text-xs font-medium uppercase tracking-wider text-stone-400">
            or
          </span>

          <select
            aria-label="Select Nagpur Delivery Area"
            value={currentZone?.name || ''}
            onChange={(e) => {
              const picked = deliveryZones.find((z) => z.name === e.target.value)
              if (!picked) return
              setSearchError('')
              setNominatimQuery(picked.name)
              applyLocationCheck({
                lat: picked.lat,
                lng: picked.lng,
                displayName: `${picked.name}, Nagpur ${picked.pincode}`,
                addressDetails: { suburb: picked.name, postcode: picked.pincode, city: 'Nagpur' },
              })
            }}
            className="rounded-md border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-800 focus:border-brand-500 focus:outline-none"
          >
            <option value="" disabled>Select Nagpur Area...</option>
            {deliveryZones.map((z) => (
              <option key={z.id} value={z.name}>
                {z.name} ({z.pincode}) {z.available === false ? '— Paused' : ''}
              </option>
            ))}
          </select>

          <span className="text-center text-xs font-medium uppercase tracking-wider text-stone-400">
            or
          </span>

          <form onSubmit={handleSearchStreet} className="flex flex-1 gap-2">
            <Input
              placeholder="Enter street, college, office, or pincode (e.g. VNIT, MIHAN, Sitabuldi, 440010)"
              value={nominatimQuery}
              onChange={(e) => setNominatimQuery(e.target.value)}
              className="flex-1"
            />
            <Button type="submit" variant="secondary" loading={searching}>
              <Search className="h-4 w-4" />
              Check Address
            </Button>
          </form>
        </div>

        {searchError && (
          <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
            {searchError}
          </p>
        )}

        {availabilityResult && (
          <div
            className={`mt-4 rounded-xl border p-4 ${
              availabilityResult.status === 'available'
                ? 'border-emerald-200 bg-emerald-50/70'
                : availabilityResult.status === 'paused'
                  ? 'border-amber-200 bg-amber-50/70'
                  : 'border-rose-200 bg-rose-50/70'
            }`}
          >
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  {availabilityResult.status === 'available' ? (
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-900">
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                      Yes! Tiffin Delivery is Available in Your Area
                    </span>
                  ) : availabilityResult.status === 'paused' ? (
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-900">
                      <AlertCircle className="h-5 w-5 text-amber-600" />
                      Area Temporarily Paused ({availabilityResult.zone?.name})
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-rose-900">
                      <XCircle className="h-5 w-5 text-rose-600" />
                      Not Yet Available at This Location
                    </span>
                  )}
                </div>

                <p className="text-xs text-stone-700">
                  <strong>Detected Spot (OpenStreetMap):</strong> {availabilityResult.displayName}
                </p>
                <p className="text-xs text-stone-600">{availabilityResult.reason}</p>

                {availabilityResult.status === 'available' && availabilityResult.zone && (
                  <p className="pt-1 text-xs font-medium text-emerald-800">
                    Matched Zone: <strong>{availabilityResult.zone.name}</strong> ({availabilityResult.zone.pincode}) ·
                    Lunch ETA <strong>{availabilityResult.zone.etaLunch}</strong> · Dinner ETA{' '}
                    <strong>{availabilityResult.zone.etaDinner}</strong> · Rider:{' '}
                    <strong>{availabilityResult.zone.rider}</strong>
                  </p>
                )}
              </div>

              <div className="shrink-0">
                {availabilityResult.status === 'available' ? (
                  <Link to={isLoggedIn ? '/account/profile' : '/plans'}>
                    <Button size="sm" variant="primary">
                      {isLoggedIn ? 'Save This Delivery Address' : 'Choose Tiffin Plan'}
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                ) : (
                  <Link to="/contact">
                    <Button size="sm" variant="secondary">
                      Request Area Coverage
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        {/* Zone Directory */}
        <div className="space-y-4 lg:col-span-6">
          <div className="flex flex-col gap-3 sm:flex-row">
            <Input
              placeholder="Filter Nagpur area or pincode..."
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              className="flex-1"
            />
            <select
              value={selectedHub}
              onChange={(e) => setSelectedHub(e.target.value)}
              className="rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-800 focus:border-brand-500 focus:outline-none"
            >
              {hubs.map((hub) => (
                <option key={hub} value={hub}>
                  {hub}
                </option>
              ))}
            </select>
          </div>

          <div className="grid max-h-[520px] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
            {visibleZones.map((zone) => {
              const selected = !osmPin && currentZone?.id === zone.id
              const isAvailable = zone.available !== false
              return (
                <button
                  key={zone.id}
                  type="button"
                  onClick={() => {
                    setOsmPin(null)
                    setAvailabilityResult(null)
                    setActiveZone(zone)
                  }}
                  className={`rounded-xl border p-3.5 text-left transition-colors ${
                    selected
                      ? 'border-brand-600 bg-brand-50/70'
                      : 'border-stone-200 bg-white hover:border-stone-300'
                  } ${!isAvailable ? 'opacity-65' : ''}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-stone-900">{zone.name}</span>
                    <span className="font-mono text-[11px] text-stone-500">{zone.pincode}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2">
                    <p className="text-xs text-stone-500">{zone.hub}</p>
                    {!isAvailable && (
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                        Paused
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-[11px] font-medium text-brand-700">
                    Lunch {zone.etaLunch} · Dinner {zone.etaDinner}
                  </p>
                </button>
              )
            })}
          </div>
        </div>

        {/* Live OpenStreetMap Preview */}
        <div className="space-y-4 lg:col-span-6">
          <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white">
            <div className="flex items-center justify-between border-b border-stone-200 px-4 py-3">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-brand-700" />
                <span className="line-clamp-1 text-sm font-semibold text-stone-900">
                  {mapLabel}
                </span>
              </div>
              <a
                href={getOsmPlaceUrl(mapLat, mapLng)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-brand-700 hover:underline"
              >
                Full Map
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <iframe
              title="Nagpur Delivery Map"
              src={getOsmEmbedUrl(mapLat, mapLng, 0.014)}
              className="h-[360px] w-full border-0"
              loading="lazy"
            />

            <div className="grid grid-cols-2 gap-4 border-t border-stone-200 bg-stone-50 px-4 py-3 text-xs">
              <div className="flex items-center gap-2 text-stone-700">
                <Truck className="h-4 w-4 text-brand-700" />
                <span>
                  {availabilityResult?.isAvailable === false ? 'Nearest Zone:' : 'Assigned Rider:'}{' '}
                  <strong>
                    {availabilityResult?.isAvailable === false
                      ? availabilityResult.nearestActiveZone?.name
                      : currentZone?.rider || 'Assigned Rider'}
                  </strong>
                </span>
              </div>
              <div className="text-right font-mono text-stone-500">
                {mapLat.toFixed(4)}, {mapLng.toFixed(4)}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
