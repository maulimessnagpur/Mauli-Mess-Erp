import useErp from '../../hooks/useErp'

function formatCutoff(minutes) {
  const mins = Math.max(0, Number(minutes ?? 120))
  if (mins % 60 === 0 && mins >= 60) {
    const hrs = mins / 60
    return `${hrs} ${hrs === 1 ? 'hour' : 'hours'} (${mins} minutes)`
  }
  return `${mins} minutes`
}

export default function Terms() {
  const { settings, plans, activeDeliveryZones } = useErp()

  const lunchWin = settings?.lunchWindow || '12:30 PM – 2:30 PM'
  const dinnerWin = settings?.dinnerWindow || '8:00 PM – 10:00 PM'
  const kitchenHub = settings?.kitchenHubLabel || 'Dharampeth, Nagpur'
  const extraPrice = Number(settings?.extraTiffinPrice ?? 75)
  const cutoffText = formatCutoff(settings?.extraTiffinCutoffMinutes ?? 120)
  const skipPolicy = settings?.skipDayPolicy || settings?.skip_day_policy || 'extend_end_date'
  const minSkipDays = Number(settings?.minSkipDaysForExtension ?? 3)
  const skipExtendDays = Number(settings?.skipExtensionDays ?? 0)
  const pauseNeedsApproval = settings?.pauseApprovalRequired !== false
  const cancellationDays = Number(settings?.cancellation_days_before ?? 3)
  const suspensionDays = Number(settings?.suspension_threshold_days ?? 7)
  const proofRequired = Boolean(settings?.screenshotRequired || settings?.payment_proof_required)
  const upiId = (settings?.upiId || '').trim()

  const activePlans = (plans || []).filter((p) => p.active !== false)
  const uniqueDurations = [...new Set(activePlans.map((p) => Number(p.durationDays)).filter(Boolean))]
  const cycleSummary =
    uniqueDurations.length > 0
      ? `Subscriptions run on ${uniqueDurations
          .map((d) => `${d}-day`)
          .join(' and ')} cycles from the confirmed start date.`
      : 'Monthly plans run on 30-day cycles (15 days for Trial packs) from the confirmed start date.'

  let skipPolicyClause = ''
  if (skipPolicy === 'extend_end_date') {
    const extensionAmount =
      skipExtendDays > 0
        ? `by ${skipExtendDays} ${skipExtendDays === 1 ? 'day' : 'days'}`
        : 'by the exact number of approved skipped days'
    skipPolicyClause = `Approved skipped days extend your membership end date ${extensionAmount} when total approved skipped days in the cycle exceed ${minSkipDays} days.`
  } else if (skipPolicy === 'create_credit') {
    skipPolicyClause = `Approved skipped days add ₹${extraPrice.toLocaleString(
      'en-IN'
    )} per day as wallet credit toward your next renewal.`
  } else {
    skipPolicyClause =
      'Approved skipped days are recorded for kitchen meal preparation without adjusting your membership end date or wallet balance.'
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-10">
        <h1 className="text-3xl font-bold tracking-tight text-stone-900">Terms of Service</h1>
        <p className="mt-1 text-xs text-stone-500">
          Mauli Mess Nagpur · Effective December 2026
        </p>

        <div className="mt-8 space-y-7 text-sm leading-relaxed text-stone-700">
          <section>
            <h2 className="text-base font-bold text-stone-900">1. Service Scope (Lunch &amp; Dinner)</h2>
            <p className="mt-2">
              Mauli Mess operates home-style Lunch ({lunchWin}) and Dinner ({dinnerWin}) tiffin subscriptions from our{' '}
              {kitchenHub} kitchen across {activeDeliveryZones.length} designated Nagpur delivery zones.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-stone-900">2. Subscriptions &amp; Renewals</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>{cycleSummary}</li>
              <li>
                Cancellation requests must be submitted at least {cancellationDays} days before the next renewal date.
              </li>
              <li>
                Customers must maintain accurate Nagpur delivery addresses and OpenStreetMap pin coordinates.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-stone-900">3. Direct UPI QR Payments</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                All payments are made directly to Mauli Mess’s official UPI ID{upiId ? ` (${upiId})` : ''} via your UPI app. No third-party payment gateway is integrated.
              </li>
              <li>
                Submitting a UTR/reference number{proofRequired ? ' and screenshot' : ''} marks a payment as Pending; service confirmation occurs only after Admin verification against the actual bank statement.
              </li>
              <li>
                Balances unverified or unpaid beyond {suspensionDays} days from cycle start may result in temporary service suspension.
              </li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-stone-900">4. Skip, Pause &amp; Extra Tiffin Policy</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>
                Meal skip or extra tiffin requests (₹{extraPrice.toLocaleString('en-IN')} per tiffin) must be placed at least {cutoffText} before the meal dispatch window.
              </li>
              <li>
                {pauseNeedsApproval
                  ? 'Multi-day pauses require admin review unless auto-approval is enabled in mess settings.'
                  : 'Multi-day pauses are auto-approved per current mess settings.'}
              </li>
              <li>{skipPolicyClause}</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-stone-900">5. Governing Law &amp; Jurisdiction</h2>
            <p className="mt-2">
              These Terms are governed by the laws of India, with exclusive jurisdiction in the courts of Nagpur, Maharashtra.
            </p>
          </section>
        </div>
      </div>
    </main>
  )
}
