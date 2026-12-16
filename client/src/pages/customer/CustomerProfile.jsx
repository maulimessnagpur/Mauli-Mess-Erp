import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Crown, LocateFixed, ShieldCheck, Truck, User } from 'lucide-react'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import NagpurMapPicker from '../../components/NagpurMapPicker'
import { NAGPUR_ZONES, reverseGeocodeNagpur } from '../../data/nagpurZones'
import { syncOnboarding } from '../../api/auth.api'
import useAuth from '../../hooks/useAuth'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'

const PORTAL_SHORTCUTS = [
  {
    role: 'customer',
    label: 'Customer Portal',
    subtitle: 'My tiffin, skips & UPI ledger',
    to: '/account',
    icon: User,
    badgeClass: 'border-stone-200 bg-white text-stone-800 hover:border-brand-500 hover:bg-brand-50',
  },
  {
    role: 'delivery',
    label: 'Delivery Console',
    subtitle: 'Lunch & Dinner rider route',
    to: '/delivery',
    icon: Truck,
    badgeClass: 'border-emerald-200 bg-emerald-50/60 text-emerald-900 hover:bg-emerald-100/70',
  },
  {
    role: 'admin',
    label: 'Admin Dashboard',
    subtitle: 'Operations, meals & UPI check',
    to: '/admin',
    icon: ShieldCheck,
    badgeClass: 'border-spice-200 bg-spice-50/70 text-spice-900 hover:bg-spice-100/80',
  },
  {
    role: 'super_admin',
    label: 'Super Admin',
    subtitle: 'Full access, pricing & staff roles',
    to: '/admin/owner-payments',
    icon: Crown,
    badgeClass: 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100/80',
  },
]

export default function CustomerProfile() {
  const navigate = useNavigate()
  const { user, refreshDbUser, switchRole, allowedRoles = ['customer'] } = useAuth()
  const { deliveryZones, activeDeliveryZones, getCustomerForUser, updateCustomer } = useErp()
  const zoneOptions = activeDeliveryZones?.length ? activeDeliveryZones : NAGPUR_ZONES
  const { success, error } = useToast()
  const [fetchingLocation, setFetchingLocation] = useState(false)

  const customer = getCustomerForUser(user)
  const [form, setForm] = useState({
    name: customer?.name || '',
    mobile: customer?.mobile || '',
    email: customer?.email || '',
    area: customer?.area || 'Dharampeth',
    address: customer?.address || '',
    deliveryInstructions: customer?.deliveryInstructions || '',
    lat: customer?.lat || 21.1422,
    lng: customer?.lng || 79.0626,
    spiceLevel: customer?.spiceLevel || 'medium',
    dietaryNotes: customer?.dietaryNotes || '',
  })

  if (!customer) return null

  const availableShortcuts = PORTAL_SHORTCUTS.filter((item) => allowedRoles.includes(item.role))

  const handleFetchCurrentLocation = () => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      error('GPS location is not supported in your browser.')
      return
    }
    setFetchingLocation(true)
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const gpsLat = Number(pos.coords.latitude.toFixed(6))
        const gpsLng = Number(pos.coords.longitude.toFixed(6))
        const { address: resolvedAddress, zone } = await reverseGeocodeNagpur(gpsLat, gpsLng, deliveryZones)
        setForm((prev) => ({
          ...prev,
          area: zone.name,
          lat: gpsLat,
          lng: gpsLng,
          address: resolvedAddress,
        }))
        setFetchingLocation(false)
        success(`Current location detected (${zone.name})!`)
      },
      (err) => {
        setFetchingLocation(false)
        error(
          err.code === 1
            ? 'Location permission denied. Allow location access in your browser.'
            : 'Could not detect current location. Try again or pick on the map.'
        )
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    )
  }

  const handleSave = async (e) => {
    e.preventDefault()
    const cleanMobile = String(form.mobile || '').replace(/\D/g, '')
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      error('Please enter a valid 10-digit Indian mobile number.')
      return
    }
    const nextForm = { ...form, mobile: cleanMobile }
    setForm(nextForm)
    updateCustomer(customer.id, nextForm)
    try {
      await syncOnboarding({
        name: form.name,
        mobile: cleanMobile,
        area: form.area,
        address: form.address,
        deliveryInstructions: form.deliveryInstructions,
        lat: form.lat,
        lng: form.lng,
      })
      if (refreshDbUser) await refreshDbUser()
    } catch {
      // Local ERP state already updated
    }
    success('Nagpur delivery profile & preferences saved!')
  }

  const handleOpenPortal = (item) => {
    if (switchRole && switchRole(item.role)) {
      success(`Switched to ${item.label}`)
      navigate(item.to)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">My Nagpur Profile</h1>
        <p className="mt-0.5 text-sm text-stone-500">
          Update your Nagpur delivery pin, gate instructions, and dietary preferences.
        </p>
      </div>

      {/* Quick Portal Switcher — shown only for users whose account role grants multi-portal access */}
      {availableShortcuts.length > 1 && (
        <div className="rounded-xl border border-[#e7e2da] bg-white p-5 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-stone-900">Quick Dashboard Access</h2>
              <p className="text-xs text-stone-500">
                Switch between your authorized workspace portals.
              </p>
            </div>
            <span className="rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-semibold capitalize text-brand-700">
              Active Role: {user?.role?.replace('_', ' ') || 'customer'}
            </span>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {availableShortcuts.map((item) => {
              const Icon = item.icon
              const isCurrent = user?.role === item.role
              return (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => handleOpenPortal(item)}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all ${item.badgeClass} ${
                    isCurrent ? 'ring-2 ring-brand-600' : ''
                  }`}
                >
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/90 shadow-2xs">
                    <Icon className="h-4 w-4 text-brand-700" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <span className="truncate">{item.label}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] opacity-80">{item.subtitle}</p>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      )}

      <form onSubmit={handleSave} className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 lg:col-span-6">
          <Input
            label="Full Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            required
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Mobile Number"
              type="tel"
              inputMode="numeric"
              pattern="[6-9][0-9]{9}"
              maxLength={10}
              placeholder="10-digit mobile number"
              value={form.mobile}
              onChange={(e) => setForm({ ...form, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) })}
              required
            />
            <Input
              label="Email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>

          <Select
            label="Nagpur Delivery Zone"
            value={form.area}
            onChange={(e) => {
              const picked = zoneOptions.find((z) => z.name === e.target.value)
              setForm((prev) => ({
                ...prev,
                area: e.target.value,
                ...(picked ? { lat: picked.lat, lng: picked.lng } : {}),
                address: prev.address || (picked ? `${picked.name}, Nagpur ${picked.pincode}` : prev.address),
              }))
            }}
            options={zoneOptions.map((z) => ({
              value: z.name,
              label: `${z.name} (${z.hub} · ${z.pincode})`,
            }))}
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label className="text-sm font-medium text-stone-700">
                Full Nagpur Address <span className="text-red-500">*</span>
              </label>
              <button
                type="button"
                onClick={handleFetchCurrentLocation}
                disabled={fetchingLocation}
                className="inline-flex items-center gap-1 rounded-md bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700 hover:bg-brand-100 disabled:opacity-60"
              >
                <LocateFixed className="h-3.5 w-3.5" />
                {fetchingLocation ? 'Fetching GPS...' : 'Fetch Current Location'}
              </button>
            </div>
            <Input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Flat / House no., street, landmark, Nagpur"
              required
            />
          </div>

          <Input
            label="Delivery Instructions"
            value={form.deliveryInstructions}
            onChange={(e) => setForm({ ...form, deliveryInstructions: e.target.value })}
            placeholder="Gate number, floor, watchman note..."
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Spice Level"
              value={form.spiceLevel}
              onChange={(e) => setForm({ ...form, spiceLevel: e.target.value })}
              options={[
                { value: 'no_spicy', label: 'Mild / No Spice' },
                { value: 'light', label: 'Light Spice' },
                { value: 'medium', label: 'Medium (Standard)' },
                { value: 'full', label: 'Full Vidarbha / Saoji' },
              ]}
            />
            <Input
              label="Dietary Notes"
              value={form.dietaryNotes}
              onChange={(e) => setForm({ ...form, dietaryNotes: e.target.value })}
              placeholder="e.g. No onion, less oil"
            />
          </div>

          <Button type="submit" className="w-full">
            Save Profile Changes
          </Button>
        </div>

        <div className="lg:col-span-6">
          <NagpurMapPicker
            area={form.area}
            address={form.address}
            lat={form.lat}
            lng={form.lng}
            onSelectLocation={({ area, lat, lng, address }) =>
              setForm((prev) => ({
                ...prev,
                area,
                lat,
                lng,
                address: address || prev.address,
              }))
            }
          />
        </div>
      </form>
    </div>
  )
}
