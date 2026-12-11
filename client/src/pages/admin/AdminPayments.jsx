import { useState } from 'react'
import { Plus } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import Select from '../../components/ui/Select'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'

export default function AdminPayments() {
  const { payments, customers, settings, verifyOrRejectPayment, recordOfflinePayment } = useErp()
  const { success, error } = useToast()

  const [filter, setFilter] = useState('all')
  const [notes, setNotes] = useState({})
  const [offlineOpen, setOfflineOpen] = useState(false)
  const [offlineForm, setOfflineForm] = useState({
    customerId: customers[0]?.id || '',
    amount: 1000,
    type: 'cash',
    note: '',
  })
  const [previewImg, setPreviewImg] = useState(null)

  const filtered = payments.filter((p) => (filter === 'all' ? true : p.status === filter))

  const handleOfflineSubmit = (e) => {
    e.preventDefault()
    try {
      recordOfflinePayment(offlineForm)
      success('Offline / cash payment recorded & verified!')
      setOfflineOpen(false)
    } catch (err) {
      error(err.message)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            UPI Verification &amp; Payments
          </h1>
          <p className="text-sm text-stone-500">
            Verify submitted UTRs against Mauli Mess bank statements{settings.upiId ? ` (${settings.upiId})` : ''} or log offline cash receipts.
          </p>
        </div>

        <Button onClick={() => setOfflineOpen(true)}>
          <Plus className="h-4 w-4" />
          Record Cash / Offline
        </Button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {['all', 'pending', 'verified', 'rejected'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
              filter === st ? 'bg-stone-900 text-white' : 'border border-stone-200 bg-white text-stone-600'
            }`}
          >
            {st}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={filter === 'all' ? 'No payment records yet' : `No ${filter} payments`}
          description={
            filter === 'all'
              ? 'Customer UPI submissions and recorded cash or offline receipts will appear here.'
              : `There are currently no payments marked as ${filter}.`
          }
          action={
            filter === 'all' ? (
              <Button size="sm" onClick={() => setOfflineOpen(true)}>
                <Plus className="h-4 w-4" />
                Record Cash / Offline
              </Button>
            ) : (
              <Button size="sm" variant="secondary" onClick={() => setFilter('all')}>
                View All Payments
              </Button>
            )
          }
        />
      ) : (
      <div className="space-y-3">
        {filtered.map((p) => (
          <div
            key={p.id}
            className="flex flex-col justify-between gap-4 rounded-xl border border-stone-200 bg-white p-4 lg:flex-row lg:items-center"
          >
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-stone-900">{p.customerName}</span>
                <span className="text-base font-bold tabular-nums text-brand-700">
                  ₹{p.amount.toLocaleString('en-IN')}
                </span>
                <Badge status={p.status} />
              </div>
              <p className="text-xs text-stone-600">
                Method: <span className="uppercase">{p.type}</span> · UTR:{' '}
                <code className="rounded bg-stone-100 px-1.5 py-0.5 font-mono text-stone-800">{p.utr}</code> · {p.createdAt}
              </p>
              <p className="text-xs text-stone-500">{p.note}</p>
              {p.screenshot && (
                <button
                  type="button"
                  onClick={() => setPreviewImg(p.screenshot)}
                  className="text-xs font-semibold text-brand-700 hover:underline"
                >
                  View Payment Screenshot
                </button>
              )}
            </div>

            {p.status === 'pending' && (
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  placeholder="Bank verification note"
                  value={notes[p.id] || ''}
                  onChange={(e) => setNotes({ ...notes, [p.id]: e.target.value })}
                  className="rounded-md border border-stone-300 px-2.5 py-1.5 text-xs focus:border-brand-500 focus:outline-none"
                />
                <Button
                  size="sm"
                  onClick={() => {
                    verifyOrRejectPayment(p.id, 'verified', notes[p.id] || 'Verified in bank statement')
                    success(`Verified ₹${p.amount} from ${p.customerName}`)
                  }}
                >
                  Verify Paid
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    verifyOrRejectPayment(p.id, 'rejected', notes[p.id] || 'UTR not found in bank statement')
                    success(`Rejected payment ${p.utr}`)
                  }}
                >
                  Reject
                </Button>
              </div>
            )}
          </div>
        ))}
      </div>
      )}

      {/* Offline Payment Modal */}
      <Modal
        open={offlineOpen}
        onClose={() => setOfflineOpen(false)}
        title="Record Offline / Cash Payment"
        size="sm"
      >
        <form onSubmit={handleOfflineSubmit} className="space-y-4">
          <Select
            label="Customer"
            value={offlineForm.customerId}
            onChange={(e) => setOfflineForm({ ...offlineForm, customerId: e.target.value })}
            options={customers.map((c) => ({ value: c.id, label: `${c.name} (${c.area})` }))}
          />
          <Input
            label="Amount (₹)"
            type="number"
            min={1}
            value={offlineForm.amount}
            onChange={(e) => setOfflineForm({ ...offlineForm, amount: e.target.value })}
            required
          />
          <Select
            label="Payment Type"
            value={offlineForm.type}
            onChange={(e) => setOfflineForm({ ...offlineForm, type: e.target.value })}
            options={[
              { value: 'cash', label: 'Cash Collected' },
              { value: 'other', label: 'Bank Transfer / Other' },
            ]}
          />
          <Input
            label="Receipt Note"
            value={offlineForm.note}
            onChange={(e) => setOfflineForm({ ...offlineForm, note: e.target.value })}
            placeholder="e.g. Collected by rider in Dharampeth"
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setOfflineOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Payment</Button>
          </div>
        </form>
      </Modal>

      <Modal open={Boolean(previewImg)} onClose={() => setPreviewImg(null)} title="Payment Proof Screenshot">
        {previewImg && <img src={previewImg} alt="Proof" className="mx-auto max-h-[70vh] rounded-lg" />}
      </Modal>
    </div>
  )
}
