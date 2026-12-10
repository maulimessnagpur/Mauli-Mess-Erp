import Button from '../components/ui/Button'
import useAuth from '../hooks/useAuth'
import { PERMISSIONS } from '../config/roles'

const accounts = [
  { label: 'Super Admin', mobile: '9000000001' },
  { label: 'Admin', mobile: '9000000002' },
  { label: 'Manager', mobile: '9000000003' },
  { label: 'Delivery', mobile: '9000000004' },
  { label: 'Customer', mobile: '9000000005' },
]

export default function AuthDebug() {
  const { user, loading, isClerkEnabled, login, logout, can } = useAuth()

  if (loading) return <p className="p-8 text-sm text-stone-600">Checking auth state…</p>

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-8">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Auth &amp; Permission Inspector</h1>
        <p className="mt-1 text-xs text-stone-500">
          Mode: {isClerkEnabled ? 'Live Clerk Auth' : 'Local ERP Fallback (Clerk key not set)'}
        </p>
      </div>

      <p className="rounded-lg border border-stone-200 bg-white p-3 text-sm text-stone-800">
        {user ? `Logged in as ${user.name} (${user.role})` : 'Not logged in'}
      </p>

      {!isClerkEnabled && (
        <div className="flex flex-wrap gap-2">
          {accounts.map((a) => (
            <Button key={a.mobile} size="sm" variant="secondary" onClick={() => login(a.mobile, 'Test@123')}>
              Log in as {a.label}
            </Button>
          ))}
          <Button size="sm" variant="danger" onClick={logout}>
            Log out
          </Button>
        </div>
      )}

      <ul className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white text-sm">
        {Object.keys(PERMISSIONS).map((p) => (
          <li key={p} className="flex justify-between px-4 py-2.5">
            <code className="font-mono text-xs text-stone-700">{p}</code>
            <span className={can(p) ? 'font-semibold text-brand-700' : 'text-stone-400'}>
              {can(p) ? 'allowed' : 'blocked'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
