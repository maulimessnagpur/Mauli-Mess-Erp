import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Calendar, Check } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import useAuth from '../../hooks/useAuth'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'

export default function CustomerMembership() {
  const [searchParams] = useSearchParams()
  const preselectedPlanId = searchParams.get('plan')
  const { user } = useAuth()
  const { plans, settings, today, getCustomerForUser, assignOrRenewMembership } = useErp()
  const { success } = useToast()

  const customer = getCustomerForUser(user)
  const currentPlan = plans.find((p) => p.id === customer?.planId)
  const [selectedPlanId, setSelectedPlanId] = useState(preselectedPlanId || customer?.planId || plans[0]?.id)

  if (!customer) return null

  const handleRenewOrSwitch = (planId) => {
    assignOrRenewMembership(customer.id, {
      planId,
      startDate: today,
      reason: 'Customer portal plan selection',
    })
    success('Membership updated! Submit UPI payment proof on the Pay page if balance is due.')
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">My Membership</h1>
        <p className="mt-0.5 text-sm text-stone-500">
          Lunch &amp; Dinner cycle details, renewal dates, and plan switching.
        </p>
      </div>

      {/* Active Membership Card */}
      <div className="rounded-2xl border border-stone-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wide text-brand-700">
              Current Subscription
            </span>
            <h2 className="mt-1 text-xl font-bold text-stone-900">{currentPlan?.name}</h2>
            <p className="mt-1 text-sm text-stone-600">{currentPlan?.description}</p>
          </div>
          <Badge status={customer.membershipStatus} />
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <div>
            <span className="text-xs text-stone-500">Start Date</span>
            <p className="mt-0.5 font-semibold tabular-nums text-stone-900">{customer.startDate}</p>
          </div>
          <div>
            <span className="text-xs text-stone-500">End / Renewal Date</span>
            <p className="mt-0.5 font-semibold tabular-nums text-stone-900">{customer.endDate}</p>
          </div>
          <div>
            <span className="text-xs text-stone-500">Daily Regular Tiffins</span>
            <p className="mt-0.5 font-semibold text-stone-900">
              Lunch: {customer.lunchQty} · Dinner: {customer.dinnerQty}
            </p>
          </div>
          <div>
            <span className="text-xs text-stone-500">Skip Policy &amp; Credits</span>
            <p className="mt-0.5 font-semibold text-stone-900">
              {settings.skipDayPolicy.replace(/_/g, ' ')} (₹{customer.creditAmount || 0} credit)
            </p>
          </div>
        </div>
      </div>

      {/* Switch or Renew Plan */}
      <div>
        <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-stone-900">
          <Calendar className="h-4 w-4 text-brand-700" />
          Renew or Switch Plan (Lunch &amp; Dinner Only)
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => {
            const isCurrent = plan.id === customer.planId
            const isHighlighted = selectedPlanId === plan.id
            return (
              <div
                key={plan.id}
                onClick={() => setSelectedPlanId(plan.id)}
                className={`cursor-pointer rounded-xl border bg-white p-5 transition-colors ${
                  isHighlighted ? 'border-brand-600 ring-1 ring-brand-600' : 'border-stone-200 hover:border-stone-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-stone-900">{plan.name}</h3>
                  {isCurrent && <Badge status="active">Current</Badge>}
                </div>
                <p className="mt-2 text-2xl font-bold tabular-nums text-stone-900">
                  ₹{plan.price.toLocaleString('en-IN')}
                  <span className="text-xs font-normal text-stone-500"> / {plan.durationDays}d</span>
                </p>
                <ul className="mt-3 space-y-1 text-xs text-stone-600">
                  <li className="flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-brand-600" />
                    {plan.slots.map((s) => (s === 'lunch' ? 'Lunch' : 'Dinner')).join(' + ')}
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Check className="h-3.5 w-3.5 text-brand-600" />
                    {plan.schedule === 'daily' ? 'All 7 Days' : 'Mon–Sat'}
                  </li>
                </ul>

                <Button
                  size="sm"
                  variant={isCurrent ? 'secondary' : 'primary'}
                  className="mt-4 w-full"
                  onClick={(e) => {
                    e.stopPropagation()
                    handleRenewOrSwitch(plan.id)
                  }}
                >
                  {isCurrent ? 'Renew Plan' : 'Switch to This Plan'}
                </Button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
