import { useMemo, useState } from 'react'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Input from '../../components/ui/Input'
import Table from '../../components/ui/Table'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'

export default function AdminMeals() {
  const { requests, today, getDailyMealSheet, decideMealRequest } = useErp()
  const { success } = useToast()

  const [selectedDate, setSelectedDate] = useState(today)
  const [notes, setNotes] = useState({})

  const sheet = useMemo(() => getDailyMealSheet(selectedDate), [getDailyMealSheet, selectedDate])

  const slotBadge = (state, total, extra) => {
    if (state === 'none') return <span className="text-xs text-stone-400">—</span>
    if (state === 'paused') return <Badge status="paused">Paused</Badge>
    if (state === 'skipped') return <Badge status="skipped">Skipped</Badge>
    if (state === 'extra') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-900">
          {total} <Badge status="extra">+{extra} Extra</Badge>
        </span>
      )
    }
    return <span className="text-xs font-semibold text-brand-700">{total} – Active</span>
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Daily Meal Sheet &amp; Requests
          </h1>
          <p className="text-sm text-stone-500">
            Consolidated Lunch &amp; Dinner preparation counts and customer skip/pause/extra approvals.
          </p>
        </div>

        <div className="w-48">
          <Input
            label="Prep Date"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
        </div>
      </div>

      {/* Consolidated Totals */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs text-stone-500">Lunch Tiffins</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-brand-700">{sheet.totals.lunch}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs text-stone-500">Dinner Tiffins</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-brand-700">{sheet.totals.dinner}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs text-stone-500">Extra Guest Tiffins</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-blue-700">{sheet.totals.extra}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs text-stone-500">Skipped Slots</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-amber-700">{sheet.totals.skipped}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs text-stone-500">Paused Customers</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-stone-700">{sheet.totals.paused}</p>
        </div>
      </div>

      {/* Customer-wise Meal Sheet */}
      <div>
        <h2 className="mb-3 text-base font-bold text-stone-900">
          Customer-wise Meal Distribution ({selectedDate})
        </h2>
        <Table
          rowKey="customerId"
          data={sheet.rows}
          columns={[
            { key: 'customerName', header: 'Customer' },
            { key: 'area', header: 'Nagpur Zone' },
            {
              key: 'lunch',
              header: 'Lunch (12:30–2:30 PM)',
              render: (row) => slotBadge(row.lunchState, row.lunchTotal, row.extraLunch),
            },
            {
              key: 'dinner',
              header: 'Dinner (8:00–10:00 PM)',
              render: (row) => slotBadge(row.dinnerState, row.dinnerTotal, row.extraDinner),
            },
          ]}
        />
      </div>

      {/* Requests Queue */}
      <div className="rounded-xl border border-stone-200 bg-white p-5">
        <h2 className="mb-4 text-base font-bold text-stone-900">
          Customer Skip, Pause &amp; Extra Requests
        </h2>
        {requests.length === 0 ? (
          <EmptyState
            title="No skip, pause, or extra meal requests"
            description="Customer meal adjustments and extra tiffin requests will appear here for approval."
          />
        ) : (
        <div className="space-y-3">
          {requests.map((req) => (
            <div
              key={req.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-stone-200 p-4 lg:flex-row lg:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-stone-900">{req.customerName}</span>
                  <span className="text-xs text-stone-500">({req.area})</span>
                  <Badge status={req.status} />
                </div>
                <p className="text-xs font-medium capitalize text-brand-700">
                  {req.type.replace(/_/g, ' ')} · {req.slot} · {req.startDate}
                  {req.endDate && req.endDate !== req.startDate ? ` → ${req.endDate}` : ''}
                  {req.type === 'extra' ? ` · Qty ${req.quantity}` : ''}
                </p>
                <p className="text-xs text-stone-600">{req.reason}</p>
              </div>

              {req.status === 'pending' ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="Admin note (optional)"
                    value={notes[req.id] || ''}
                    onChange={(e) => setNotes({ ...notes, [req.id]: e.target.value })}
                    className="rounded-md border border-stone-300 px-2.5 py-1.5 text-xs focus:border-brand-500 focus:outline-none"
                  />
                  <Button
                    size="sm"
                    onClick={() => {
                      decideMealRequest(req.id, 'approved', notes[req.id] || 'Approved')
                      success(`Approved ${req.customerName}'s request`)
                    }}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      decideMealRequest(req.id, 'rejected', notes[req.id] || 'Rejected')
                      success(`Rejected ${req.customerName}'s request`)
                    }}
                  >
                    Reject
                  </Button>
                </div>
              ) : (
                <span className="text-xs text-stone-500">{req.adminNote}</span>
              )}
            </div>
          ))}
        </div>
        )}
      </div>
    </div>
  )
}
