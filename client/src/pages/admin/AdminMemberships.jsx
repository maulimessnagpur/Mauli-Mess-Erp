import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import CalendarDatePicker from '../../components/ui/CalendarDatePicker'
import { formatReadableDate } from '../../utils/utils'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import Select from '../../components/ui/Select'
import Table from '../../components/ui/Table'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'

function addDaysIso(isoStr, days) {
  if (!isoStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoStr)) return ''
  const d = new Date(`${isoStr}T12:00:00`)
  d.setDate(d.getDate() + Number(days || 0))
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export default function AdminMemberships() {
  const { customers, plans, today, assignOrRenewMembership } = useErp()
  const { success } = useToast()

  const [statusFilter, setStatusFilter] = useState('all')
  const [renewModal, setRenewModal] = useState(null)
  const [renewForm, setRenewForm] = useState({ planId: '', startDate: today, adjustment: 0, reason: '' })

  const filteredCustomers = customers.filter((c) =>
    statusFilter === 'all' ? true : c.membershipStatus === statusFilter
  )

  const selectedRenewPlan = useMemo(
    () => plans.find((p) => p.id === renewForm.planId) || null,
    [plans, renewForm.planId]
  )

  const previewEndDate = useMemo(() => {
    if (!selectedRenewPlan || !renewForm.startDate) return ''
    return addDaysIso(renewForm.startDate, selectedRenewPlan.durationDays || 30)
  }, [selectedRenewPlan, renewForm.startDate])

  const openRenew = (customer) => {
    setRenewModal(customer)
    setRenewForm({
      planId: customer.planId || plans[0]?.id || '',
      startDate: customer.startDate || today,
      adjustment: 0,
      reason: '',
    })
  }

  const handleRenewSubmit = (e) => {
    e.preventDefault()
    assignOrRenewMembership(renewModal.id, renewForm)
    success(`Membership updated for ${renewModal.name}`)
    setRenewModal(null)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Customer Memberships
          </h1>
          <p className="text-sm text-stone-500">
            Manage active Nagpur subscriber cycles, start/end dates, renewals, and authorized price adjustments.
          </p>
        </div>

        <Link to="/admin/plans">
          <Button size="sm" variant="secondary">
            Manage Subscription Plans →
          </Button>
        </Link>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {['all', 'active', 'pending_payment', 'paused', 'expired'].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${
              statusFilter === st
                ? 'bg-stone-900 text-white'
                : 'border border-stone-200 bg-white text-stone-600'
            }`}
          >
            {st.replace('_', ' ')}
          </button>
        ))}
      </div>

      <Table
        rowKey="id"
        data={filteredCustomers}
        columns={[
          { key: 'name', header: 'Customer' },
          {
            key: 'planId',
            header: 'Plan',
            render: (row) => plans.find((p) => p.id === row.planId)?.name || 'Custom',
          },
          { key: 'startDate', header: 'Start' },
          { key: 'endDate', header: 'End / Renewal' },
          {
            key: 'monthlyCharges',
            header: 'Charge',
            render: (row) => <span className="tabular-nums">₹{row.monthlyCharges.toLocaleString('en-IN')}</span>,
          },
          {
            key: 'membershipStatus',
            header: 'Status',
            render: (row) => <Badge status={row.membershipStatus} />,
          },
          {
            key: 'actions',
            header: 'Action',
            render: (row) => (
              <Button size="sm" variant="secondary" onClick={() => openRenew(row)}>
                Renew / Adjust
              </Button>
            ),
          },
        ]}
      />

      <Modal
        open={Boolean(renewModal)}
        onClose={() => setRenewModal(null)}
        title={`Renew / Adjust — ${renewModal?.name || ''}`}
      >
        <form onSubmit={handleRenewSubmit} className="space-y-4">
          <Select
            label="Plan"
            value={renewForm.planId}
            onChange={(e) => setRenewForm({ ...renewForm, planId: e.target.value })}
            options={plans.map((p) => ({ value: p.id, label: `${p.name} — ₹${p.price}` }))}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <CalendarDatePicker
              label="Tiffin Start Date"
              value={renewForm.startDate}
              onChange={(nextDate) => setRenewForm({ ...renewForm, startDate: nextDate })}
              required
            />
            <Input
              label="Authorized Adjustment (₹, +/-)"
              type="number"
              value={renewForm.adjustment}
              onChange={(e) => setRenewForm({ ...renewForm, adjustment: Number(e.target.value) })}
            />
          </div>
          {previewEndDate && (
            <p className="rounded-lg bg-stone-50 px-3 py-2 text-xs text-stone-600">
              Cycle dates:{' '}
              <span className="font-semibold text-stone-900">
                {formatReadableDate(renewForm.startDate)}
              </span>{' '}
              →{' '}
              <span className="font-semibold text-stone-900">
                {formatReadableDate(previewEndDate)}
              </span>{' '}
              ({selectedRenewPlan?.durationDays || 30} days)
            </p>
          )}
          <Input
            label="Adjustment Reason (Optional)"
            placeholder="e.g. Discount for pause days"
            value={renewForm.reason}
            onChange={(e) => setRenewForm({ ...renewForm, reason: e.target.value })}
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRenewModal(null)}>
              Cancel
            </Button>
            <Button type="submit">Confirm Renewal</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
