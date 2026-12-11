import { SignInButton, SignOutButton } from '@clerk/react'
import Button from '../components/ui/Button'
import useAuth from '../hooks/useAuth'
import { PERMISSIONS } from '../config/roles'

export default function AuthDebug() {
  const { user, loading, can } = useAuth()

  if (loading) return <p className="p-8 text-sm text-stone-600">Checking Clerk auth state...</p>

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-8">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Clerk Auth &amp; Permission Inspector</h1>
        <p className="mt-1 text-xs text-stone-500">
          Powered by Clerk (<code className="font-mono">publicMetadata.role</code>)
        </p>
      </div>

      <div className="flex items-center justify-between rounded-lg border border-stone-200 bg-white p-4 text-sm text-stone-800">
        <div>
          {user ? (
            <>
              Logged in as <strong>{user.name}</strong> (<code className="font-mono text-xs">{user.role}</code>)
              <div className="mt-0.5 text-xs text-stone-500">Clerk ID: {user.clerkId}</div>
            </>
          ) : (
            'Not logged in'
          )}
        </div>
        {user ? (
          <SignOutButton>
            <Button size="sm" variant="danger">Sign out</Button>
          </SignOutButton>
        ) : (
          <SignInButton mode="modal">
            <Button size="sm">Sign in with Clerk</Button>
          </SignInButton>
        )}
      </div>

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
