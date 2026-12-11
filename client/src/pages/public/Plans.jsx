import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Check, Info } from 'lucide-react'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import PureVegBadge from '../../components/PureVegBadge'
import useAuth from '../../hooks/useAuth'
import useErp from '../../hooks/useErp'

export default function Plans() {
  const navigate = useNavigate()
  const { isLoggedIn } = useAuth()
  const { plans, settings } = useErp()

  const [slotFilter, setSlotFilter] = useState('all') // all | both | lunch | dinner
  const [scheduleFilter, setScheduleFilter] = useState('all') // all | daily | mon_sat

  const filteredPlans = useMemo(() => {
    return plans.filter((p) => {
      if (!p.active) return false
      if (slotFilter === 'both' && !(p.slots.includes('lunch') && p.slots.includes('dinner'))) return false
      if (slotFilter === 'lunch' && !(p.slots.length === 1 && p.slots[0] === 'lunch')) return false
      if (slotFilter === 'dinner' && !(p.slots.length === 1 && p.slots[0] === 'dinner')) return false
      if (scheduleFilter !== 'all' && p.schedule !== scheduleFilter) return false
      return true
    })
  }, [plans, slotFilter, scheduleFilter])

  const handleChoose = (plan) => {
    if (isLoggedIn) {
      navigate(`/account/membership?plan=${plan.id}`)
    } else {
      navigate(`/register?plan=${plan.id}`)
    }
  }

  const estimatePerTiffin = (plan) => {
    const activeDays = plan.schedule === 'daily' ? plan.durationDays : Math.round((plan.durationDays * 6) / 7)
    const mealsPerDay = plan.slots.length
    return Math.round(plan.price / (activeDays * mealsPerDay))
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-6 md:flex-row md:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-brand-700">
              Nagpur Tiffin Subscriptions
            </span>
            <PureVegBadge />
          </div>
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-stone-900">
            Pure-Veg Lunch &amp; Dinner Plans
          </h1>
          <p className="mt-1.5 text-sm text-stone-600">
            Freshly prepared Lunch ({settings.lunchWindow}) and Dinner ({settings.dinnerWindow}) subscriptions across Nagpur.
          </p>
        </div>

        <div className="rounded-lg border border-stone-200 bg-white px-4 py-2.5 text-xs text-stone-600">
          Extra guest tiffin: <span className="font-semibold text-stone-900">₹{settings.extraTiffinPrice} / meal</span>
        </div>
      </div>

      {/* Filters */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5 rounded-lg border border-stone-200 bg-white p-1">
          {[
            { id: 'all', label: 'All Plans' },
            { id: 'both', label: 'Lunch + Dinner' },
            { id: 'lunch', label: 'Lunch Only' },
            { id: 'dinner', label: 'Dinner Only' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSlotFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                slotFilter === tab.id
                  ? 'bg-brand-600 text-white'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex gap-1.5 rounded-lg border border-stone-200 bg-white p-1">
          {[
            { id: 'all', label: 'All Schedules' },
            { id: 'mon_sat', label: 'Mon–Sat' },
            { id: 'daily', label: 'Daily (7 Days)' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setScheduleFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                scheduleFilter === tab.id
                  ? 'bg-stone-900 text-white'
                  : 'text-stone-600 hover:bg-stone-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Plans Grid */}
      <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {filteredPlans.map((plan) => (
          <div
            key={plan.id}
            className={`flex flex-col justify-between rounded-2xl border bg-white p-6 ${
              plan.popular ? 'border-brand-600 ring-1 ring-brand-600' : 'border-stone-200'
            }`}
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-stone-900">{plan.name}</h2>
                {plan.popular && <Badge status="active">{plan.badgeText || 'Most Popular'}</Badge>}
              </div>
              <p className="mt-2 text-sm text-stone-600">{plan.description}</p>

              <div className="mt-5 flex items-baseline gap-2">
                <span className="text-3xl font-bold tabular-nums text-stone-900">
                  ₹{plan.price.toLocaleString('en-IN')}
                </span>
                <span className="text-xs text-stone-500">
                  / {plan.durationDays} days (~₹{estimatePerTiffin(plan)} per tiffin)
                </span>
              </div>

              <ul className="mt-5 space-y-2 border-t border-stone-100 pt-4 text-sm text-stone-700">
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-brand-600" />
                  Slots: {plan.slots.map((s) => (s === 'lunch' ? 'Lunch' : 'Dinner')).join(' + ')}
                </li>
                <li className="flex items-center gap-2">
                  <Check className="h-4 w-4 shrink-0 text-brand-600" />
                  Schedule: {plan.schedule === 'daily' ? 'Monday to Sunday' : 'Monday to Saturday'}
                </li>
                {(Array.isArray(plan.features) && plan.features.length > 0
                  ? plan.features
                  : ['Skip / pause requests supported']
                ).map((feat, idx) => (
                  <li key={idx} className="flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-brand-600" />
                    {feat}
                  </li>
                ))}
              </ul>
            </div>

            <Button
              onClick={() => handleChoose(plan)}
              variant={plan.popular ? 'primary' : 'secondary'}
              className="mt-6 w-full"
            >
              {isLoggedIn ? 'Select This Plan' : 'Subscribe via Registration'}
            </Button>
          </div>
        ))}
      </div>

      {/* Policy Note */}
      <div className="mt-10 flex items-start gap-3 rounded-xl border border-stone-200 bg-white p-5 text-sm text-stone-600">
        <Info className="mt-0.5 h-5 w-5 shrink-0 text-brand-700" />
        <div className="space-y-1">
          <p className="font-semibold text-stone-900">Membership &amp; UPI Payment Policy</p>
          <p>
            Payments are made directly to Mauli Mess Nagpur’s UPI QR (<code className="font-mono text-xs">{settings.upiId}</code>) and verified by our admin team after UTR submission. Approved skips follow the active policy ({settings.skipDayPolicy.replace(/_/g, ' ')}).
          </p>
        </div>
      </div>
    </div>
  )
}
