import { useState } from 'react'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import CalendarDatePicker from '../../components/ui/CalendarDatePicker'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import useAuth from '../../hooks/useAuth'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'

export default function CustomerRequests() {
  const { user } = useAuth()
  const {
    requests,
    settings,
    today,
    getCustomerForUser,
    submitMealRequest,
    cancelMealRequest,
  } = useErp()
  const { success, error } = useToast()

  const customer = getCustomerForUser(user)
  const myRequests = requests.filter((r) => r.customerId === customer?.id)

  const [form, setForm] = useState({
    type: 'skip',
    slot: 'lunch',
    startDate: today,
    endDate: today,
    quantity: 1,
    reason: '',
  })

  if (!customer) return null

  const minSkipThreshold = Number(settings.minSkipDaysForExtension ?? 3)
  const skipDaysPreview =
    form.type === 'skip' && form.startDate && form.endDate && form.endDate >= form.startDate
      ? Math.floor(
          (new Date(`${form.endDate}T00:00:00`) - new Date(`${form.startDate}T00:00:00`)) /
            (24 * 60 * 60 * 1000)
        ) + 1
      : 1

  const handleSubmit = (e) => {
    e.preventDefault()
    try {
      submitMealRequest({
        customerId: customer.id,
        ...form,
        endDate: form.type === 'pause' || form.type === 'skip' ? form.endDate : form.startDate,
      })
      success('Request submitted!')
      setForm((prev) => ({ ...prev, reason: '', quantity: 1 }))
    } catch (err) {
      error(err.message)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">
          Skip, Pause or Extra Tiffins
        </h1>
        <p className="mt-0.5 text-sm text-stone-500">
          Manage your Lunch &amp; Dinner slots ahead of the {settings.extraTiffinCutoffMinutes}-minute kitchen cutoff.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 lg:col-span-5"
        >
          <h2 className="text-base font-bold text-stone-900">New Meal Request</h2>

          <Select
            label="Request Type"
            value={form.type}
            onChange={(e) => setForm({ ...form, type: e.target.value })}
            options={[
              { value: 'skip', label: 'Skip Single Meal' },
              { value: 'pause', label: 'Temporary Pause (Multi-Day)' },
              { value: 'extra', label: `Extra Guest Tiffin (₹${settings.extraTiffinPrice}/tiffin)` },
              { value: 'quantity_change', label: 'Change Regular Tiffin Quantity' },
            ]}
          />

          <Select
            label="Meal Slot"
            value={form.slot}
            onChange={(e) => setForm({ ...form, slot: e.target.value })}
            options={[
              { value: 'lunch', label: `Lunch (${settings?.lunchWindow || '12:30 PM – 2:30 PM'})` },
              { value: 'dinner', label: `Dinner (${settings?.dinnerWindow || '8:00 PM – 10:00 PM'})` },
              { value: 'both', label: 'Both Lunch & Dinner' },
            ]}
          />

          <div className="grid gap-3 sm:grid-cols-2">
            <CalendarDatePicker
              label={form.type === 'pause' || form.type === 'skip' ? 'Start Date' : 'Date'}
              minDate={today}
              value={form.startDate}
              onChange={(nextStart) =>
                setForm((prev) => ({
                  ...prev,
                  startDate: nextStart,
                  endDate: prev.endDate < nextStart ? nextStart : prev.endDate,
                }))
              }
              required
            />
            {(form.type === 'pause' || form.type === 'skip') && (
              <CalendarDatePicker
                label={form.type === 'pause' ? 'Resume / End Date' : 'Skip End Date'}
                minDate={form.startDate}
                value={form.endDate}
                onChange={(nextEnd) => setForm({ ...form, endDate: nextEnd })}
                required
              />
            )}
          </div>

          {form.type === 'skip' && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              Skipping <strong>{skipDaysPreview} {skipDaysPreview === 1 ? 'day' : 'days'}</strong>. Membership end date is extended only if total approved skipped days exceed <strong>{minSkipThreshold} days</strong>.
            </p>
          )}

          {(form.type === 'extra' || form.type === 'quantity_change') && (
            <Input
              label={form.type === 'extra' ? 'Number of Extra Tiffins' : 'New Regular Daily Quantity'}
              type="number"
              min={1}
              max={10}
              value={form.quantity}
              onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })}
              required
            />
          )}

          {form.type === 'extra' && (
            <p className="rounded-lg bg-brand-50 px-3 py-2 text-xs font-medium text-brand-800">
              Estimated extra charge: ₹{(form.quantity * settings.extraTiffinPrice).toLocaleString('en-IN')}
            </p>
          )}

          <div>
            <label className="mb-1 block text-sm font-medium text-stone-700">Reason / Note</label>
            <textarea
              rows={3}
              required
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              placeholder="e.g. Travelling out of Nagpur, guest visiting, office lunch..."
              className="block w-full rounded-md border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
            />
          </div>

          <Button type="submit" className="w-full">
            Submit Request
          </Button>
        </form>

        <div className="rounded-xl border border-stone-200 bg-white p-5 lg:col-span-7">
          <h2 className="mb-4 text-base font-bold text-stone-900">Request History</h2>

          {myRequests.length === 0 ? (
            <p className="py-10 text-center text-sm text-stone-500">No meal requests submitted yet.</p>
          ) : (
            <div className="space-y-3">
              {myRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-stone-200 p-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold capitalize text-stone-900">
                        {req.type.replace(/_/g, ' ')} · {req.slot}
                      </span>
                      <Badge status={req.status} />
                    </div>
                    <p className="text-xs text-stone-600">
                      Date: <span className="font-mono">{req.startDate}</span>
                      {req.endDate && req.endDate !== req.startDate ? ` → ${req.endDate}` : ''}
                      {req.type === 'extra' ? ` · Qty ${req.quantity}` : ''}
                    </p>
                    <p className="text-xs text-stone-500">{req.reason}</p>
                    {req.adminNote && (
                      <p className="text-xs font-medium text-brand-700">Admin: {req.adminNote}</p>
                    )}
                  </div>

                  {req.status === 'pending' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        cancelMealRequest(req.id)
                        success('Pending request cancelled.')
                      }}
                    >
                      Cancel
                    </Button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
