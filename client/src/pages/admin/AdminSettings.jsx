import { useEffect, useState } from 'react'
import { MapPin, Plus, Trash2 } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import useAuth from '../../hooks/useAuth'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'

const HUB_OPTIONS = [
  { value: 'West Nagpur', label: 'West Nagpur' },
  { value: 'Central Nagpur', label: 'Central Nagpur' },
  { value: 'North-Central Nagpur', label: 'North-Central Nagpur' },
  { value: 'South-West Nagpur', label: 'South-West Nagpur' },
  { value: 'South Nagpur', label: 'South Nagpur' },
  { value: 'South-East Nagpur', label: 'South-East Nagpur' },
  { value: 'East Nagpur', label: 'East Nagpur' },
  { value: 'North Nagpur', label: 'North Nagpur' },
  { value: 'North-West Nagpur', label: 'North-West Nagpur' },
  { value: 'West Industrial', label: 'West Industrial' },
]

export default function AdminSettings() {
  const { user } = useAuth()
  const { settings, deliveryZones, staff, updateSettings, addStaffMember, toggleStaffStatus } = useErp()
  const { success, error } = useToast()

  const isOwner = user?.role === 'super_admin'

  const [form, setForm] = useState(settings)
  const [zoneForm, setZoneForm] = useState({
    name: '',
    hub: 'West Nagpur',
    pincode: '440010',
    etaLunch: '12:45 PM',
    etaDinner: '8:15 PM',
    rider: 'Ramesh Kawale',
    lat: '21.1458',
    lng: '79.0882',
  })
  const [staffForm, setStaffForm] = useState({
    name: '',
    mobile: '',
    role: 'delivery',
    area: 'Dharampeth, Sitabuldi',
  })

  useEffect(() => {
    setForm(settings)
  }, [settings])

  const handleSavePolicies = (e) => {
    e.preventDefault()
    try {
      updateSettings(
        {
          extraTiffinPrice: Number(form.extraTiffinPrice),
          extraTiffinCutoffMinutes: Number(form.extraTiffinCutoffMinutes),
          skipDayPolicy: form.skipDayPolicy,
          pauseApprovalRequired: Boolean(form.pauseApprovalRequired),
          screenshotRequired: Boolean(form.screenshotRequired),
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

  const handleAddZone = (e) => {
    e.preventDefault()
    const cleanName = zoneForm.name.trim()
    if (!cleanName) return
    if (deliveryZones.some((z) => z.name.toLowerCase() === cleanName.toLowerCase())) {
      error(`${cleanName} is already listed in availability areas.`)
      return
    }
    const newZone = {
      id: `zone-${Date.now()}`,
      name: cleanName,
      hub: zoneForm.hub || 'Nagpur',
      pincode: (zoneForm.pincode || '440010').trim(),
      etaLunch: (zoneForm.etaLunch || '12:45 PM').trim(),
      etaDinner: (zoneForm.etaDinner || '8:15 PM').trim(),
      rider: (zoneForm.rider || 'Assigned Rider').trim(),
      lat: Number(zoneForm.lat) || 21.1458,
      lng: Number(zoneForm.lng) || 79.0882,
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
        hub: zoneForm.hub,
        pincode: '440010',
        etaLunch: '12:45 PM',
        etaDinner: '8:15 PM',
        rider: 'Ramesh Kawale',
        lat: '21.1458',
        lng: '79.0882',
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
    addStaffMember(staffForm)
    success(`Added ${staffForm.name} (${staffForm.role})`)
    setStaffForm({ name: '', mobile: '', role: 'delivery', area: 'Dharampeth, Sitabuldi' })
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
              { value: 'extend_end_date', label: 'Extend Membership End Date (+1 day)' },
              { value: 'create_credit', label: 'Create Wallet Credit for Next Renewal' },
              { value: 'no_change', label: 'No Price or Date Adjustment' },
            ]}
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
            placeholder="e.g. Dharampeth, Nagpur"
            value={form.kitchenHubLabel || ''}
            onChange={(e) => setForm({ ...form, kitchenHubLabel: e.target.value })}
          />
          <div className="sm:col-span-2">
            <Input
              label="Central Kitchen Full Address"
              placeholder="e.g. Khare Town, Near Shankar Nagar Square, Dharampeth, Nagpur 440010"
              value={form.kitchenAddress || ''}
              onChange={(e) => setForm({ ...form, kitchenAddress: e.target.value })}
            />
          </div>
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
            Add a new Nagpur locality or pincode where Mauli Mess delivers Lunch &amp; Dinner tiffins.
          </p>

          <Input
            label="Area / Locality Name"
            placeholder="e.g. MIHAN, Somalwada, Khamla"
            value={zoneForm.name}
            onChange={(e) => setZoneForm({ ...zoneForm, name: e.target.value })}
            required
          />

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Sector / Hub"
              value={zoneForm.hub}
              onChange={(e) => setZoneForm({ ...zoneForm, hub: e.target.value })}
              options={HUB_OPTIONS}
            />
            <Input
              label="Pincode"
              placeholder="440010"
              value={zoneForm.pincode}
              onChange={(e) => setZoneForm({ ...zoneForm, pincode: e.target.value })}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Lunch ETA"
              placeholder="12:45 PM"
              value={zoneForm.etaLunch}
              onChange={(e) => setZoneForm({ ...zoneForm, etaLunch: e.target.value })}
            />
            <Input
              label="Dinner ETA"
              placeholder="8:15 PM"
              value={zoneForm.etaDinner}
              onChange={(e) => setZoneForm({ ...zoneForm, etaDinner: e.target.value })}
            />
          </div>

          <Input
            label="Assigned Rider"
            placeholder="e.g. Ramesh Kawale"
            value={zoneForm.rider}
            onChange={(e) => setZoneForm({ ...zoneForm, rider: e.target.value })}
          />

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
                      {zone.hub} · Lunch {zone.etaLunch} · Dinner {zone.etaDinner} · Rider: {zone.rider}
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
            pattern="[0-9]{10}"
            value={staffForm.mobile}
            onChange={(e) => setStaffForm({ ...staffForm, mobile: e.target.value })}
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
          <Input
            label="Assigned Nagpur Zones"
            value={staffForm.area}
            onChange={(e) => setStaffForm({ ...staffForm, area: e.target.value })}
            required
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
