import { useMemo, useState } from 'react'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Select from '../../components/ui/Select'
import Table from '../../components/ui/Table'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'
import { NAGPUR_ZONES } from '../../data/nagpurZones'

export default function AdminDelivery() {
  const { deliveries, staff, today, assignRiderToDelivery, bulkAssignRiderByArea, generateTodayDeliveries } = useErp()
  const { success, error } = useToast()

  const riders = useMemo(() => staff.filter((s) => s.role === 'delivery' && s.status === 'active'), [staff])
  const [slotFilter, setSlotFilter] = useState('all')
  const [bulkArea, setBulkArea] = useState(NAGPUR_ZONES[0].name)
  const [bulkRider, setBulkRider] = useState('')
  const [generating, setGenerating] = useState(false)

  const selectedBulkRider = bulkRider || riders[0]?.name || ''

  const handleGenerate = async () => {
    setGenerating(true)
    try {
      const created = await generateTodayDeliveries(today)
      success(
        created.length > 0
          ? `Generated ${created.length} delivery drops for ${today}`
          : `All scheduled deliveries for ${today} are already generated.`
      )
    } catch (err) {
      error(err?.userMessage || err?.message || 'Failed to generate deliveries')
    } finally {
      setGenerating(false)
    }
  }

  const todayList = useMemo(() => {
    return deliveries.filter((d) => {
      if (d.date !== today) return false
      if (slotFilter !== 'all' && d.slot !== slotFilter) return false
      return true
    })
  }, [deliveries, today, slotFilter])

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
            Assign delivery riders by Nagpur zone and monitor Lunch &amp; Dinner completion ({today}).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button size="sm" onClick={handleGenerate} disabled={generating}>
            {generating ? 'Generating...' : "Generate Today's Deliveries"}
          </Button>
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

      {/* Bulk Assign by Nagpur Area */}
      <div className="flex flex-col items-end gap-3 rounded-xl border border-stone-200 bg-white p-4 sm:flex-row">
        <Select
          label="Bulk Assign Nagpur Zone"
          value={bulkArea}
          onChange={(e) => setBulkArea(e.target.value)}
          options={NAGPUR_ZONES.map((z) => ({ value: z.name, label: z.name }))}
          className="flex-1"
        />
        <Select
          label="Assign Rider"
          value={selectedBulkRider}
          onChange={(e) => setBulkRider(e.target.value)}
          options={riders.map((r) => ({ value: r.name, label: r.name }))}
          className="flex-1"
        />
        <Button
          disabled={!selectedBulkRider}
          onClick={() => {
            bulkAssignRiderByArea(bulkArea, selectedBulkRider)
            success(`Assigned ${selectedBulkRider} to ${bulkArea} drops`)
          }}
        >
          Bulk Assign Zone
        </Button>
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
            key: 'rider',
            header: 'Assigned Rider',
            render: (row) => (
              <select
                value={row.rider}
                onChange={(e) => {
                  assignRiderToDelivery(row.id, e.target.value)
                  success(`Updated rider for ${row.customerName}`)
                }}
                className="rounded border border-stone-300 bg-white px-2 py-1 text-xs"
              >
                {riders.map((r) => (
                  <option key={r.id} value={r.name}>
                    {r.name}
                  </option>
                ))}
              </select>
            ),
          },
          {
            key: 'status',
            header: 'Status',
            render: (row) => <Badge status={row.status} />,
          },
          { key: 'updatedAt', header: 'Updated' },
        ]}
      />
    </div>
  )
}
