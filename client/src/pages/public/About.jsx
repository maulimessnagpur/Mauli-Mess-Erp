import { Link } from 'react-router-dom'
import { Award, Clock, HeartHandshake, MapPin, ShieldCheck, Truck } from 'lucide-react'
import Button from '../../components/ui/Button'
import PureVegBadge from '../../components/PureVegBadge'
import useErp from '../../hooks/useErp'

export default function About() {
  const { settings, activeDeliveryZones } = useErp()
  const kitchenHub = settings.kitchenHubLabel || 'Dharampeth, Nagpur'
  const kitchenShort = kitchenHub.split(',')[0].trim() || 'Dharampeth'

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <section className="border-b border-stone-200 pb-8">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold uppercase tracking-wider text-brand-700">
            {kitchenHub} · Est. 2021
          </span>
          <PureVegBadge />
        </div>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-stone-900">
          About Mauli Mess
        </h1>
        <p className="mt-3 max-w-3xl text-base leading-relaxed text-stone-600">
          Mauli Mess is a 100% pure-vegetarian kitchen in {kitchenShort} preparing fresh, homestyle Vidarbha and Maharashtrian Lunch and Dinner tiffins for students, coaching hubs, offices, and residential pockets across Nagpur.
        </p>
      </section>

      <section className="mt-8 grid gap-6 md:grid-cols-2">
        <div className="rounded-xl border border-stone-200 bg-white p-6">
          <h2 className="text-lg font-bold text-stone-900">Our Kitchen Philosophy</h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">
            We dedicate 100% of our kitchen operations to two wholesome daily meals: Lunch ({settings.lunchWindow}) and Dinner ({settings.dinnerWindow}).
          </p>
          <p className="mt-3 text-sm leading-relaxed text-stone-600">
            Every morning begins with handpicked vegetables from Kalamna &amp; Cotton Market, freshly ground masalas, and standardized packing so your tiffin tastes like home—never greasy restaurant takeout.
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-6">
          <h2 className="text-lg font-bold text-stone-900">Transparent ERP Operations</h2>
          <p className="mt-2 text-sm leading-relaxed text-stone-600">
            Subscribers track their active cycle, skip or pause meals ahead of cutoff, order extra guest tiffins, and verify UPI payments directly in our customer portal—eliminating WhatsApp confusion and billing disputes.
          </p>
          <div className="mt-4 flex flex-wrap gap-3 text-xs font-medium text-stone-700">
            <span className="rounded-md bg-stone-100 px-2.5 py-1">{activeDeliveryZones.length} Nagpur Zones</span>
            <span className="rounded-md bg-stone-100 px-2.5 py-1">OpenStreetMap Pinning</span>
            <span className="rounded-md bg-stone-100 px-2.5 py-1">Direct UPI Verification</span>
          </div>
        </div>
      </section>

      <section className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { icon: ShieldCheck, title: 'Daily Hygiene', desc: 'Sanitized prep counters and leak-proof thermal containers.' },
          { icon: Clock, title: 'Reliable Windows', desc: 'Dispatched strictly in Lunch and Dinner route batches.' },
          { icon: Truck, title: 'Zone Coverage', desc: 'Organized Nagpur delivery routes covering 22 localities.' },
          { icon: HeartHandshake, title: 'Fair Policies', desc: 'Clear skip-day extension and transparent billing records.' },
        ].map((item) => {
          const Icon = item.icon
          return (
            <div key={item.title} className="rounded-xl border border-stone-200 bg-white p-5">
              <Icon className="h-5 w-5 text-brand-700" />
              <h3 className="mt-3 text-sm font-bold text-stone-900">{item.title}</h3>
              <p className="mt-1 text-xs leading-relaxed text-stone-600">{item.desc}</p>
            </div>
          )
        })}
      </section>

      <section className="mt-10 flex flex-col justify-between gap-6 rounded-2xl border border-brand-200 bg-brand-50/70 p-6 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
            <MapPin className="h-4 w-4 text-brand-700" />
            {settings.kitchenAddress || 'Khare Town, Dharampeth, Nagpur 440010'}
          </div>
          <p className="text-xs text-stone-600">
            Phone: {settings.supportPhone} · Mon–Sun Kitchen Dispatch
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link to="/plans">
            <Button>
              <Award className="h-4 w-4" />
              View Plans
            </Button>
          </Link>
          <Link to="/contact">
            <Button variant="secondary">Contact Kitchen</Button>
          </Link>
        </div>
      </section>
    </div>
  )
}
