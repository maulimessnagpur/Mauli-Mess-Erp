import { Link, Outlet, useNavigate } from 'react-router-dom'
import AccountMenu from '../components/AccountMenu'
import useAuth from '../hooks/useAuth'
import { APP_ICONS } from '../config/icons'

export default function DeliveryLayout() {
  const navigate = useNavigate()
  const { user, switchRole, allowedRoles = ['customer'] } = useAuth()
  const HeaderIcon = APP_ICONS.delivery.header

  return (
    <div className="min-h-screen bg-[#f8f7f4]">
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-brand-700 text-white">
        <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <HeaderIcon className="h-5 w-5 text-brand-100" />
            <div>
              <span className="block text-sm font-semibold">Nagpur Delivery Console</span>
              <span className="block text-[11px] text-brand-100">
                {user?.name || 'Delivery Rider'} · Lunch &amp; Dinner
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {allowedRoles.includes('customer') && (
              <button
                type="button"
                onClick={() => { switchRole?.('customer'); navigate('/account/profile') }}
                className="rounded-md bg-white/10 px-2 py-1.5 text-xs font-medium text-white hover:bg-white/20"
              >
                Profile
              </button>
            )}
            {allowedRoles.includes('admin') && (
              <button
                type="button"
                onClick={() => { switchRole?.('admin'); navigate('/admin') }}
                className="rounded-md bg-white/10 px-2 py-1.5 text-xs font-medium text-white hover:bg-white/20"
              >
                Admin
              </button>
            )}
            {allowedRoles.includes('super_admin') && (
              <button
                type="button"
                onClick={() => { switchRole?.('super_admin'); navigate('/admin/owner-payments') }}
                className="rounded-md bg-amber-400/20 px-2 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-400/30"
              >
                Super Admin
              </button>
            )}
            <Link
              to="/"
              className="rounded-md bg-white/10 px-2 py-1.5 text-xs font-medium text-white hover:bg-white/20"
            >
              Site
            </Link>
            <AccountMenu />
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-2xl p-4">
        <Outlet />
      </main>
    </div>
  )
}
