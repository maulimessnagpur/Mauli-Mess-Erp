import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Calendar, Check } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import useAuth from '../../hooks/useAuth'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'

export default function CustomerMembership() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const preselectedPlanId = searchParams.get('plan')
  const { user } = useAuth()
  const { plans, payments, settings, today, getCustomerForUser, assignOrRenewMembership } = useErp()
  const { success } = useToast()

  const customer = getCustomerForUser(user)
  const currentPlan = plans.find((p) => p.id === customer?.planId) || null
  const pendingDue = Math.max(0, (customer?.monthlyCharges || 0) - (customer?.paidAmount || 0))
  const hasPendingVerification = payments.some(
    (p) => p.customerId === customer?.id && p.status === 'pending'
  )

  const effectiveStatus =
    customer?.membershipStatus === 'pending_payment' && pendingDue === 0
      ? 'active'
      : customer?.membershipStatus === 'pending_payment' && hasPendingVerification
        ? 'payment_under_verification'
        : customer?.membershipStatus || 'registered'

  const hasActiveOrPendingPlan = Boolean(currentPlan && effectiveStatus !== 'registered')
  const [selectedPlanId, setSelectedPlanId] = useState(preselectedPlanId || customer?.planId || plans[0]?.id)

  if (!customer) return null

  const handleSelectOrRenew = (plan) => {
    assignOrRenewMembership(customer.id, {
      planId: plan.id,
      startDate: today,
      reason: 'Customer portal plan selection',
      customerMeta: user,
      status: 'pending_payment',
    })
    success(`${plan.name} selected! Complete UPI payment of ₹${plan.price.toLocaleString('en-IN')} to activate.`)
    navigate(`/account/pay?plan=${plan.id}`)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">My Membership</h1>
        <p className="mt-0.5 text-sm text-stone-500">
          Lunch &amp; Dinner cycle details, renewal dates, and plan selection.
        </p>
      </div>

      {/* Subscription Status Card */}
      <div className="rounded-2xl border border-stone-200 bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-4">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wide text-brand-700">
              Current Subscription
            </span>
            <h2 className="mt-1 text-xl font-bold text-stone-900">
              {currentPlan ? currentPlan.name : 'No Plan Selected Yet'}
            </h2>
            <p className="mt-1 text-sm text-stone-600">
              {currentPlan
                ? currentPlan.description
                : 'Choose a Lunch or Dinner plan below to start your Nagpur tiffin service.'}
            </p>
          </div>
          <Badge status={effectiveStatus} />
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <div>
            <span className="text-xs text-stone-500">Start Date</span>
            <p className="mt-0.5 font-semibold tabular-nums text-stone-900">
              {customer.startDate || 'Not started'}
            </p>
          </div>
          <div>
            <span className="text-xs text-stone-500">End / Renewal Date</span>
            <p className="mt-0.5 font-semibold tabular-nums text-stone-900">
              {customer.endDate || '—'}
            </p>
          </div>
          <div>
            <span className="text-xs text-stone-500">Daily Regular Tiffins</span>
            <p className="mt-0.5 font-semibold text-stone-900">
              Lunch: {customer.lunchQty || 0} · Dinner: {customer.dinnerQty || 0}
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

      {/* Choose / Switch / Renew Plan */}
      <div>
        <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-stone-900">
          <Calendar className="h-4 w-4 text-brand-700" />
          {hasActiveOrPendingPlan
            ? 'Renew or Switch Plan (Lunch & Dinner Only)'
            : 'Choose Your Tiffin Plan (Lunch & Dinner Only)'}
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {plans.filter((p) => p.active !== false).map((plan) => {
            const isCurrent = hasActiveOrPendingPlan && plan.id === customer.planId
            const isHighlighted = selectedPlanId === plan.id

            let buttonLabel = 'Select Plan'
            if (isCurrent) {
              if (effectiveStatus === 'pending_payment') {
                buttonLabel = 'Proceed to Pay'
              } else if (effectiveStatus === 'payment_under_verification') {
                buttonLabel = 'Payment Under Verification'
              } else {
                buttonLabel = 'Renew Plan'
              }
            } else if (hasActiveOrPendingPlan) {
              buttonLabel = 'Switch to This Plan'
            }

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
                  {isCurrent && (
                    <Badge status={effectiveStatus}>
                      {effectiveStatus === 'pending_payment'
                        ? 'Selected'
                        : effectiveStatus === 'payment_under_verification'
                          ? 'Verifying'
                          : 'Current'}
                    </Badge>
                  )}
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
                  variant={isCurrent && effectiveStatus !== 'pending_payment' ? 'secondary' : 'primary'}
                  className="mt-4 w-full"
                  onClick={(e) => {
                    e.stopPropagation()
                    if (isCurrent && effectiveStatus === 'payment_under_verification') {
                      navigate('/account/pay')
                    } else if (isCurrent && effectiveStatus === 'pending_payment') {
                      navigate(`/account/pay?plan=${plan.id}`)
                    } else {
                      handleSelectOrRenew(plan)
                    }
                  }}
                >
                  {buttonLabel}
                </Button>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
