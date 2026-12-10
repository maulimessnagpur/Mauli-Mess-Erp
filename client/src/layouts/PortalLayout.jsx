import { useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { Bell, LogOut, Menu, Plus, UtensilsCrossed, X } from 'lucide-react'
import { UserButton } from '@clerk/clerk-react'
import useAuth from '../hooks/useAuth'
import useErp from '../hooks/useErp'

export default function PortalLayout({ title, sections, quickAction }) {
    const [open, setOpen] = useState(false)
    const [notifOpen, setNotifOpen] = useState(false)
    const navigate = useNavigate()
    const { user, isClerkEnabled, logout } = useAuth()
    const { notifications, getCustomerForUser, markNotificationsRead } = useErp()

    const currentCustomer = user?.role === 'customer' ? getCustomerForUser(user) : null
    const visibleNotifications = notifications.filter((n) =>
        user?.role === 'customer'
            ? n.targetRole === 'customer' && n.customerId === currentCustomer?.id
            : n.targetRole === 'admin'
    )
    const unreadCount = visibleNotifications.filter((n) => !n.read).length

    const linkClass = ({ isActive }) =>
        `group flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${isActive
            ? 'bg-brand-600 text-white shadow-xs'
            : 'text-stone-700 hover:bg-[#f3efe7] hover:text-stone-900'
        }`

    const handleLogout = async () => {
        await logout()
        navigate('/login')
    }

    const sidebarBody = (
        <div className="flex h-full flex-col">
            <Link
                to="/"
                className="flex items-center gap-2.5 border-b border-[#e7e2da] px-4 py-4"
            >
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-white">
                    <UtensilsCrossed className="h-4.5 w-4.5" />
                </span>
                <div className="leading-tight">
                    <span className="block text-sm font-bold text-stone-900">{title}</span>
                    <span className="block text-[11px] text-emerald-700">Pure Veg · Nagpur</span>
                </div>
            </Link>

            <div className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
                {sections.map((section) => (
                    <div key={section.heading}>
                        <div className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                            {section.heading}
                        </div>
                        <nav className="space-y-1">
                            {section.items.map((link) => {
                                const Icon = link.icon
                                return (
                                    <NavLink
                                        key={link.to}
                                        to={link.to}
                                        end={link.end}
                                        className={linkClass}
                                        onClick={() => setOpen(false)}
                                    >
                                        {({ isActive }) => (
                                            <>
                                                <span className="flex items-center gap-2.5">
                                                    {Icon && (
                                                        <Icon
                                                            className={`h-4 w-4 ${isActive ? 'text-white' : 'text-stone-400 group-hover:text-brand-600'
                                                                }`}
                                                        />
                                                    )}
                                                    <span>{link.label}</span>
                                                </span>
                                                {link.badge > 0 && (
                                                    <span
                                                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${isActive
                                                            ? 'bg-white/20 text-white'
                                                            : 'bg-spice-100 text-spice-700'
                                                            }`}
                                                    >
                                                        {link.badge}
                                                    </span>
                                                )}
                                            </>
                                        )}
                                    </NavLink>
                                )
                            })}
                        </nav>
                    </div>
                ))}
            </div>

            <div className="space-y-2.5 border-t border-[#e7e2da] p-3">
                {quickAction && (
                    <Link
                        to={quickAction.to}
                        onClick={() => setOpen(false)}
                        className="flex items-center justify-center gap-1.5 rounded-lg bg-spice-500 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-spice-600"
                    >
                        <Plus className="h-3.5 w-3.5" />
                        {quickAction.label}
                    </Link>
                )}

                <div className="px-1 text-xs">
                    <div className="font-semibold text-stone-900">{user?.name}</div>
                    <div className="capitalize text-stone-500">{user?.role?.replace('_', ' ')}</div>
                </div>
            </div>
        </div>
    )

    return (
        <div className="min-h-screen bg-[#faf8f4] text-stone-900 lg:flex">
            <aside className="hidden w-64 shrink-0 border-r border-[#e7e2da] bg-white lg:sticky lg:top-0 lg:block lg:h-screen">
                {sidebarBody}
            </aside>

            {open && (
                <div className="fixed inset-0 z-40 lg:hidden">
                    <div
                        className="absolute inset-0 bg-stone-900/40"
                        onClick={() => setOpen(false)}
                        aria-hidden="true"
                    />
                    <aside className="relative h-full w-64 bg-white shadow-xl">
                        <button
                            type="button"
                            onClick={() => setOpen(false)}
                            aria-label="Close menu"
                            className="absolute right-3 top-3 rounded-lg p-1 text-stone-500 hover:bg-stone-100"
                        >
                            <X className="h-4 w-4" />
                        </button>
                        {sidebarBody}
                    </aside>
                </div>
            )}

            <div className="flex min-w-0 flex-1 flex-col">
                <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#e7e2da] bg-white/95 px-4 py-3 backdrop-blur-sm sm:px-6">
                    <div className="flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setOpen(true)}
                            aria-label="Open menu"
                            className="rounded-lg border border-stone-200 p-1.5 text-stone-700 hover:bg-stone-100 lg:hidden"
                        >
                            <Menu className="h-5 w-5" />
                        </button>
                        <Link to="/" className="text-xs font-semibold text-stone-500 hover:text-brand-700">
                            ← Mauli Mess Public Site
                        </Link>
                    </div>

                    <div className="relative flex items-center gap-3">
                        <button
                            type="button"
                            onClick={() => setNotifOpen((v) => !v)}
                            aria-label="Notifications"
                            className="relative rounded-lg border border-stone-200 bg-white p-2 text-stone-600 hover:bg-stone-50"
                        >
                            <Bell className="h-4 w-4" />
                            {unreadCount > 0 && (
                                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-spice-500 px-1 text-[10px] font-bold text-white">
                                    {unreadCount}
                                </span>
                            )}
                        </button>

                        {notifOpen && (
                            <div className="absolute right-0 top-12 z-30 w-80 rounded-xl border border-stone-200 bg-white p-3 shadow-lg">
                                <div className="mb-2 flex items-center justify-between border-b border-stone-100 pb-2">
                                    <span className="text-xs font-semibold text-stone-900">Notifications</span>
                                    <button
                                        type="button"
                                        onClick={() => markNotificationsRead(user?.role, currentCustomer?.id)}
                                        className="text-xs font-medium text-brand-700 hover:underline"
                                    >
                                        Mark all read
                                    </button>
                                </div>
                                {visibleNotifications.length === 0 ? (
                                    <p className="py-4 text-center text-xs text-stone-500">All caught up.</p>
                                ) : (
                                    <ul className="max-h-64 space-y-2 overflow-y-auto">
                                        {visibleNotifications.slice(0, 6).map((n) => (
                                            <li
                                                key={n.id}
                                                className={`rounded-lg p-2.5 text-xs ${n.read ? 'bg-[#faf8f4] text-stone-600' : 'bg-brand-50 text-stone-900'
                                                    }`}
                                            >
                                                <div className="font-semibold">{n.title}</div>
                                                <p className="mt-0.5 text-stone-600">{n.message}</p>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        )}

                        {isClerkEnabled ? (
                            <UserButton />
                        ) : (
                            <button
                                type="button"
                                onClick={handleLogout}
                                className="inline-flex items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                            >
                                <LogOut className="h-3.5 w-3.5" />
                                Sign out
                            </button>
                        )}
                    </div>
                </header>

                <main className="flex-1 p-4 sm:p-6">
                    <div className="mx-auto max-w-6xl">
                        <Outlet />
                    </div>
                </main>
            </div>
        </div>
    )
}
