import { useMemo, useState } from 'react'
import Badge from '../../components/ui/Badge'
import Table from '../../components/ui/Table'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'

export default function AdminDelivery() {
  const { deliveries, activeDeliveryZones, today, updateDeliveryStatus } = useErp()
  const zoneOptions = activeDeliveryZones || []
  const { success } = useToast()

  const [slotFilter, setSlotFilter] = useState('all')
  const [areaFilter, setAreaFilter] = useState('all')

  const todayList = useMemo(() => {
    return deliveries.filter((d) => {
      if (d.date !== today) return false
      if (slotFilter !== 'all' && d.slot !== slotFilter) return false
      if (areaFilter !== 'all' && d.area !== areaFilter) return false
      return true
    })
  }, [deliveries, today, slotFilter, areaFilter])

  const counts = useMemo(() => {
    return todayList.reduce(
      (acc, d) => {
        acc[d.status] = (acc[d.status] || 0) + 1
        return acc
      },
      { pending: 0, out_for_delivery: 0, delivered: 0, not_delivered: 0 }
    )
  }, [todayList])

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Nagpur Delivery Dispatch
          </h1>
          <p className="text-sm text-stone-500">
            Monitor Lunch &amp; Dinner delivery status across Nagpur zones ({today}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={areaFilter}
            onChange={(e) => setAreaFilter(e.target.value)}
            className="rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 focus:border-brand-500 focus:outline-none"
          >
            <option value="all">All Nagpur Zones</option>
            {zoneOptions.map((z) => (
              <option key={z.id || z.name} value={z.name}>
                {z.name}
              </option>
            ))}
          </select>

          <div className="inline-flex rounded-lg border border-stone-200 bg-white p-1">
            {[
              { id: 'all', label: 'All Slots' },
              { id: 'lunch', label: 'Lunch' },
              { id: 'dinner', label: 'Dinner' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSlotFilter(s.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                  slotFilter === s.id ? 'bg-brand-600 text-white' : 'text-stone-600'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Status Summary */}
      <div className="grid gap-4 sm:grid-cols-4">
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs text-stone-500">Pending</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-amber-700">{counts.pending}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs text-stone-500">Out for Delivery</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-blue-700">{counts.out_for_delivery}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs text-stone-500">Delivered</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-brand-700">{counts.delivered}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs text-stone-500">Not Delivered</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-red-700">{counts.not_delivered}</p>
        </div>
      </div>

      <Table
        rowKey="id"
        data={todayList}
        columns={[
          {
            key: 'customerName',
            header: 'Customer',
            render: (row) => (
              <div>
                <div className="font-semibold text-stone-900">{row.customerName}</div>
                <div className="text-xs text-stone-500">{row.area}</div>
              </div>
            ),
          },
          {
            key: 'slot',
            header: 'Slot & Qty',
            render: (row) => (
              <span className="capitalize">
                {row.slot} ({row.quantity})
              </span>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            render: (row) => <Badge status={row.status} />,
          },
          {
            key: 'updateStatus',
            header: 'Update Status',
            render: (row) => (
              <select
                value={row.status}
                onChange={(e) => {
                  updateDeliveryStatus(row.id, e.target.value)
                  success(`Updated ${row.customerName} to ${e.target.value.replace(/_/g, ' ')}`)
                }}
                className="rounded border border-stone-300 bg-white px-2 py-1 text-xs"
              >
                <option value="pending">Pending</option>
                <option value="out_for_delivery">Out for Delivery</option>
                <option value="delivered">Delivered</option>
                <option value="not_delivered">Not Delivered</option>
              </select>
            ),
          },
          { key: 'updatedAt', header: 'Updated' },
        ]}
      />
    </div>
  )
}
