import { Link } from 'react-router-dom'
import { BellRing, Calendar, CheckCircle2, CreditCard, MapPin, MessageSquarePlus, Truck, Utensils } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import useAuth from '../../hooks/useAuth'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'

export default function CustomerHome() {
  const { user } = useAuth()
  const {
    settings,
    plans,
    deliveries,
    requests,
    today,
    getCustomerForUser,
    getDailyMealSheet,
    getKitchenPrepForecast,
    confirmOrSkipNudgedMeal,
  } = useErp()
  const { success } = useToast()

  const customer = getCustomerForUser(user)
  const plan = plans.find((p) => p.id === customer?.planId)
  const pendingAmount = Math.max(0, (customer?.monthlyCharges || 0) - (customer?.paidAmount || 0))
  const todaySheet = getDailyMealSheet(today).rows.find((r) => r.customerId === customer?.id)
  const myDeliveries = deliveries.filter((d) => d.customerId === customer?.id && d.date === today)
  const myPendingRequests = requests.filter((r) => r.customerId === customer?.id && r.status === 'pending')
  const kitchenShort = (settings?.kitchenHubLabel || 'Nagpur').split(',')[0].trim() || 'Nagpur'
  const lunchForecast = customer
    ? getKitchenPrepForecast(today, 'lunch').subscriberForecasts.find((s) => s.customerId === customer.id)
    : null
  const dinnerForecast = customer
    ? getKitchenPrepForecast(today, 'dinner').subscriberForecasts.find((s) => s.customerId === customer.id)
    : null
  const nudgeSlot =
    lunchForecast && (lunchForecast.riskTier === 'high_skip_risk' || lunchForecast.nudged) && !lunchForecast.confirmed
      ? 'lunch'
      : dinnerForecast && (dinnerForecast.riskTier === 'high_skip_risk' || dinnerForecast.nudged) && !dinnerForecast.confirmed
        ? 'dinner'
        : null

  if (!customer) return null

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Welcome, {customer.name}
          </h1>
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-stone-500">
            <MapPin className="h-3.5 w-3.5 text-brand-700" />
            {customer.area}, Nagpur · Lunch &amp; Dinner Portal
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {!plan ? (
            <Link to="/account/membership">
              <Button size="sm">Choose a Tiffin Plan</Button>
            </Link>
          ) : (
            <Link to="/account/requests">
              <Button variant="secondary" size="sm">
                Skip / Pause / Extra
              </Button>
            </Link>
          )}
          {pendingAmount > 0 && (
            <Link to="/account/pay">
              <Button size="sm">Pay Balance (₹{pendingAmount.toLocaleString('en-IN')})</Button>
            </Link>
          )}
        </div>
      </div>

      {nudgeSlot && (
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50/90 p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <p className="text-sm font-bold text-amber-950">
                Pre-Cutoff Check: Will you take today’s {nudgeSlot === 'lunch' ? 'Lunch' : 'Dinner'} tiffin?
              </p>
              <p className="text-xs text-amber-800">
                Confirm or skip in one tap before kitchen cutoff so our {kitchenShort} kitchen cooks fresh without food wastage.
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              size="sm"
              onClick={async () => {
                await confirmOrSkipNudgedMeal({
                  customerId: customer.id,
                  dateStr: today,
                  slot: nudgeSlot,
                  action: 'confirm',
                })
                success(`Locked in today's ${nudgeSlot} tiffin!`)
              }}
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Yes, Deliver Tiffin
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={async () => {
                await confirmOrSkipNudgedMeal({
                  customerId: customer.id,
                  dateStr: today,
                  slot: nudgeSlot,
                  action: 'skip',
                })
                success(`Marked today's ${nudgeSlot} tiffin as Skipped.`)
              }}
            >
              Skip Today
            </Button>
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-stone-500">
            <span>Membership</span>
            <Badge status={customer.membershipStatus === 'pending_payment' && pendingAmount === 0 ? 'active' : customer.membershipStatus} />
          </div>
          <p className="mt-2 text-base font-bold text-stone-900">{plan?.name || 'No Plan Selected'}</p>
          <p className="mt-1 text-xs text-stone-500">
            {customer.endDate ? `Valid until ${customer.endDate}` : 'Select a plan to begin'}
          </p>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-stone-500">
            <span>Today’s Lunch</span>
            <Utensils className="h-4 w-4 text-brand-700" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-xl font-bold tabular-nums text-stone-900">
              {todaySheet?.lunchTotal || 0} tiffin
            </span>
            <Badge status={todaySheet?.lunchState === 'none' ? 'inactive' : todaySheet?.lunchState || 'active'} />
          </div>
          <p className="mt-1 text-xs text-stone-500">{settings?.lunchWindow || '12:30 PM – 2:30 PM'}</p>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-stone-500">
            <span>Today’s Dinner</span>
            <Utensils className="h-4 w-4 text-brand-700" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span className="text-xl font-bold tabular-nums text-stone-900">
              {todaySheet?.dinnerTotal || 0} tiffin
            </span>
            <Badge status={todaySheet?.dinnerState === 'none' ? 'inactive' : todaySheet?.dinnerState || 'active'} />
          </div>
          <p className="mt-1 text-xs text-stone-500">{settings?.dinnerWindow || '8:00 PM – 10:00 PM'}</p>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <div className="flex items-center justify-between text-xs font-medium text-stone-500">
            <span>Pending Balance</span>
            <CreditCard className="h-4 w-4 text-brand-700" />
          </div>
          <p className="mt-2 text-xl font-bold tabular-nums text-stone-900">
            ₹{pendingAmount.toLocaleString('en-IN')}
          </p>
          <p className="mt-1 text-xs text-stone-500">
            Paid ₹{customer.paidAmount.toLocaleString('en-IN')} of ₹{customer.monthlyCharges.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      {/* Live Today Deliveries & Requests */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-brand-700" />
              <h2 className="text-sm font-bold text-stone-900">Today’s Nagpur Dispatch</h2>
            </div>
            <span className="text-xs text-stone-500">{today}</span>
          </div>

          {myDeliveries.length === 0 ? (
            <p className="py-6 text-center text-sm text-stone-500">No deliveries scheduled for today.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {myDeliveries.map((del) => (
                <div
                  key={del.id}
                  className="flex items-center justify-between rounded-lg border border-stone-200 bg-stone-50 px-4 py-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold capitalize text-stone-900">
                        {del.slot} ({del.quantity} tiffin)
                      </span>
                      <Badge status={del.status} />
                    </div>
                    <p className="mt-0.5 text-xs text-stone-500">
                      {del.area} · Updated {del.updatedAt}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="flex items-center justify-between border-b border-stone-100 pb-3">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-brand-700" />
              <h2 className="text-sm font-bold text-stone-900">Pending Meal Requests</h2>
            </div>
            <Link to="/account/requests" className="text-xs font-medium text-brand-700 hover:underline">
              Manage all
            </Link>
          </div>

          {myPendingRequests.length === 0 ? (
            <div className="py-6 text-center text-sm text-stone-500">
              No pending skip, pause, or extra tiffin requests.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {myPendingRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex items-center justify-between rounded-lg border border-stone-200 bg-stone-50 px-4 py-3 text-sm"
                >
                  <div>
                    <span className="font-semibold capitalize text-stone-900">
                      {req.type} · {req.slot}
                    </span>
                    <p className="text-xs text-stone-500">
                      {req.startDate} · {req.reason}
                    </p>
                  </div>
                  <Badge status={req.status} />
                </div>
              ))}
            </div>
          )}

          <div className="mt-4 flex items-center justify-between border-t border-stone-100 pt-3 text-xs text-stone-500">
            <span>Feedback or issue with today’s meal?</span>
            <Link to="/account/feedback" className="inline-flex items-center gap-1 font-semibold text-brand-700 hover:underline">
              <MessageSquarePlus className="h-3.5 w-3.5" />
              Share Feedback
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
