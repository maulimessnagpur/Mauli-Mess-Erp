import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import BrandLogo from '../components/BrandLogo'
import { APP_ICONS } from '../config/icons'
import AccountMenu from '../components/AccountMenu'
import useAuth from '../hooks/useAuth'
import useErp from '../hooks/useErp'
import { ROLE_HOME } from '../config/roles'
import PureVegBadge from '../components/PureVegBadge'
import Button from '../components/ui/Button'
import api from '../api/axios'

const SECTIONS = [
    {
        heading: 'Meal Service',
        items: [
            { to: '/', label: 'Overview', icon: APP_ICONS.publicNav.overview, end: true },
            { to: '/plans', label: 'Monthly Plans', icon: APP_ICONS.publicNav.plans },
            { to: '/menu', label: 'Weekly Menu', icon: APP_ICONS.publicNav.menu },
            { to: '/areas', label: 'Nagpur Zones', icon: APP_ICONS.publicNav.areas },
        ],
    },
    {
        heading: 'Kitchen & Info',
        items: [
            { to: '/about', label: 'About Kitchen', icon: APP_ICONS.publicNav.about },
            { to: '/contact', label: 'Contact Desk', icon: APP_ICONS.publicNav.contact },
            { to: '/faq', label: 'Help & FAQ', icon: APP_ICONS.publicNav.faq },
            { to: '/terms', label: 'Terms of Service', icon: APP_ICONS.publicNav.terms },
        ],
    },
]

const MenuIcon = APP_ICONS.menu
const CloseIcon = APP_ICONS.close
const EstimatorIcon = APP_ICONS.publicNav.estimator
const PortalIcon = APP_ICONS.publicNav.portal
const WhatsAppIcon = APP_ICONS.contact.whatsapp
const PhoneIcon = APP_ICONS.contact.phone

export default function PublicLayout() {
    const navigate = useNavigate()
    const [sidebarOpen, setSidebarOpen] = useState(false)
    const { user, isLoggedIn } = useAuth()
    const { settings, plans, activeDeliveryZones } = useErp()

    useEffect(() => {
        api.get('/health', { baseURL: (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(/\/api\/v1\/?$/, '') }).catch(() => {})
    }, [])

    const [estSlots, setEstSlots] = useState('both')
    const [estSchedule, setEstSchedule] = useState('mon_sat')
    const [estZoneName, setEstZoneName] = useState('')

    const whatsappDigits = (settings.whatsappNumber || settings.supportPhone || '').replace(/\D/g, '')
    const callHref = settings.supportPhone
        ? `tel:${settings.supportPhone.replace(/\s+/g, '')}`
        : whatsappDigits
          ? `tel:+${whatsappDigits}`
          : '/contact'
    const portalPath = ROLE_HOME[user?.role] || '/account'

    const matchedPlan = useMemo(() => {
        const slotMatch = (p) => {
            if (estSlots === 'both') return p.slots.includes('lunch') && p.slots.includes('dinner')
            if (estSlots === 'lunch') return p.slots.length === 1 && p.slots[0] === 'lunch'
            return p.slots.length === 1 && p.slots[0] === 'dinner'
        }
        return (
            plans.find((p) => slotMatch(p) && p.schedule === estSchedule) ||
            plans.find((p) => slotMatch(p)) ||
            plans[0]
        )
    }, [plans, estSlots, estSchedule])

    const zoneOptions = activeDeliveryZones || []
    const selectedZone = useMemo(
        () => zoneOptions.find((z) => z.name === estZoneName) || zoneOptions[0],
        [zoneOptions, estZoneName]
    )

    const navLinkClass = ({ isActive }) =>
        `group flex items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${isActive
            ? 'bg-brand-600 text-white shadow-xs'
            : 'text-stone-700 hover:bg-[#f3efe7] hover:text-stone-900'
        }`

    return (
        <div className="flex min-h-screen flex-col bg-[#faf8f4] text-stone-900">
            {/* Clean Top Navbar — Hamburger + Brand on Left, Auth Actions on Right */}
            <header className="sticky top-0 z-30 border-b border-[#e7e2da] bg-white/95 backdrop-blur-md">
                <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6 sm:py-3">
                    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
                        <button
                            type="button"
                            onClick={() => setSidebarOpen((v) => !v)}
                            aria-label="Open menu sidebar"
                            aria-expanded={sidebarOpen}
                            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-700 transition-colors hover:border-brand-500 hover:bg-brand-50 hover:text-brand-700"
                        >
                            <MenuIcon className="h-5 w-5" />
                        </button>

                        <Link to="/" className="flex min-w-0 items-center gap-2 sm:gap-2.5">
                            <BrandLogo wrapperClass="h-9 w-9 shrink-0 rounded-xl sm:h-11 sm:w-11" />
                            <div className="min-w-0 leading-tight">
                                <span className="block truncate text-sm font-bold tracking-tight text-stone-900 sm:text-base">
                                    Mauli Mess
                                </span>
                                <span className="hidden truncate text-[11px] font-medium text-emerald-700 min-[380px]:block">
                                    Pure Veg Kitchen · Nagpur
                                </span>
                            </div>
                        </Link>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
                        <PureVegBadge className="hidden sm:inline-flex" />

                        <button
                            type="button"
                            onClick={() => setSidebarOpen(true)}
                            className="hidden items-center gap-1.5 rounded-lg border border-stone-200 bg-[#faf8f4] px-3 py-1.5 text-xs font-semibold text-stone-700 transition-colors hover:border-brand-500 hover:text-brand-700 md:inline-flex"
                        >
                            <EstimatorIcon className="h-3.5 w-3.5 text-spice-500" />
                            Plan Estimator
                        </button>

                        {isLoggedIn ? (
                            <>
                                <Link
                                    to={portalPath}
                                    className="whitespace-nowrap rounded-lg bg-brand-600 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-brand-700 sm:px-3.5 sm:py-2"
                                >
                                    Open Portal
                                </Link>
                                <AccountMenu />
                            </>
                        ) : (
                            <>
                                <Link
                                    to="/login"
                                    className="whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 sm:px-3 sm:py-2"
                                >
                                    Sign in
                                </Link>
                                <Link
                                    to="/register"
                                    className="whitespace-nowrap rounded-lg bg-spice-500 px-2.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-spice-600 sm:px-3.5 sm:py-2"
                                >
                                    Start Tiffin
                                </Link>
                            </>
                        )}
                    </div>
                </div>
            </header>

            {/* Hamburger Slide-Over Sidebar with Quick Plan Estimator */}
            <AnimatePresence>
                {sidebarOpen && (
                    <div className="fixed inset-0 z-50 flex">
                        <motion.div
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.2 }}
                            onClick={() => setSidebarOpen(false)}
                            className="fixed inset-0 bg-stone-950/45 backdrop-blur-[2px]"
                            aria-hidden="true"
                        />

                        <motion.aside
                            initial={{ x: -340 }}
                            animate={{ x: 0 }}
                            exit={{ x: -340 }}
                            transition={{ type: 'spring', stiffness: 340, damping: 34 }}
                            className="relative z-10 flex h-full w-80 max-w-[88vw] flex-col border-r border-[#e7e2da] bg-white shadow-2xl"
                        >
                            {/* Sidebar Header */}
                            <div className="flex items-center justify-between border-b border-[#e7e2da] px-4 py-4">
                                <div className="flex items-center gap-2.5">
                                    <BrandLogo wrapperClass="h-10 w-10 rounded-lg" />
                                    <div className="leading-tight">
                                        <span className="block text-sm font-bold text-stone-900">Mauli Mess</span>
                                        <span className="block text-[11px] text-emerald-700">100% Pure Veg · Nagpur</span>
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setSidebarOpen(false)}
                                    aria-label="Close sidebar"
                                    className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
                                >
                                    <CloseIcon className="h-4 w-4" />
                                </button>
                            </div>

                            {/* Scrollable Navigation + Quick Plan Estimator */}
                            <div className="flex-1 space-y-5 overflow-y-auto px-4 py-4">
                                {SECTIONS.map((section) => (
                                    <div key={section.heading}>
                                        <div className="mb-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                                            {section.heading}
                                        </div>
                                        <nav className="space-y-1">
                                            {section.items.map((item) => {
                                                const Icon = item.icon
                                                const badgeValue = item.to === '/areas' ? String(activeDeliveryZones.length) : item.badge
                                                return (
                                                    <NavLink
                                                        key={item.to}
                                                        to={item.to}
                                                        end={item.end}
                                                        onClick={() => setSidebarOpen(false)}
                                                        className={navLinkClass}
                                                    >
                                                        {({ isActive }) => (
                                                            <>
                                                                <span className="flex items-center gap-2.5">
                                                                    <Icon
                                                                        className={`h-4 w-4 ${isActive ? 'text-white' : 'text-stone-400 group-hover:text-brand-600'
                                                                            }`}
                                                                    />
                                                                    <span>{item.label}</span>
                                                                </span>
                                                                {badgeValue && (
                                                                    <span
                                                                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${isActive
                                                                            ? 'bg-white/20 text-white'
                                                                            : 'bg-[#f3efe7] text-stone-600'
                                                                            }`}
                                                                    >
                                                                        {badgeValue}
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

                                {/* Quick Plan Estimator inside Sidebar */}
                                <div className="rounded-xl border border-[#e7e2da] bg-[#faf8f4] p-3.5">
                                    <div className="flex items-center justify-between border-b border-[#e7e2da] pb-2.5">
                                        <div className="flex items-center gap-1.5">
                                            <EstimatorIcon className="h-4 w-4 text-spice-500" />
                                            <span className="text-xs font-bold text-stone-900">Quick Plan Estimator</span>
                                        </div>
                                        <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                                            Pure Veg
                                        </span>
                                    </div>

                                    <div className="mt-3 space-y-3">
                                        <div>
                                            <span className="mb-1 block text-[11px] font-semibold text-stone-500">
                                                Meal Slots
                                            </span>
                                            <div className="grid grid-cols-3 gap-1">
                                                {[
                                                    { id: 'both', label: 'L + D' },
                                                    { id: 'lunch', label: 'Lunch' },
                                                    { id: 'dinner', label: 'Dinner' },
                                                ].map((opt) => (
                                                    <button
                                                        key={opt.id}
                                                        type="button"
                                                        onClick={() => setEstSlots(opt.id)}
                                                        className={`rounded-md py-1.5 text-[11px] font-semibold transition-colors ${estSlots === opt.id
                                                            ? 'bg-brand-600 text-white'
                                                            : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                                                            }`}
                                                    >
                                                        {opt.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <div>
                                            <span className="mb-1 block text-[11px] font-semibold text-stone-500">
                                                Schedule
                                            </span>
                                            <div className="grid grid-cols-2 gap-1">
                                                {[
                                                    { id: 'mon_sat', label: 'Mon–Sat' },
                                                    { id: 'daily', label: 'All 7 Days' },
                                                ].map((opt) => (
                                                    <button
                                                        key={opt.id}
                                                        type="button"
                                                        onClick={() => setEstSchedule(opt.id)}
                                                        className={`rounded-md py-1.5 text-[11px] font-semibold transition-colors ${estSchedule === opt.id
                                                            ? 'bg-stone-900 text-white'
                                                            : 'border border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                                                            }`}
                                                    >
                                                        {opt.label}
                                                    </button>
                                                ))}
                                            </div>
                                        </div>

                                        <div>
                                            <label htmlFor="sidebar-zone" className="mb-1 block text-[11px] font-semibold text-stone-500">
                                                Nagpur Zone
                                            </label>
                                            <select
                                                id="sidebar-zone"
                                                value={selectedZone?.name || ''}
                                                onChange={(e) => setEstZoneName(e.target.value)}
                                                className="w-full rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-xs text-stone-900 focus:border-brand-500 focus:outline-none"
                                            >
                                                {zoneOptions.map((z) => (
                                                    <option key={z.id} value={z.name}>
                                                        {z.name} ({z.pincode})
                                                    </option>
                                                ))}
                                            </select>
                                        </div>

                                        <div className="rounded-lg border border-[#e7e2da] bg-white p-3">
                                            <div className="flex items-baseline justify-between">
                                                <div>
                                                    <p className="text-[11px] font-medium text-stone-500">{matchedPlan.name}</p>
                                                    <p className="text-lg font-bold tabular-nums text-stone-900">
                                                        ₹{matchedPlan.price.toLocaleString('en-IN')}
                                                        <span className="text-[11px] font-normal text-stone-500">
                                                            {' '}/ {matchedPlan.durationDays}d
                                                        </span>
                                                    </p>
                                                </div>
                                                <span className="text-[11px] font-medium text-brand-700">
                                                    {estSlots === 'dinner' ? selectedZone.etaDinner : selectedZone.etaLunch}
                                                </span>
                                            </div>

                                            <Button
                                                size="sm"
                                                variant="spice"
                                                className="mt-2.5 w-full"
                                                onClick={() => {
                                                    setSidebarOpen(false)
                                                    navigate(
                                                        isLoggedIn
                                                            ? `/account/membership?plan=${matchedPlan.id}`
                                                            : `/register?plan=${matchedPlan.id}&area=${encodeURIComponent(selectedZone.name)}`
                                                    )
                                                }}
                                            >
                                                Start in {selectedZone.name}
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Sidebar Footer */}
                            <div className="border-t border-[#e7e2da] p-4">
                                {isLoggedIn ? (
                                    <Link
                                        to={portalPath}
                                        onClick={() => setSidebarOpen(false)}
                                        className="flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-700"
                                    >
                                        <PortalIcon className="h-4 w-4" />
                                        Open My Portal
                                    </Link>
                                ) : (
                                    <div className="grid grid-cols-2 gap-2">
                                        <Link
                                            to="/login"
                                            onClick={() => setSidebarOpen(false)}
                                            className="rounded-lg border border-stone-300 bg-white py-2 text-center text-xs font-semibold text-stone-700 hover:bg-stone-50"
                                        >
                                            Sign in
                                        </Link>
                                        <Link
                                            to="/register"
                                            onClick={() => setSidebarOpen(false)}
                                            className="rounded-lg bg-brand-600 py-2 text-center text-xs font-semibold text-white hover:bg-brand-700"
                                        >
                                            Register
                                        </Link>
                                    </div>
                                )}
                            </div>
                        </motion.aside>
                    </div>
                )}
            </AnimatePresence>

            <main className="flex-1">
                <Outlet />
            </main>

            <footer className="border-t border-[#e7e2da] bg-white">
                <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 pb-20 pt-6 text-xs text-stone-600 sm:flex-row sm:items-center sm:justify-between sm:px-6 sm:pb-16">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-stone-900">Mauli Mess · {settings.kitchenHubLabel || 'Dharampeth, Nagpur'}</span>
                        <span className="text-stone-300">|</span>
                        <span>100% Pure Veg Lunch &amp; Dinner Tiffin Service across {activeDeliveryZones.length} Nagpur Zones</span>
                    </div>
                    <div className="flex flex-wrap gap-4">
                        <Link to="/plans" className="hover:text-brand-700">Plans</Link>
                        <Link to="/areas" className="hover:text-brand-700">Nagpur Zones</Link>
                        <Link to="/faq" className="hover:text-brand-700">FAQ</Link>
                        <Link to="/terms" className="hover:text-brand-700">Terms</Link>
                    </div>
                </div>
            </footer>

            {/* Floating WhatsApp & Call */}
            <div className="fixed bottom-4 right-4 z-20 flex flex-col items-end gap-2 sm:bottom-5 sm:right-5 sm:flex-row sm:items-center">
                {whatsappDigits ? (
                    <a
                        href={`https://wa.me/${whatsappDigits}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white shadow-md hover:bg-brand-700"
                    >
                        <WhatsAppIcon className="h-3.5 w-3.5" />
                        WhatsApp
                    </a>
                ) : (
                    <Link
                        to="/contact"
                        className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-3.5 py-2 text-xs font-semibold text-white shadow-md hover:bg-brand-700"
                    >
                        <WhatsAppIcon className="h-3.5 w-3.5" />
                        WhatsApp
                    </Link>
                )}
                {callHref.startsWith('tel:') ? (
                    <a
                        href={callHref}
                        className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 shadow-md hover:bg-stone-50"
                    >
                        <PhoneIcon className="h-3.5 w-3.5" />
                        Call
                    </a>
                ) : (
                    <Link
                        to="/contact"
                        className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-800 shadow-md hover:bg-stone-50"
                    >
                        <PhoneIcon className="h-3.5 w-3.5" />
                        Call
                    </Link>
                )}
            </div>
        </div>
    )
}