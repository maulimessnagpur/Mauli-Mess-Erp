import { Link, Outlet, useNavigate } from 'react-router-dom'
import { LogOut, Truck } from 'lucide-react'
import { UserButton } from '@clerk/clerk-react'
import useAuth from '../hooks/useAuth'

export default function DeliveryLayout() {
  const { user, isClerkEnabled, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = async () => {
    await logout()
    navigate('/login')
  }

  return (
    <div className="min-h-screen bg-[#f8f7f4]">
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-brand-700 text-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Truck className="h-5 w-5 text-brand-100" />
            <div>
              <span className="block text-sm font-semibold">Nagpur Delivery Console</span>
              <span className="block text-[11px] text-brand-100">
                {user?.name || 'Delivery Rider'} · Lunch &amp; Dinner
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="rounded-md bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/20"
            >
              Site
            </Link>
            {isClerkEnabled ? (
              <UserButton />
            ) : (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/20"
              >
                <LogOut className="h-3.5 w-3.5" />
                Out
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-2xl p-4">
        <Outlet />
      </main>
    </div>
  )
}
