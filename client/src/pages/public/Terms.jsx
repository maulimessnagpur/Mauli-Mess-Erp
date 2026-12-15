import useErp from '../../hooks/useErp'

export default function Terms() {
  const { settings } = useErp()
  const lunchWin = settings?.lunchWindow || '12:30 PM – 2:30 PM'
  const dinnerWin = settings?.dinnerWindow || '8:00 PM – 10:00 PM'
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
              Mauli Mess operates home-style Lunch ({lunchWin}) and Dinner ({dinnerWin}) tiffin subscriptions across designated Nagpur delivery zones.
            </p>
          </section>

          <section>
            <h2 className="text-base font-bold text-stone-900">2. Subscriptions &amp; Renewals</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Monthly plans run on 30-day cycles (15 days for Trial packs) from the confirmed start date.</li>
              <li>Cancellation requests must be submitted at least 3 days before the next renewal date.</li>
              <li>Customers must maintain accurate Nagpur delivery addresses and OpenStreetMap pin coordinates.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-stone-900">3. Direct UPI QR Payments</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>All payments are made directly to Mauli Mess’s official UPI ID via your UPI app. No third-party payment gateway is integrated.</li>
              <li>Submitting a UTR/reference number or screenshot marks a payment as Pending; service confirmation occurs only after Admin verification against the actual bank statement.</li>
              <li>Balances unverified or unpaid beyond 7 days from cycle start may result in temporary service suspension.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-base font-bold text-stone-900">4. Skip, Pause &amp; Extra Tiffin Policy</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">
              <li>Meal skip or extra tiffin requests must be placed at least 2 hours (120 minutes) before the meal dispatch window.</li>
              <li>Multi-day pauses require admin review unless auto-approval is enabled in mess settings.</li>
              <li>Approved skipped days are handled per the active mess policy (end-date extension, credit, or no adjustment).</li>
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
