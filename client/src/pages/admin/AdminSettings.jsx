import { useEffect, useState } from 'react'
import { CheckCircle2, ExternalLink, LocateFixed, Map, MapPin, Plus, Search, Trash2 } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import ClockTimePicker, { TimeRangeClockPicker } from '../../components/ui/ClockTimePicker'
import Select from '../../components/ui/Select'
import useAuth from '../../hooks/useAuth'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'
import {
  NAGPUR_CENTER,
  NAGPUR_ZONES,
  getOsmEmbedUrl,
  getOsmPlaceUrl,
  reverseGeocodeNagpur,
  searchNagpurNominatim,
} from '../../data/nagpurZones'

export default function AdminSettings() {
  const { user } = useAuth()
  const { settings, deliveryZones, staff, updateSettings, addStaffMember, toggleStaffStatus } = useErp()
  const { success, error } = useToast()

  const isOwner = user?.role === 'super_admin'

  const [form, setForm] = useState(settings)
  const [zoneForm, setZoneForm] = useState({
    name: '',
    pincode: '440010',
    etaLunch: '12:45 PM',
    etaDinner: '8:15 PM',
    rider: 'Ramesh Kawale',
    lat: NAGPUR_CENTER.lat,
    lng: NAGPUR_CENTER.lng,
    mapPinned: false,
    pinnedLabel: '',
  })

  // Interactive OpenStreetMap Location Picker Modal state ('zone' | 'kitchen')
  const [mapModalOpen, setMapModalOpen] = useState(false)
  const [mapPickerTarget, setMapPickerTarget] = useState('zone')
  const [mapSearchQuery, setMapSearchQuery] = useState('')
  const [mapSearching, setMapSearching] = useState(false)
  const [mapLocating, setMapLocating] = useState(false)
  const [mapResults, setMapResults] = useState([])
  const [mapError, setMapError] = useState('')
  const [draftPin, setDraftPin] = useState({
    lat: NAGPUR_CENTER.lat,
    lng: NAGPUR_CENTER.lng,
    label: 'Dharampeth, Nagpur',
    suggestedName: '',
    suggestedPincode: '',
  })

  const [staffForm, setStaffForm] = useState({
    name: '',
    mobile: '',
    role: 'delivery',
    area: deliveryZones[0]?.name || 'Dharampeth',
  })

  useEffect(() => {
    setForm(settings)
  }, [settings])

  const openMapPicker = (target = 'zone') => {
    setMapPickerTarget(target)
    setMapError('')
    setMapResults([])
    if (target === 'kitchen') {
      setMapSearchQuery(form.kitchenHubLabel || form.kitchenAddress || '')
      setDraftPin({
        lat: Number(form.kitchenLat) || NAGPUR_CENTER.lat,
        lng: Number(form.kitchenLng) || NAGPUR_CENTER.lng,
        label: form.kitchenAddress || form.kitchenHubLabel || 'Dharampeth, Nagpur',
        suggestedName: form.kitchenHubLabel || '',
        suggestedPincode: '',
      })
    } else {
      setMapSearchQuery(zoneForm.name || '')
      setDraftPin({
        lat: Number(zoneForm.lat) || NAGPUR_CENTER.lat,
        lng: Number(zoneForm.lng) || NAGPUR_CENTER.lng,
        label: zoneForm.pinnedLabel || zoneForm.name || 'Dharampeth, Nagpur',
        suggestedName: zoneForm.name || '',
        suggestedPincode: zoneForm.pincode || '',
      })
    }
    setMapModalOpen(true)
  }

  const handleMapSearch = async (e) => {
    if (e) e.preventDefault()
    if (!mapSearchQuery.trim()) return
    setMapSearching(true)
    setMapError('')
    try {
      const matches = await searchNagpurNominatim(mapSearchQuery, { restrictToNagpur: false })
      setMapResults(matches)
      if (matches.length === 0) {
        setMapError('No matching location found on OpenStreetMap. Try a nearby landmark or pincode.')
      } else {
        const first = matches[0]
        const addr = first.addressDetails || {}
        const locality =
          addr.suburb ||
          addr.neighbourhood ||
          addr.city_district ||
          addr.town ||
          first.displayName.split(',')[0] ||
          ''
        setDraftPin({
          lat: first.lat,
          lng: first.lng,
          label: first.displayName,
          suggestedName: locality.trim(),
          suggestedPincode: (addr.postcode || '').trim(),
        })
      }
    } catch {
      setMapError('OpenStreetMap search is temporarily unavailable.')
    } finally {
      setMapSearching(false)
    }
  }

  const handleMapCurrentGps = () => {
    setMapError('')
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setMapError('GPS location is not supported in your browser.')
      return
    }
    setMapLocating(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const gpsLat = Number(pos.coords.latitude.toFixed(6))
        const gpsLng = Number(pos.coords.longitude.toFixed(6))
        const geo = await reverseGeocodeNagpur(gpsLat, gpsLng, deliveryZones)
        const addr = geo.addressDetails || {}
        const locality =
          addr.suburb ||
          addr.neighbourhood ||
          addr.city_district ||
          geo.address.split(',')[0] ||
          ''
        setDraftPin({
          lat: gpsLat,
          lng: gpsLng,
          label: geo.address,
          suggestedName: locality.trim(),
          suggestedPincode: (addr.postcode || '').trim(),
        })
        setMapResults([])
        setMapLocating(false)
      },
      (err) => {
        setMapLocating(false)
        setMapError(
          err.code === 1
            ? 'Location permission denied. Please allow browser location access.'
            : 'Could not detect current GPS location.'
        )
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    )
  }

  const handleConfirmMapPin = () => {
    if (mapPickerTarget === 'kitchen') {
      const hubText = draftPin.suggestedName
        ? `${draftPin.suggestedName}, Nagpur`
        : draftPin.label.split(',').slice(0, 2).join(',').trim()
      setForm((prev) => ({
        ...prev,
        kitchenHubLabel: hubText || prev.kitchenHubLabel,
        kitchenAddress: draftPin.label || prev.kitchenAddress,
        kitchenLat: Number(draftPin.lat),
        kitchenLng: Number(draftPin.lng),
      }))
      setMapModalOpen(false)
      success('Central Kitchen location pinned! Click "Save Policies & Kitchen Location" to publish.')
      return
    }
    setZoneForm((prev) => ({
      ...prev,
      name: prev.name.trim() || draftPin.suggestedName || prev.name,
      pincode: draftPin.suggestedPincode || prev.pincode,
      lat: Number(draftPin.lat),
      lng: Number(draftPin.lng),
      mapPinned: true,
      pinnedLabel: draftPin.label,
    }))
    setMapModalOpen(false)
    success('Map location pinned for availability area!')
  }

  const handleSavePolicies = (e) => {
    e.preventDefault()
    try {
      updateSettings(
        {
          extraTiffinPrice: Number(form.extraTiffinPrice),
          extraTiffinCutoffMinutes: Number(form.extraTiffinCutoffMinutes),
          skipDayPolicy: form.skipDayPolicy,
          minSkipDaysForExtension: Math.max(0, Number(form.minSkipDaysForExtension ?? 3)),
          skipExtensionDays: Math.max(0, Number(form.skipExtensionDays ?? 0)),
          pauseApprovalRequired: Boolean(form.pauseApprovalRequired),
          screenshotRequired: Boolean(form.screenshotRequired),
          lunchWindow: (form.lunchWindow || '12:30 PM – 2:30 PM').trim(),
          dinnerWindow: (form.dinnerWindow || '8:00 PM – 10:00 PM').trim(),
          supportPhone: (form.supportPhone || '').trim(),
          whatsappNumber: (form.whatsappNumber || '').trim(),
          kitchenHubLabel: (form.kitchenHubLabel || 'Dharampeth, Nagpur').trim(),
          kitchenAddress: (form.kitchenAddress || '').trim(),
          kitchenLat: Number(form.kitchenLat ?? 21.1458),
          kitchenLng: Number(form.kitchenLng ?? 79.0882),
        },
        user?.role
      )
      success('Mess meal policies & kitchen location updated!')
    } catch (err) {
      error(err.message)
    }
  }

  const handleAddZone = async (e) => {
    e.preventDefault()
    const cleanName = zoneForm.name.trim()
    if (!cleanName) return
    if (deliveryZones.some((z) => z.name.toLowerCase() === cleanName.toLowerCase())) {
      error(`${cleanName} is already listed in availability areas.`)
      return
    }
    let resolvedLat = Number(zoneForm.lat) || NAGPUR_CENTER.lat
    let resolvedLng = Number(zoneForm.lng) || NAGPUR_CENTER.lng
    if (!zoneForm.mapPinned) {
      try {
        const osmMatches = await searchNagpurNominatim(`${cleanName} ${zoneForm.pincode || ''}`)
        if (osmMatches.length > 0) {
          resolvedLat = osmMatches[0].lat
          resolvedLng = osmMatches[0].lng
        }
      } catch {
        // Fallback to default Nagpur center if Nominatim is offline
      }
    }
    const newZone = {
      id: `zone-${Date.now()}`,
      name: cleanName,
      hub: 'Nagpur',
      pincode: (zoneForm.pincode || '440010').trim(),
      etaLunch: (zoneForm.etaLunch || '12:45 PM').trim(),
      etaDinner: (zoneForm.etaDinner || '8:15 PM').trim(),
      rider: (zoneForm.rider || 'Assigned Rider').trim(),
      lat: resolvedLat,
      lng: resolvedLng,
      available: true,
    }
    const nextZones = [...deliveryZones, newZone]
    try {
      updateSettings(
        {
          deliveryZones: nextZones,
          areas: JSON.stringify(nextZones.filter((z) => z.available).map((z) => z.name)),
        },
        user?.role
      )
      success(`Added "${cleanName}" to delivery availability areas!`)
      setZoneForm({
        name: '',
        pincode: '440010',
        etaLunch: '12:45 PM',
        etaDinner: '8:15 PM',
        rider: 'Ramesh Kawale',
        lat: NAGPUR_CENTER.lat,
        lng: NAGPUR_CENTER.lng,
        mapPinned: false,
        pinnedLabel: '',
      })
    } catch (err) {
      error(err.message)
    }
  }

  const handleToggleZone = (zoneId) => {
    const nextZones = deliveryZones.map((z) =>
      z.id === zoneId ? { ...z, available: z.available === false } : z
    )
    const target = nextZones.find((z) => z.id === zoneId)
    try {
      updateSettings(
        {
          deliveryZones: nextZones,
          areas: JSON.stringify(nextZones.filter((z) => z.available).map((z) => z.name)),
        },
        user?.role
      )
      if (target) {
        success(`${target.name} marked ${target.available ? 'Available' : 'Unavailable'}`)
      }
    } catch (err) {
      error(err.message)
    }
  }

  const handleDeleteZone = (zoneId) => {
    if (deliveryZones.length <= 1) {
      error('At least one delivery area must remain configured.')
      return
    }
    const removed = deliveryZones.find((z) => z.id === zoneId)
    const nextZones = deliveryZones.filter((z) => z.id !== zoneId)
    try {
      updateSettings(
        {
          deliveryZones: nextZones,
          areas: JSON.stringify(nextZones.filter((z) => z.available).map((z) => z.name)),
        },
        user?.role
      )
      if (removed) success(`Removed "${removed.name}" from availability areas.`)
    } catch (err) {
      error(err.message)
    }
  }

  const handleAddStaff = (e) => {
    e.preventDefault()
    const cleanMobile = String(staffForm.mobile || '').replace(/\D/g, '')
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      error('Please enter a valid 10-digit Indian mobile number.')
      return
    }
    addStaffMember({ ...staffForm, mobile: cleanMobile })
    success(`Added ${staffForm.name} (${staffForm.role})`)
    setStaffForm({ name: '', mobile: '', role: 'delivery', area: deliveryZones[0]?.name || 'Dharampeth' })
  }

  const activeCount = deliveryZones.filter((z) => z.available !== false).length

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Mess Policies, Areas &amp; Staff
          </h1>
          <p className="text-sm text-stone-500">
            Configure guest tiffin pricing, kitchen location, delivery availability areas, and Nagpur staff.
          </p>
        </div>
      </div>

      {/* Meal, Contact & Kitchen Location Policies */}
      <form onSubmit={handleSavePolicies} className="space-y-4 rounded-xl border border-stone-200 bg-white p-5">
        <h2 className="text-base font-bold text-stone-900">Meal, Contact &amp; Kitchen Location</h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Extra Guest Tiffin Charge (₹)"
            type="number"
            min={1}
            value={form.extraTiffinPrice}
            onChange={(e) => setForm({ ...form, extraTiffinPrice: e.target.value })}
            required
          />
          <Input
            label="Request Cutoff (Minutes Before)"
            type="number"
            min={30}
            value={form.extraTiffinCutoffMinutes}
            onChange={(e) => setForm({ ...form, extraTiffinCutoffMinutes: e.target.value })}
            required
          />
          <Select
            label="Skipped-Day Policy"
            value={form.skipDayPolicy}
            onChange={(e) => setForm({ ...form, skipDayPolicy: e.target.value })}
            options={[
              { value: 'extend_end_date', label: 'Extend Membership End Date (When Skip > Threshold)' },
              { value: 'create_credit', label: 'Create Wallet Credit for Next Renewal' },
              { value: 'no_change', label: 'No Price or Date Adjustment' },
            ]}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Minimum Skipped Days Required to Extend (> N days)"
            type="number"
            min={0}
            max={30}
            value={form.minSkipDaysForExtension ?? 3}
            onChange={(e) => setForm({ ...form, minSkipDaysForExtension: Number(e.target.value) })}
            required
          />
          <Input
            label="Days to Extend Membership (0 = exact skipped days)"
            type="number"
            min={0}
            max={60}
            value={form.skipExtensionDays ?? 0}
            onChange={(e) => setForm({ ...form, skipExtensionDays: Number(e.target.value) })}
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <TimeRangeClockPicker
            label="Lunch Window (From – To)"
            value={form.lunchWindow || '12:30 PM – 2:30 PM'}
            defaultStart="12:30 PM"
            defaultEnd="2:30 PM"
            onChange={(nextRange) => setForm({ ...form, lunchWindow: nextRange })}
            required
          />
          <TimeRangeClockPicker
            label="Dinner Window (From – To)"
            value={form.dinnerWindow || '8:00 PM – 10:00 PM'}
            defaultStart="8:00 PM"
            defaultEnd="10:00 PM"
            onChange={(nextRange) => setForm({ ...form, dinnerWindow: nextRange })}
            required
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Support Phone Number"
            type="tel"
            placeholder="e.g. +91 98230 12345"
            value={form.supportPhone || ''}
            onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
          />
          <Input
            label="WhatsApp Number (with country code)"
            type="tel"
            placeholder="e.g. 919823012345"
            value={form.whatsappNumber || ''}
            onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Kitchen Area / Hub Label"
            placeholder="e.g. Rameshwari Chowk, Nagpur"
            value={form.kitchenHubLabel || ''}
            onChange={(e) => setForm({ ...form, kitchenHubLabel: e.target.value })}
          />
          <div className="sm:col-span-2">
            <Input
              label="Central Kitchen Full Address"
              placeholder="e.g. Rameshwari Chowk, Nagpur, Maharashtra 440027"
              value={form.kitchenAddress || ''}
              onChange={(e) => setForm({ ...form, kitchenAddress: e.target.value })}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-xs">
          <div className="text-stone-600">
            <strong>Kitchen Coordinates:</strong>{' '}
            <span className="font-mono">
              {Number(form.kitchenLat ?? 21.1458).toFixed(4)}, {Number(form.kitchenLng ?? 79.0882).toFixed(4)}
            </span>
          </div>
          <Button type="button" size="sm" variant="secondary" onClick={() => openMapPicker('kitchen')}>
            <Map className="h-3.5 w-3.5 text-brand-700" />
            Pin Kitchen Location on Map
          </Button>
        </div>

        <div className="flex flex-col gap-2 pt-1 text-sm text-stone-700">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.pauseApprovalRequired}
              onChange={(e) => setForm({ ...form, pauseApprovalRequired: e.target.checked })}
            />
            Require admin approval for multi-day pause requests
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.screenshotRequired}
              onChange={(e) => setForm({ ...form, screenshotRequired: e.target.checked })}
            />
            Require payment screenshot upload along with UTR
          </label>
        </div>

        <Button type="submit">Save Policies &amp; Kitchen Location</Button>
      </form>

      {/* Delivery Availability Areas / Zones */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleAddZone} className="space-y-3 rounded-xl border border-stone-200 bg-white p-5 lg:col-span-4">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-brand-700" />
            <h2 className="text-base font-bold text-stone-900">Add Availability Area</h2>
          </div>
          <p className="text-xs text-stone-500">
            Add a new Nagpur locality or pin the exact location on OpenStreetMap.
          </p>

          {(() => {
            const unaddedPresets = NAGPUR_ZONES.filter(
              (pz) => !deliveryZones.some((dz) => dz.name.toLowerCase() === pz.name.toLowerCase())
            )
            if (!unaddedPresets.length) return null
            return (
              <Select
                label="Quick-Pick Nagpur Locality"
                value={unaddedPresets.some((p) => p.name === zoneForm.name) ? zoneForm.name : ''}
                onChange={(e) => {
                  const preset = unaddedPresets.find((p) => p.name === e.target.value)
                  if (!preset) return
                  setZoneForm((prev) => ({
                    ...prev,
                    name: preset.name,
                    pincode: preset.pincode,
                    etaLunch: preset.etaLunch,
                    etaDinner: preset.etaDinner,
                    rider: preset.rider,
                    lat: preset.lat,
                    lng: preset.lng,
                    mapPinned: true,
                    pinnedLabel: `${preset.name}, ${preset.hub}, Nagpur ${preset.pincode}`,
                  }))
                }}
                options={[
                  { value: '', label: '-- Select standard Nagpur zone (or type custom below) --' },
                  ...unaddedPresets.map((p) => ({
                    value: p.name,
                    label: `${p.name} (${p.hub} · ${p.pincode})`,
                  })),
                ]}
              />
            )
          })()}

          <Input
            label="Area / Locality Name"
            placeholder="e.g. MIHAN, Somalwada, Khamla"
            value={zoneForm.name}
            onChange={(e) => setZoneForm({ ...zoneForm, name: e.target.value })}
            required
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Pincode"
              placeholder="440010"
              value={zoneForm.pincode}
              onChange={(e) => setZoneForm({ ...zoneForm, pincode: e.target.value })}
              required
            />
            <Input
              label="Assigned Rider"
              placeholder="e.g. Ramesh Kawale"
              value={zoneForm.rider}
              onChange={(e) => setZoneForm({ ...zoneForm, rider: e.target.value })}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <ClockTimePicker
              label="Lunch ETA"
              value={zoneForm.etaLunch}
              fallback="12:45 PM"
              onChange={(nextTime) => setZoneForm({ ...zoneForm, etaLunch: nextTime })}
            />
            <ClockTimePicker
              label="Dinner ETA"
              value={zoneForm.etaDinner}
              fallback="8:15 PM"
              onChange={(nextTime) => setZoneForm({ ...zoneForm, etaDinner: nextTime })}
            />
          </div>

          {/* Add Location on Map Button & Pinned Status */}
          <div className="space-y-2 rounded-lg border border-stone-200 bg-stone-50 p-3">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => openMapPicker('zone')}
              className="w-full"
            >
              <Map className="h-4 w-4 text-brand-700" />
              {zoneForm.mapPinned ? 'Change Location on Map' : 'Add Location on Map'}
            </Button>

            {zoneForm.mapPinned ? (
              <div className="space-y-1.5 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Pinned ({Number(zoneForm.lat).toFixed(4)}, {Number(zoneForm.lng).toFixed(4)})
                  </span>
                </div>
                {zoneForm.pinnedLabel && (
                  <p className="line-clamp-2 text-[11px] text-stone-600">{zoneForm.pinnedLabel}</p>
                )}
              </div>
            ) : (
              <p className="text-[11px] text-stone-500">
                Pin exact coordinates via OpenStreetMap or GPS for accurate delivery availability checks.
              </p>
            )}
          </div>

          <Button type="submit" className="w-full">
            <Plus className="h-4 w-4" />
            Add Availability Area
          </Button>
        </form>

        <div className="rounded-xl border border-stone-200 bg-white p-5 lg:col-span-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-stone-900">Delivery Availability Areas</h2>
              <p className="text-xs text-stone-500">
                Toggle areas Available/Unavailable or remove zones. Changes update the public Delivery Zones page &amp; customer address selector.
              </p>
            </div>
            <Badge status="active">
              {activeCount} / {deliveryZones.length} Available
            </Badge>
          </div>

          <div className="max-h-[420px] divide-y divide-stone-100 overflow-y-auto pr-1">
            {deliveryZones.map((zone) => {
              const isAvailable = zone.available !== false
              return (
                <div key={zone.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-stone-900">{zone.name}</span>
                      <span className="font-mono text-xs text-stone-500">{zone.pincode}</span>
                      <Badge status={isAvailable ? 'active' : 'inactive'}>
                        {isAvailable ? 'Available' : 'Unavailable'}
                      </Badge>
                    </div>
                    <p className="text-xs text-stone-500">
                      Lunch {zone.etaLunch} · Dinner {zone.etaDinner} · Rider: {zone.rider} ·{' '}
                      <span className="font-mono">
                        {Number(zone.lat).toFixed(4)}, {Number(zone.lng).toFixed(4)}
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleToggleZone(zone.id)}
                    >
                      {isAvailable ? 'Pause Area' : 'Enable Area'}
                    </Button>
                    <button
                      type="button"
                      onClick={() => handleDeleteZone(zone.id)}
                      title={`Remove ${zone.name}`}
                      className="rounded-lg border border-stone-200 p-1.5 text-stone-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>

      {/* Interactive OpenStreetMap Location Picker Modal */}
      <Modal
        open={mapModalOpen}
        onClose={() => setMapModalOpen(false)}
        title={mapPickerTarget === "kitchen" ? "Pin Central Kitchen on Map (OpenStreetMap)" : "Pin Availability Area on Map (OpenStreetMap)"}
        size="lg"
        footer={
          <>
            <Button type="button" variant="secondary" onClick={() => setMapModalOpen(false)}>
              Cancel
            </Button>
            <Button type="button" variant="primary" onClick={handleConfirmMapPin}>
              <MapPin className="h-4 w-4" />
              Confirm Map Location
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="flex flex-1 gap-2">
              <Input
                placeholder="Search Nagpur locality, street, or landmark (e.g. MIHAN, VNIT, Somalwada)"
                value={mapSearchQuery}
                onChange={(e) => setMapSearchQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault()
                    handleMapSearch()
                  }
                }}
                className="flex-1"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={handleMapSearch}
                loading={mapSearching}
              >
                <Search className="h-4 w-4" />
                Search
              </Button>
            </div>

            <Button
              type="button"
              variant="secondary"
              onClick={handleMapCurrentGps}
              loading={mapLocating}
            >
              <LocateFixed className="h-4 w-4 text-brand-700" />
              {mapLocating ? 'Locating...' : 'Use Current GPS'}
            </Button>
          </div>

          {mapError && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{mapError}</p>
          )}

          {mapResults.length > 0 && (
            <ul className="max-h-36 divide-y divide-stone-100 overflow-y-auto rounded-lg border border-stone-200 bg-stone-50 text-xs">
              {mapResults.map((item, idx) => (
                <li key={idx}>
                  <button
                    type="button"
                    onClick={() => {
                      const addr = item.addressDetails || {}
                      const locality =
                        addr.suburb ||
                        addr.neighbourhood ||
                        addr.city_district ||
                        addr.town ||
                        item.displayName.split(',')[0] ||
                        ''
                      setDraftPin({
                        lat: item.lat,
                        lng: item.lng,
                        label: item.displayName,
                        suggestedName: locality.trim(),
                        suggestedPincode: (addr.postcode || '').trim(),
                      })
                      setMapResults([])
                    }}
                    className="w-full px-3 py-2 text-left text-stone-700 hover:bg-brand-50 hover:text-brand-800"
                  >
                    {item.displayName}
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div className="overflow-hidden rounded-xl border border-stone-200">
            <div className="flex items-center justify-between border-b border-stone-200 bg-stone-50 px-3 py-2 text-xs">
              <span className="line-clamp-1 font-medium text-stone-800">{draftPin.label}</span>
              <a
                href={getOsmPlaceUrl(draftPin.lat, draftPin.lng)}
                target="_blank"
                rel="noreferrer"
                className="ml-2 inline-flex shrink-0 items-center gap-1 font-semibold text-brand-700 hover:underline"
              >
                Open in OSM
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
            <iframe
              title="OpenStreetMap Availability Pin Preview"
              src={getOsmEmbedUrl(draftPin.lat, draftPin.lng, 0.012)}
              className="h-64 w-full border-0"
              loading="lazy"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Latitude"
              type="number"
              step="any"
              value={draftPin.lat}
              onChange={(e) =>
                setDraftPin((prev) => ({ ...prev, lat: Number(e.target.value) || prev.lat }))
              }
            />
            <Input
              label="Longitude"
              type="number"
              step="any"
              value={draftPin.lng}
              onChange={(e) =>
                setDraftPin((prev) => ({ ...prev, lng: Number(e.target.value) || prev.lng }))
              }
            />
          </div>
        </div>
      </Modal>

      {/* Staff Management */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleAddStaff} className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 lg:col-span-4">
          <h2 className="text-base font-bold text-stone-900">Add Staff / Rider</h2>
          <Input
            label="Staff Name"
            value={staffForm.name}
            onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
            required
          />
          <Input
            label="Mobile Number"
            type="tel"
            inputMode="numeric"
            pattern="[6-9][0-9]{9}"
            maxLength={10}
            placeholder="10-digit mobile number"
            value={staffForm.mobile}
            onChange={(e) => setStaffForm({ ...staffForm, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) })}
            required
          />
          <Select
            label="Role"
            value={staffForm.role}
            onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
            options={[
              { value: 'delivery', label: 'Delivery Rider' },
              { value: 'manager', label: 'Manager' },
              ...(isOwner ? [{ value: 'admin', label: 'Admin' }] : []),
            ]}
          />
          <Select
            label="Assigned Nagpur Zone"
            value={staffForm.area}
            onChange={(e) => setStaffForm({ ...staffForm, area: e.target.value })}
            options={[
              { value: 'All Nagpur Zones', label: 'All Nagpur Zones' },
              ...deliveryZones.map((z) => ({
                value: z.name,
                label: `${z.name} (${z.pincode})`,
              })),
            ]}
          />
          <Button type="submit" className="w-full">Add Staff Member</Button>
        </form>

        <div className="rounded-xl border border-stone-200 bg-white p-5 lg:col-span-8">
          <h2 className="mb-3 text-base font-bold text-stone-900">Mauli Mess Staff Directory</h2>
          {staff.length === 0 ? (
            <EmptyState
              title="No staff or delivery riders added yet"
              description="Use the form on the left to add delivery riders, managers, or admin staff."
            />
          ) : (
          <div className="divide-y divide-stone-100">
            {staff.map((member) => (
              <div key={member.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-stone-900">{member.name}</span>
                    <Badge status={member.status} />
                  </div>
                  <p className="text-xs text-stone-500">
                    <span className="capitalize">{member.role.replace('_', ' ')}</span> · {member.mobile} · {member.area}
                  </p>
                </div>
                {member.role !== 'super_admin' && (
                  <Button size="sm" variant="secondary" onClick={() => toggleStaffStatus(member.id)}>
                    {member.status === 'active' ? 'Deactivate' : 'Activate'}
                  </Button>
                )}
              </div>
            ))}
          </div>
          )}
        </div>
      </div>
    </div>
  )
}
