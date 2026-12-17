import { useMemo, useState } from 'react'
import { Plus, Search } from 'lucide-react'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import Select from '../../components/ui/Select'
import Table from '../../components/ui/Table'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'
import { NAGPUR_CENTER } from '../../data/nagpurZones'

export default function AdminCustomers() {
  const { customers, plans, payments, deliveries, requests, activeDeliveryZones, addCustomer, updateCustomer } = useErp()
  const zoneOptions = activeDeliveryZones || []
  const { success, error } = useToast()

  const [search, setSearch] = useState('')
  const [areaFilter, setAreaFilter] = useState('all')
  const [addOpen, setAddOpen] = useState(false)
  const [selectedCustomer, setSelectedCustomer] = useState(null)
  const [detailTab, setDetailTab] = useState('overview')

  const [newForm, setNewForm] = useState({
    name: '',
    mobile: '',
    area: 'Dharampeth',
    address: '',
    deliveryInstructions: '',
    planId: plans[0]?.id || 'plan-ld-daily',
    spiceLevel: 'medium',
  })

  const filtered = useMemo(() => {
    return customers.filter((c) => {
      if (areaFilter !== 'all' && c.area !== areaFilter) return false
      if (search.trim()) {
        const q = search.toLowerCase()
        return (
          c.name.toLowerCase().includes(q) ||
          c.mobile.includes(q) ||
          c.area.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [customers, areaFilter, search])

  const handleAdd = (e) => {
    e.preventDefault()
    const cleanMobile = String(newForm.mobile || '').replace(/\D/g, '')
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      error('Please enter a valid 10-digit Indian mobile number.')
      return
    }
    const zone = zoneOptions.find((z) => z.name === newForm.area) || zoneOptions[0]
    addCustomer({
      ...newForm,
      mobile: cleanMobile,
      lat: zone?.lat ?? NAGPUR_CENTER.lat,
      lng: zone?.lng ?? NAGPUR_CENTER.lng,
    })
    success(`Added ${newForm.name} (${newForm.area}, Nagpur)`)
    setAddOpen(false)
    setNewForm({
      name: '',
      mobile: '',
      area: 'Dharampeth',
      address: '',
      deliveryInstructions: '',
      planId: plans[0]?.id || 'plan-ld-daily',
      spiceLevel: 'medium',
    })
  }

  const toggleActive = (cust) => {
    const nextStatus = cust.status === 'active' ? 'inactive' : 'active'
    updateCustomer(cust.id, { status: nextStatus })
    success(`${cust.name} marked ${nextStatus}`)
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">Nagpur Customers</h1>
          <p className="text-sm text-stone-500">
            Manage subscriber records, meal slots (Lunch / Dinner), Nagpur pins, and account history.
          </p>
        </div>
        <Button onClick={() => setAddOpen(true)}>
          <Plus className="h-4 w-4" />
          Add Customer
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
          <input
            type="text"
            placeholder="Search by customer name, mobile, or Nagpur area..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full rounded-md border border-stone-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none"
          />
        </div>
        <select
          value={areaFilter}
          onChange={(e) => setAreaFilter(e.target.value)}
          className="rounded-md border border-stone-300 bg-white px-3 py-2 text-sm text-stone-800"
        >
          <option value="all">All {zoneOptions.length} Nagpur Zones</option>
          {zoneOptions.map((z) => (
            <option key={z.id} value={z.name}>
              {z.name}
            </option>
          ))}
        </select>
      </div>

      <Table
        rowKey="id"
        data={filtered}
        columns={[
          {
            key: 'name',
            header: 'Customer',
            render: (row) => (
              <div>
                <div className="font-semibold text-stone-900">{row.name}</div>
                <div className="font-mono text-xs text-stone-500">{row.mobile}</div>
              </div>
            ),
          },
          { key: 'area', header: 'Nagpur Zone' },
          {
            key: 'slots',
            header: 'Daily Tiffins',
            render: (row) => (
              <span className="text-xs text-stone-700">
                Lunch: <strong>{row.lunchQty}</strong> · Dinner: <strong>{row.dinnerQty}</strong>
              </span>
            ),
          },
          {
            key: 'membershipStatus',
            header: 'Membership',
            render: (row) => <Badge status={row.membershipStatus} />,
          },
          {
            key: 'balance',
            header: 'Pending Due',
            render: (row) => {
              const due = Math.max(0, (row.monthlyCharges || 0) - (row.paidAmount || 0))
              return (
                <span className={`font-semibold tabular-nums ${due > 0 ? 'text-amber-700' : 'text-brand-700'}`}>
                  ₹{due.toLocaleString('en-IN')}
                </span>
              )
            },
          },
          {
            key: 'actions',
            header: 'Actions',
            render: (row) => (
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setSelectedCustomer(row)
                    setDetailTab('overview')
                  }}
                >
                  Profile
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => toggleActive(row)}
                >
                  {row.status === 'active' ? 'Deactivate' : 'Activate'}
                </Button>
              </div>
            ),
          },
        ]}
      />

      {/* Add Customer Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Nagpur Customer"
        size="md"
      >
        <form onSubmit={handleAdd} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Input
              label="Full Name"
              value={newForm.name}
              onChange={(e) => setNewForm({ ...newForm, name: e.target.value })}
              required
            />
            <Input
              label="Mobile Number"
              type="tel"
              inputMode="numeric"
              pattern="[6-9][0-9]{9}"
              maxLength={10}
              placeholder="10-digit mobile number"
              value={newForm.mobile}
              onChange={(e) => setNewForm({ ...newForm, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) })}
              required
            />
          </div>
          <Select
            label="Nagpur Delivery Zone"
            value={newForm.area}
            onChange={(e) => setNewForm({ ...newForm, area: e.target.value })}
            options={zoneOptions.map((z) => ({ value: z.name, label: `${z.name} (${z.pincode})` }))}
          />
          <Input
            label="Street Address"
            value={newForm.address}
            onChange={(e) => setNewForm({ ...newForm, address: e.target.value })}
            required
          />
          <Input
            label="Delivery Instructions"
            value={newForm.deliveryInstructions}
            onChange={(e) => setNewForm({ ...newForm, deliveryInstructions: e.target.value })}
          />
          <Select
            label="Assign Plan"
            value={newForm.planId}
            onChange={(e) => setNewForm({ ...newForm, planId: e.target.value })}
            options={plans.map((p) => ({ value: p.id, label: `${p.name} — ₹${p.price}` }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Customer</Button>
          </div>
        </form>
      </Modal>

      {/* Customer Detail Modal with History Tabs */}
      <Modal
        open={Boolean(selectedCustomer)}
        onClose={() => setSelectedCustomer(null)}
        title={selectedCustomer ? `${selectedCustomer.name} — ${selectedCustomer.area}` : ''}
        size="lg"
      >
        {selectedCustomer && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-1.5 border-b border-stone-200 pb-3">
              {[
                { id: 'overview', label: 'Overview' },
                { id: 'payments', label: 'Payments' },
                { id: 'meals', label: 'Meal Requests' },
                { id: 'deliveries', label: 'Deliveries' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDetailTab(t.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                    detailTab === t.id ? 'bg-brand-600 text-white' : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {detailTab === 'overview' && (
              <div className="grid gap-3 text-sm sm:grid-cols-2">
                <div><strong>Mobile:</strong> {selectedCustomer.mobile}</div>
                <div><strong>Status:</strong> <Badge status={selectedCustomer.status} /></div>
                <div className="sm:col-span-2"><strong>Address:</strong> {selectedCustomer.address}</div>
                <div className="sm:col-span-2"><strong>Instructions:</strong> {selectedCustomer.deliveryInstructions || 'None'}</div>
                <div><strong>Spice:</strong> {selectedCustomer.spiceLevel}</div>
                <div><strong>Dietary:</strong> {selectedCustomer.dietaryNotes || 'Standard'}</div>
              </div>
            )}

            {detailTab === 'payments' && (
              <div className="space-y-2 text-xs">
                {payments
                  .filter((p) => p.customerId === selectedCustomer.id)
                  .map((p) => (
                    <div key={p.id} className="flex justify-between rounded-lg border border-stone-200 p-3">
                      <span>{p.createdAt} · UTR {p.utr}</span>
                      <span className="font-bold">₹{p.amount} (<Badge status={p.status} />)</span>
                    </div>
                  ))}
              </div>
            )}

            {detailTab === 'meals' && (
              <div className="space-y-2 text-xs">
                {requests
                  .filter((r) => r.customerId === selectedCustomer.id)
                  .map((r) => (
                    <div key={r.id} className="flex justify-between rounded-lg border border-stone-200 p-3">
                      <span className="capitalize">{r.type} ({r.slot}) · {r.startDate}</span>
                      <Badge status={r.status} />
                    </div>
                  ))}
              </div>
            )}

            {detailTab === 'deliveries' && (
              <div className="space-y-2 text-xs">
                {deliveries
                  .filter((d) => d.customerId === selectedCustomer.id)
                  .map((d) => (
                    <div key={d.id} className="flex justify-between rounded-lg border border-stone-200 p-3">
                      <span className="capitalize">{d.date} · {d.slot} ({d.area})</span>
                      <Badge status={d.status} />
                    </div>
                  ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
