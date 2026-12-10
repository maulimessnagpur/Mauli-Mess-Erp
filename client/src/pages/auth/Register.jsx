import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { SignUp } from '@clerk/clerk-react'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import NagpurMapPicker from '../../components/NagpurMapPicker'
import useAuth from '../../hooks/useAuth'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'

export default function Register() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const preselectedPlanId = searchParams.get('plan') || 'plan-ld-monsat'
  const preselectedArea = searchParams.get('area') || 'Dharampeth'

  const { register, isClerkEnabled } = useAuth()
  const { plans, addCustomer } = useErp()
  const { success, error } = useToast()

  const [formData, setFormData] = useState({
    name: '',
    mobile: '',
    email: '',
    password: '',
    confirmPassword: '',
    area: preselectedArea,
    address: '',
    lat: 21.1422,
    lng: 79.0626,
    deliveryInstructions: '',
    planId: preselectedPlanId,
    honeypot: '',
  })
  const [loading, setLoading] = useState(false)

  if (isClerkEnabled) {
    return (
      <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-md flex-col items-center justify-center px-4 py-10">
        <SignUp routing="path" path="/register" signInUrl="/login" />
      </div>
    )
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (formData.honeypot) return

    if (formData.password !== formData.confirmPassword) {
      error('Passwords do not match')
      return
    }
    if (formData.password.length < 8) {
      error('Password must be at least 8 characters long')
      return
    }

    setLoading(true)
    try {
      const createdUser = await register({
        name: formData.name,
        mobile: formData.mobile,
        email: formData.email,
        password: formData.password,
      })

      addCustomer({
        userId: createdUser.id,
        name: formData.name,
        mobile: formData.mobile,
        email: formData.email,
        area: formData.area,
        address: formData.address || `${formData.area}, Nagpur`,
        deliveryInstructions: formData.deliveryInstructions,
        lat: formData.lat,
        lng: formData.lng,
        planId: formData.planId,
      })

      success('Account created! Welcome to Mauli Mess Nagpur.')
      navigate('/account')
    } catch (err) {
      error(err.message || 'Registration failed.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm lg:col-span-7 sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Start Your Nagpur Tiffin
          </h1>
          <p className="mt-1 text-sm text-stone-500">
            Register once to manage Lunch &amp; Dinner deliveries, skips, and UPI proofs.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Full Name"
                placeholder="e.g. Rohan Deshpande"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                required
              />
              <Input
                label="Mobile Number"
                type="tel"
                placeholder="10-digit mobile"
                pattern="[0-9]{10}"
                value={formData.mobile}
                onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
                required
              />
            </div>

            <Input
              label="Email (Optional)"
              type="email"
              placeholder="you@example.com"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Password"
                type="password"
                placeholder="Min 8 characters"
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                required
              />
              <Input
                label="Confirm Password"
                type="password"
                placeholder="Re-enter password"
                value={formData.confirmPassword}
                onChange={(e) => setFormData({ ...formData, confirmPassword: e.target.value })}
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-stone-700">
                Select Lunch / Dinner Plan
              </label>
              <select
                value={formData.planId}
                onChange={(e) => setFormData({ ...formData, planId: e.target.value })}
                className="w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-brand-500 focus:outline-none"
              >
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} — ₹{p.price.toLocaleString('en-IN')} ({p.durationDays} days)
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="Full Nagpur Address"
              placeholder="Flat/Room No, Building, Street, Nagpur"
              value={formData.address}
              onChange={(e) => setFormData({ ...formData, address: e.target.value })}
              required
            />

            <Input
              label="Delivery Instructions (Optional)"
              placeholder="e.g. Call at gate, leave with watchman"
              value={formData.deliveryInstructions}
              onChange={(e) => setFormData({ ...formData, deliveryInstructions: e.target.value })}
            />

            <input
              name="honeypot"
              type="text"
              autoComplete="off"
              onChange={(e) => setFormData({ ...formData, honeypot: e.target.value })}
              className="hidden"
            />

            <Button type="submit" className="w-full" loading={loading}>
              Create Account &amp; Continue
            </Button>
          </form>

          <p className="mt-5 text-center text-sm text-stone-500">
            Already registered?{' '}
            <Link to="/login" className="font-semibold text-brand-700 hover:underline">
              Sign in
            </Link>
          </p>
        </div>

        <div className="lg:col-span-5">
          <NagpurMapPicker
            area={formData.area}
            address={formData.address}
            lat={formData.lat}
            lng={formData.lng}
            onSelectLocation={({ area, lat, lng, address }) =>
              setFormData((prev) => ({
                ...prev,
                area,
                lat,
                lng,
                address: prev.address || address,
              }))
            }
          />
        </div>
      </div>
    </div>
  )
}
