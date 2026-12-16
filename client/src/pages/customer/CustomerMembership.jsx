import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AlertTriangle, Calendar, CalendarCheck2, Check, MapPin } from 'lucide-react'
import { evaluateDeliveryAvailability, hasValidDeliveryAddress } from '../../data/nagpurZones'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import CalendarDatePicker, { formatReadableDate } from '../../components/ui/CalendarDatePicker'
import useAuth from '../../hooks/useAuth'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'

function addDaysToIso(isoStr, days) {
  if (!isoStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoStr)) return ''
  const d = new Date(`${isoStr}T12:00:00`)
  d.setDate(d.getDate() + Number(days || 0))
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function CustomerMembership() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const preselectedPlanId = searchParams.get('plan')
  const { user } = useAuth()
  const { plans, payments, settings, deliveryZones, today, getCustomerForUser, assignOrRenewMembership } = useErp()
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

  const isPaymentCompleted =
    effectiveStatus === 'active' ||
    effectiveStatus === 'payment_under_verification' ||
    ((customer?.monthlyCharges || 0) > 0 && pendingDue === 0)

  const hasActiveOrPendingPlan = Boolean(currentPlan && effectiveStatus !== 'registered')
  const [selectedPlanId, setSelectedPlanId] = useState(preselectedPlanId || customer?.planId || plans[0]?.id)
  const [chosenStartDate, setChosenStartDate] = useState(() => {
    if (customer?.startDate && customer.startDate >= today) return customer.startDate
    return today
  })

  useEffect(() => {
    if (customer?.startDate && customer.startDate >= today) {
      setChosenStartDate(customer.startDate)
    }
  }, [customer?.startDate, today])

  const highlightedPlan = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) || plans[0] || null,
    [plans, selectedPlanId]
  )

  const estimatedEndDate = useMemo(() => {
    if (!highlightedPlan || !chosenStartDate) return ''
    return addDaysToIso(chosenStartDate, highlightedPlan.durationDays || 30)
  }, [highlightedPlan, chosenStartDate])

  if (!customer) return null

  const addressValid = hasValidDeliveryAddress(customer.address, customer.area)
  const areaCheck = evaluateDeliveryAvailability({
    lat: Number(customer.lat ?? 21.1422),
    lng: Number(customer.lng ?? 79.0626),
    displayName: [customer.address, customer.area].filter(Boolean).join(', '),
    zones: deliveryZones,
  })

  const effectiveStartDate = chosenStartDate >= today ? chosenStartDate : today

  const handleSelectOrRenew = (plan) => {
    if (isPaymentCompleted) {
      navigate('/account/pay')
      return
    }
    assignOrRenewMembership(customer.id, {
      planId: plan.id,
      startDate: effectiveStartDate,
      reason: `Customer selected start date ${effectiveStartDate}`,
      customerMeta: user,
      status: 'pending_payment',
    })
    success(
      `${plan.name} starting ${formatReadableDate(effectiveStartDate)} selected! Complete UPI payment of ₹${plan.price.toLocaleString('en-IN')} to activate.`
    )
    navigate(`/account/pay?plan=${plan.id}&start=${effectiveStartDate}`)
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">My Membership</h1>
        <p className="mt-0.5 text-sm text-stone-500">
          Choose your tiffin start date, review cycle dates, and manage your Lunch &amp; Dinner subscription.
        </p>
      </div>

      {(!addressValid || !areaCheck.isAvailable) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div>
              <p className="font-semibold">
                {!addressValid
                  ? 'Delivery address required before payment'
                  : 'Delivery area check needed'}
              </p>
              <p className="text-xs text-amber-800">
                {!addressValid
                  ? 'Add your complete Nagpur street/house address and verify it is inside our Mess Availability Area before paying.'
                  : areaCheck.reason}
              </p>
            </div>
          </div>
          <Link to="/account/profile">
            <Button size="sm" variant="secondary">
              <MapPin className="h-3.5 w-3.5 text-brand-700" />
              Set Nagpur Address
            </Button>
          </Link>
        </div>
      )}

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
                : 'Pick your preferred tiffin start date and select a Lunch or Dinner plan below.'}
            </p>
          </div>
          <Badge status={effectiveStatus} />
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <div>
            <span className="text-xs text-stone-500">Tiffin Start Date</span>
            <p className="mt-0.5 font-semibold tabular-nums text-stone-900">
              {customer.startDate ? formatReadableDate(customer.startDate) : 'Not started'}
            </p>
          </div>
          <div>
            <span className="text-xs text-stone-500">End / Renewal Date</span>
            <p className="mt-0.5 font-semibold tabular-nums text-stone-900">
              {customer.endDate ? formatReadableDate(customer.endDate) : '—'}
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

      {/* Step 1: Select Tiffin Start Date (Locked once payment is completed) */}
      <div className="rounded-2xl border border-brand-200 bg-brand-50/40 p-5">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <CalendarCheck2 className="h-4 w-4 text-brand-700" />
              <h2 className="text-base font-bold text-stone-900">
                {isPaymentCompleted ? 'Tiffin Start Date (Locked)' : 'When should your tiffin service start?'}
              </h2>
            </div>
            <p className="text-xs text-stone-600">
              {isPaymentCompleted
                ? 'Your payment has been completed, so your membership start date is locked for this cycle.'
                : `Select the exact date you want your first tiffin delivered. Your ${highlightedPlan?.durationDays || 30}-day validity cycle will start from this date.`}
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 md:min-w-[420px]">
            {isPaymentCompleted ? (
              <div className="rounded-lg border border-stone-200 bg-stone-50 px-3 py-2">
                <span className="block text-[11px] font-medium text-stone-500">
                  Locked Start Date
                </span>
                <p className="mt-1 text-sm font-bold text-stone-900">
                  {customer.startDate ? formatReadableDate(customer.startDate) : formatReadableDate(effectiveStartDate)}
                </p>
                <span className="text-[11px] font-medium text-emerald-700">
                  Locked after payment
                </span>
              </div>
            ) : (
              <CalendarDatePicker
                label="Tiffin Start Date"
                value={effectiveStartDate}
                minDate={today}
                onChange={(nextIso) => setChosenStartDate(nextIso)}
                required
              />
            )}

            <div className="rounded-lg border border-stone-200 bg-white px-3 py-2">
              <span className="block text-[11px] font-medium text-stone-500">
                Cycle End / Renewal Date
              </span>
              <p className="mt-1 text-sm font-bold text-stone-900">
                {isPaymentCompleted && customer.endDate
                  ? formatReadableDate(customer.endDate)
                  : estimatedEndDate
                    ? formatReadableDate(estimatedEndDate)
                    : '—'}
              </p>
              <span className="text-[11px] text-brand-700">
                {highlightedPlan ? `${highlightedPlan.durationDays} days cycle` : 'Select plan below'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Step 2: Choose / Switch / Renew Plan */}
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
            const startDateChanged = isCurrent && customer.startDate !== effectiveStartDate

            let buttonLabel = `Select Plan (Starts ${effectiveStartDate.slice(5)})`
            if (isCurrent) {
              if (effectiveStatus === 'pending_payment') {
                buttonLabel = startDateChanged ? 'Update Start Date & Pay' : 'Proceed to Pay'
              } else if (effectiveStatus === 'payment_under_verification') {
                buttonLabel = 'Payment Under Verification'
              } else {
                buttonLabel = 'Active Plan (Paid)'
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
                  <li className="flex items-center gap-1.5 font-medium text-brand-800">
                    <Check className="h-3.5 w-3.5 text-brand-600" />
                    Starts {formatReadableDate(effectiveStartDate)}
                  </li>
                </ul>

                <Button
                  size="sm"
                  variant={isCurrent && effectiveStatus !== 'pending_payment' ? 'secondary' : 'primary'}
                  className="mt-4 w-full"
                  onClick={(e) => {
                    e.stopPropagation()
                    if (isPaymentCompleted) {
                      navigate('/account/pay')
                    } else if (isCurrent && effectiveStatus === 'pending_payment' && !startDateChanged) {
                      navigate(`/account/pay?plan=${plan.id}&start=${effectiveStartDate}`)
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
