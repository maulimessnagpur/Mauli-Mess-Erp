import { useState } from 'react'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import NagpurMapPicker from '../../components/NagpurMapPicker'
import useAuth from '../../hooks/useAuth'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'

export default function CustomerProfile() {
  const { user } = useAuth()
  const { getCustomerForUser, updateCustomer } = useErp()
  const { success } = useToast()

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

  const handleSave = (e) => {
    e.preventDefault()
    updateCustomer(customer.id, form)
    success('Nagpur delivery profile & preferences saved!')
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">My Nagpur Profile</h1>
        <p className="mt-0.5 text-sm text-stone-500">
          Update your Nagpur delivery pin, gate instructions, and dietary preferences.
        </p>
      </div>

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
              value={form.mobile}
              onChange={(e) => setForm({ ...form, mobile: e.target.value })}
              required
            />
            <Input
              label="Email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>

          <Input
            label="Full Nagpur Address"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            required
          />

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
