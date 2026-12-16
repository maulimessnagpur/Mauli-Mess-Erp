import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ChevronDown, LayoutDashboard, LogOut, UserCircle2 } from 'lucide-react'
import useAuth from '../hooks/useAuth'

const ROLE_LABELS = {
  super_admin: 'Owner / Super Admin',
  admin: 'Admin',
  manager: 'Manager',
  delivery: 'Delivery Partner',
  customer: 'Member',
}

export default function AccountMenu() {
  const { user, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const menuRef = useRef(null)
  const navigate = useNavigate()

  useEffect(() => {
    const onDocClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [])

  if (!user) return null

  const initials = (user.name || 'M')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('')

  const portalPath =
    user.role === 'delivery'
      ? '/delivery'
      : ['super_admin', 'admin', 'manager'].includes(user.role)
        ? '/admin'
        : '/account'

  const handleSignOut = async () => {
    setOpen(false)
    await logout()
    navigate('/', { replace: true })
  }

  return (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Account menu"
        className="flex items-center gap-2 rounded-full border border-stone-200 bg-white py-1 pl-1 pr-2.5 text-xs font-semibold text-stone-800 shadow-2xs transition hover:bg-stone-50"
      >
        {user.avatar ? (
          <img
            src={user.avatar}
            alt={user.name}
            className="h-7 w-7 rounded-full object-cover"
          />
        ) : (
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand-600 text-[11px] font-bold text-white">
            {initials}
          </span>
        )}
        <span className="hidden max-w-[110px] truncate sm:inline">{user.name}</span>
        <ChevronDown className="h-3.5 w-3.5 text-stone-400" />
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-60 rounded-2xl border border-stone-200 bg-white p-2 shadow-lg">
          <div className="border-b border-stone-100 px-3 py-2.5">
            <div className="truncate text-xs font-bold text-stone-900">{user.name}</div>
            {user.email && (
              <div className="mt-0.5 truncate text-[11px] text-stone-500">{user.email}</div>
            )}
            <span className="mt-1.5 inline-block rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-semibold text-brand-700">
              {ROLE_LABELS[user.role] || 'Member'}
            </span>
          </div>

          <div className="py-1">
            <Link
              to={portalPath}
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50"
            >
              <LayoutDashboard className="h-3.5 w-3.5 text-brand-600" />
              Open Portal
            </Link>
            {user.role === 'customer' && (
              <Link
                to="/account/profile"
                onClick={() => setOpen(false)}
                className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50"
              >
                <UserCircle2 className="h-3.5 w-3.5 text-stone-500" />
                My Profile
              </Link>
            )}
          </div>

          <div className="border-t border-stone-100 pt-1">
            <button
              type="button"
              onClick={handleSignOut}
              className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
