import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { SignIn } from '@clerk/clerk-react'
import { Shield } from 'lucide-react'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Spinner from '../../components/ui/Spinner'
import useAuth from '../../hooks/useAuth'
import useToast from '../../hooks/useToast'
import { ROLE_HOME } from '../../config/roles'

const DEMO_ACCOUNTS = [
  { label: 'Customer (Aarav)', mobile: '9000000005', role: 'customer' },
  { label: 'Delivery Rider', mobile: '9000000004', role: 'delivery' },
  { label: 'Manager', mobile: '9000000003', role: 'manager' },
  { label: 'Admin', mobile: '9000000002', role: 'admin' },
  { label: 'Owner', mobile: '9000000001', role: 'super_admin' },
]

export default function Login() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const explicitRedirect = searchParams.get('redirect')
  const { login, loading, isClerkEnabled } = useAuth()
  const { success, error } = useToast()

  const [formData, setFormData] = useState({ mobile: '', password: '' })
  const [submitting, setSubmitting] = useState(false)

  const handleLogin = async (mobile, password) => {
    setSubmitting(true)
    try {
      const loggedIn = await login(mobile, password)
      success(`Signed in as ${loggedIn.name}`)
      navigate(explicitRedirect || ROLE_HOME[loggedIn.role] || '/account')
    } catch (err) {
      error(err.message || 'Login failed. Check your mobile number and password.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    handleLogin(formData.mobile, formData.password)
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner />
      </div>
    )
  }

  if (isClerkEnabled) {
    return (
      <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-md flex-col items-center justify-center px-4 py-10">
        <SignIn routing="path" path="/login" signUpUrl="/register" />
      </div>
    )
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-md flex-col justify-center px-4 py-10">
      <div className="rounded-2xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">Sign in to Mauli Mess</h1>
          <p className="text-sm text-stone-500">Access your Nagpur tiffin portal or ERP workspace</p>
        </div>

        <div className="mt-4 flex items-start gap-2.5 rounded-lg border border-stone-200 bg-stone-50 p-3 text-xs text-stone-600">
          <Shield className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
          <div>
            <strong>Clerk Auth Ready:</strong> Add <code className="font-mono">VITE_CLERK_PUBLISHABLE_KEY</code> in <code className="font-mono">client/.env</code> to enable live Clerk Auth UI. Local demo credentials are active below.
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <Input
            label="Mobile Number"
            type="tel"
            placeholder="10-digit mobile number"
            value={formData.mobile}
            onChange={(e) => setFormData({ ...formData, mobile: e.target.value })}
            required
            pattern="[0-9]{10}"
            title="Please enter a 10-digit mobile number"
          />

          <Input
            label="Password"
            type="password"
            placeholder="Enter password"
            value={formData.password}
            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            required
          />

          <Button type="submit" className="w-full" loading={submitting}>
            Sign in
          </Button>
        </form>

        <div className="mt-6 border-t border-stone-100 pt-4">
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">
            Quick Role Access (Password: Test@123)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {DEMO_ACCOUNTS.map((acc) => (
              <button
                key={acc.mobile}
                type="button"
                disabled={submitting}
                onClick={() => handleLogin(acc.mobile, 'Test@123')}
                className="rounded-md border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:border-brand-500 hover:bg-brand-50 hover:text-brand-800"
              >
                {acc.label}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-5 text-center text-sm text-stone-500">
          New to Mauli Mess Nagpur?{' '}
          <Link to="/register" className="font-semibold text-brand-700 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </div>
  )
}
