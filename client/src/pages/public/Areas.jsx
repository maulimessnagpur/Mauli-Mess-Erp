import { useEffect, useMemo, useState } from 'react'
import { ExternalLink, MapPin, Search, Truck } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import useErp from '../../hooks/useErp'
import {
  getOsmEmbedUrl,
  getOsmPlaceUrl,
  searchNagpurNominatim,
} from '../../data/nagpurZones'

export default function Areas() {
  const { deliveryZones, settings } = useErp()
  const [selectedHub, setSelectedHub] = useState('All Zones')
  const [zoneFilter, setZoneFilter] = useState('')
  const [activeZone, setActiveZone] = useState(deliveryZones[0])
  const [nominatimQuery, setNominatimQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [osmPin, setOsmPin] = useState(null)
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

  const handleSearchStreet = async (e) => {
    e.preventDefault()
    if (!nominatimQuery.trim()) return
    setSearching(true)
    setSearchError('')
    try {
      const results = await searchNagpurNominatim(nominatimQuery)
      if (results.length === 0) {
        setSearchError('No matching Nagpur address found via OpenStreetMap.')
      } else {
        setOsmPin({
          lat: results[0].lat,
          lng: results[0].lng,
          label: results[0].displayName,
        })
      }
    } catch {
      setSearchError('OpenStreetMap Nominatim lookup is unavailable right now.')
    } finally {
      setSearching(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-6 md:flex-row md:items-end">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-brand-700">
            OpenStreetMap Coverage
          </span>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-stone-900">
            {activeCount} Nagpur Delivery Zones
          </h1>
          <p className="mt-1.5 text-sm text-stone-600">
            Dispatched from our {settings.kitchenHubLabel || 'Dharampeth, Nagpur'} central kitchen across West, Central, South, East, and North Nagpur.
          </p>
        </div>

        <Badge status="active">{activeCount} Active Delivery Zones</Badge>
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
          <form onSubmit={handleSearchStreet} className="flex gap-2">
            <Input
              placeholder="Check any Nagpur street/landmark (e.g. MIHAN, VNIT, Sitabuldi)"
              value={nominatimQuery}
              onChange={(e) => setNominatimQuery(e.target.value)}
              className="flex-1"
            />
            <Button type="submit" variant="secondary" loading={searching}>
              <Search className="h-4 w-4" />
              Locate
            </Button>
          </form>

          {searchError && <p className="text-xs text-amber-700">{searchError}</p>}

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
              className="h-80 w-full border-0"
              loading="lazy"
            />

            <div className="grid grid-cols-2 gap-4 border-t border-stone-200 bg-stone-50 px-4 py-3 text-xs">
              <div className="flex items-center gap-2 text-stone-700">
                <Truck className="h-4 w-4 text-brand-700" />
                <span>Assigned Rider: <strong>{currentZone?.rider || 'Assigned Rider'}</strong></span>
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
