import { useMemo, useState } from 'react'
import { ExternalLink, MapPin, Phone } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Modal from '../../components/ui/Modal'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'
import { getOsmPlaceUrl } from '../../data/nagpurZones'

export default function MyDeliveries() {
  const { deliveries, today, updateDeliveryStatus } = useErp()
  const { success } = useToast()

  const [slotFilter, setSlotFilter] = useState('all') // all | lunch | dinner
  const [areaFilter, setAreaFilter] = useState('all')
  const [failModal, setFailModal] = useState(null)
  const [failReason, setFailReason] = useState('')

  const areas = useMemo(
    () => Array.from(new Set(deliveries.filter((d) => d.date === today).map((d) => d.area))).sort(),
    [deliveries, today]
  )

  const filtered = useMemo(() => {
    return deliveries.filter((d) => {
      if (d.date !== today) return false
      if (slotFilter !== 'all' && d.slot !== slotFilter) return false
      if (areaFilter !== 'all' && d.area !== areaFilter) return false
      return true
    })
  }, [deliveries, today, slotFilter, areaFilter])

  const deliveredCount = filtered.filter((d) => d.status === 'delivered').length

  const markStatus = (id, status, note = '') => {
    updateDeliveryStatus(id, status, note)
    success(`Delivery marked as ${status.replace(/_/g, ' ')}`)
  }

  return (
    <div className="space-y-4">
      <div className="rounded-xl border border-stone-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-lg font-bold text-stone-900">Today’s Deliveries ({today})</h1>
            <p className="text-xs text-stone-500">
              Completed {deliveredCount} of {filtered.length} drops
            </p>
          </div>
          {areas.length > 0 && (
            <select
              value={areaFilter}
              onChange={(e) => setAreaFilter(e.target.value)}
              className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-medium text-stone-700"
            >
              <option value="all">All Nagpur Zones</option>
              {areas.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          )}
        </div>

        <div className="mt-3 flex gap-1.5">
          {[
            { id: 'all', label: 'All Slots' },
            { id: 'lunch', label: 'Lunch' },
            { id: 'dinner', label: 'Dinner' },
          ].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSlotFilter(s.id)}
              className={`flex-1 rounded-lg py-1.5 text-xs font-semibold ${
                slotFilter === s.id
                  ? 'bg-brand-600 text-white'
                  : 'border border-stone-200 bg-stone-50 text-stone-700'
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No deliveries scheduled for this view"
          description="Lunch and Dinner drops for today will appear here once dispatched."
        />
      ) : (
        filtered.map((item) => (
          <div key={item.id} className="rounded-xl border border-stone-200 bg-white p-4 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-bold text-stone-900">{item.customerName}</span>
                  <Badge status={item.status} />
                </div>
                <p className="mt-0.5 text-xs font-medium text-brand-700">
                  {item.area} · <span className="capitalize">{item.slot}</span> · {item.quantity} tiffin
                </p>
              </div>
              <span className="text-xs text-stone-400">{item.updatedAt}</span>
            </div>

            <p className="text-xs text-stone-700">{item.address}</p>
            {item.instructions && (
              <p className="rounded-md bg-stone-50 px-2.5 py-1.5 text-xs text-stone-600">
                Note: {item.instructions}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <a
                href={`tel:+91${item.mobile}`}
                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
              >
                <Phone className="h-3.5 w-3.5" />
                Call {item.mobile}
              </a>
              <a
                href={getOsmPlaceUrl(item.lat, item.lng)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-brand-700 hover:bg-brand-50"
              >
                <MapPin className="h-3.5 w-3.5" />
                Map
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            <div className="grid grid-cols-3 gap-2 border-t border-stone-100 pt-3">
              <Button
                size="sm"
                variant="secondary"
                disabled={item.status === 'out_for_delivery'}
                onClick={() => markStatus(item.id, 'out_for_delivery')}
              >
                Out
              </Button>
              <Button
                size="sm"
                disabled={item.status === 'delivered'}
                onClick={() => markStatus(item.id, 'delivered', 'Delivered at gate')}
              >
                Delivered
              </Button>
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  setFailModal(item)
                  setFailReason('')
                }}
              >
                Missed
              </Button>
            </div>
          </div>
        ))
      )}

      <Modal
        open={Boolean(failModal)}
        onClose={() => setFailModal(null)}
        title="Mark Not Delivered"
        size="sm"
        footer={
          <>
            <Button variant="secondary" size="sm" onClick={() => setFailModal(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => {
                markStatus(failModal.id, 'not_delivered', failReason || 'Customer unreachable')
                setFailModal(null)
              }}
            >
              Confirm
            </Button>
          </>
        }
      >
        <p className="mb-3 text-sm text-stone-600">
          Reason for {failModal?.customerName} ({failModal?.area}):
        </p>
        <textarea
          rows={3}
          value={failReason}
          onChange={(e) => setFailReason(e.target.value)}
          placeholder="e.g. Gate locked, phone unreachable..."
          className="w-full rounded-md border border-stone-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none"
        />
      </Modal>
    </div>
  )
}
