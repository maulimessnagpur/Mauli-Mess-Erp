import { useState } from 'react'
import { Plus } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import Select from '../../components/ui/Select'
import Table from '../../components/ui/Table'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'

export default function AdminMemberships() {
  const { customers, plans, today, assignOrRenewMembership, savePlan } = useErp()
  const { success } = useToast()

  const [tab, setTab] = useState('memberships') // memberships | plans
  const [statusFilter, setStatusFilter] = useState('all')
  const [renewModal, setRenewModal] = useState(null)
  const [renewForm, setRenewForm] = useState({ planId: '', startDate: today, adjustment: 0, reason: '' })

  const [planModal, setPlanModal] = useState(false)
  const [planForm, setPlanForm] = useState({
    name: '',
    description: '',
    slotsType: 'both',
    schedule: 'mon_sat',
    durationDays: 30,
    price: 3000,
  })

  const filteredCustomers = customers.filter((c) =>
    statusFilter === 'all' ? true : c.membershipStatus === statusFilter
  )

  const openRenew = (customer) => {
    setRenewModal(customer)
    setRenewForm({
      planId: customer.planId,
      startDate: today,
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

  const handleCreatePlan = (e) => {
    e.preventDefault()
    const slots =
      planForm.slotsType === 'both'
        ? ['lunch', 'dinner']
        : planForm.slotsType === 'lunch'
          ? ['lunch']
          : ['dinner']
    savePlan({
      name: planForm.name,
      description: planForm.description,
      slots,
      schedule: planForm.schedule,
      durationDays: Number(planForm.durationDays),
      price: Number(planForm.price),
      popular: false,
    })
    success(`Plan "${planForm.name}" saved!`)
    setPlanModal(false)
    setPlanForm({
      name: '',
      description: '',
      slotsType: 'both',
      schedule: 'mon_sat',
      durationDays: 30,
      price: 3000,
    })
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Memberships &amp; Plans
          </h1>
          <p className="text-sm text-stone-500">
            Manage Nagpur monthly cycles, renewals, price adjustments, and Lunch/Dinner plans.
          </p>
        </div>

        <div className="flex gap-2">
          <div className="inline-flex rounded-lg border border-stone-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setTab('memberships')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                tab === 'memberships' ? 'bg-brand-600 text-white' : 'text-stone-600'
              }`}
            >
              Memberships
            </button>
            <button
              type="button"
              onClick={() => setTab('plans')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                tab === 'plans' ? 'bg-brand-600 text-white' : 'text-stone-600'
              }`}
            >
              Plans ({plans.length})
            </button>
          </div>
          {tab === 'plans' && (
            <Button size="sm" onClick={() => setPlanModal(true)}>
              <Plus className="h-4 w-4" />
              New Plan
            </Button>
          )}
        </div>
      </div>

      {tab === 'memberships' ? (
        <>
          <div className="flex flex-wrap gap-1.5">
            {['all', 'active', 'paused', 'expired'].map((st) => (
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
                {st}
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
        </>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {plans.map((p) => (
            <div key={p.id} className="rounded-xl border border-stone-200 bg-white p-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-stone-900">{p.name}</h2>
                {p.popular && <Badge status="active">Popular</Badge>}
              </div>
              <p className="mt-1 text-xs text-stone-600">{p.description}</p>
              <p className="mt-3 text-xl font-bold tabular-nums text-stone-900">
                ₹{p.price.toLocaleString('en-IN')} <span className="text-xs font-normal text-stone-500">/ {p.durationDays}d</span>
              </p>
              <p className="mt-1 text-xs capitalize text-brand-700">
                Slots: {p.slots.join(' + ')} · {p.schedule === 'daily' ? 'Daily' : 'Mon–Sat'}
              </p>
            </div>
          ))}
        </div>
      )}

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
            <Input
              label="Start Date"
              type="date"
              value={renewForm.startDate}
              onChange={(e) => setRenewForm({ ...renewForm, startDate: e.target.value })}
              required
            />
            <Input
              label="Authorized Adjustment (₹, +/-)"
              type="number"
              value={renewForm.adjustment}
              onChange={(e) => setRenewForm({ ...renewForm, adjustment: Number(e.target.value) })}
            />
          </div>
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

      <Modal
        open={planModal}
        onClose={() => setPlanModal(false)}
        title="Create Lunch / Dinner Plan"
      >
        <form onSubmit={handleCreatePlan} className="space-y-4">
          <Input
            label="Plan Name"
            placeholder="e.g. Corporate Lunch Pack"
            value={planForm.name}
            onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
            required
          />
          <Input
            label="Description"
            value={planForm.description}
            onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
            required
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <Select
              label="Meal Slots"
              value={planForm.slotsType}
              onChange={(e) => setPlanForm({ ...planForm, slotsType: e.target.value })}
              options={[
                { value: 'both', label: 'Lunch + Dinner' },
                { value: 'lunch', label: 'Lunch Only' },
                { value: 'dinner', label: 'Dinner Only' },
              ]}
            />
            <Select
              label="Schedule"
              value={planForm.schedule}
              onChange={(e) => setPlanForm({ ...planForm, schedule: e.target.value })}
              options={[
                { value: 'mon_sat', label: 'Mon–Sat' },
                { value: 'daily', label: 'Daily (7 Days)' },
              ]}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Duration (Days)"
              type="number"
              min={1}
              value={planForm.durationDays}
              onChange={(e) => setPlanForm({ ...planForm, durationDays: e.target.value })}
              required
            />
            <Input
              label="Price (₹)"
              type="number"
              min={100}
              value={planForm.price}
              onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })}
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setPlanModal(false)}>
              Cancel
            </Button>
            <Button type="submit">Create Plan</Button>
          </div>
        </form>
      </Modal>
    </div>
  )
}
