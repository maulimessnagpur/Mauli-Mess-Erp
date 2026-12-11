import { useEffect, useState } from 'react'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import useAuth from '../../hooks/useAuth'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'

export default function AdminSettings() {
  const { user } = useAuth()
  const { settings, staff, updateSettings, addStaffMember, toggleStaffStatus } = useErp()
  const { success, error } = useToast()

  const isOwner = user?.role === 'super_admin'

  const [form, setForm] = useState(settings)
  const [staffForm, setStaffForm] = useState({
    name: '',
    mobile: '',
    role: 'delivery',
    area: 'Dharampeth, Sitabuldi',
  })

  useEffect(() => {
    setForm(settings)
  }, [settings])

  const handleSavePolicies = (e) => {
    e.preventDefault()
    try {
      updateSettings(
        {
          extraTiffinPrice: Number(form.extraTiffinPrice),
          extraTiffinCutoffMinutes: Number(form.extraTiffinCutoffMinutes),
          skipDayPolicy: form.skipDayPolicy,
          pauseApprovalRequired: Boolean(form.pauseApprovalRequired),
          screenshotRequired: Boolean(form.screenshotRequired),
          supportPhone: (form.supportPhone || '').trim(),
          whatsappNumber: (form.whatsappNumber || '').trim(),
        },
        user?.role
      )
      success('Mess meal & operational policies updated!')
    } catch (err) {
      error(err.message)
    }
  }

  const handleAddStaff = (e) => {
    e.preventDefault()
    addStaffMember(staffForm)
    success(`Added ${staffForm.name} (${staffForm.role})`)
    setStaffForm({ name: '', mobile: '', role: 'delivery', area: 'Dharampeth, Sitabuldi' })
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Mess Policies &amp; Staff
          </h1>
          <p className="text-sm text-stone-500">
            Configure skip-day policies, extra tiffin rates, and Nagpur staff accounts.
          </p>
        </div>

      </div>

      {/* Meal & Operational Policies */}
      <form onSubmit={handleSavePolicies} className="space-y-4 rounded-xl border border-stone-200 bg-white p-5">
        <h2 className="text-base font-bold text-stone-900">Meal &amp; Operational Policies</h2>

        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Extra Tiffin Charge (₹)"
            type="number"
            min={1}
            value={form.extraTiffinPrice}
            onChange={(e) => setForm({ ...form, extraTiffinPrice: e.target.value })}
            required
          />
          <Input
            label="Request Cutoff (Minutes Before)"
            type="number"
            min={30}
            value={form.extraTiffinCutoffMinutes}
            onChange={(e) => setForm({ ...form, extraTiffinCutoffMinutes: e.target.value })}
            required
          />
          <Select
            label="Skipped-Day Policy"
            value={form.skipDayPolicy}
            onChange={(e) => setForm({ ...form, skipDayPolicy: e.target.value })}
            options={[
              { value: 'extend_end_date', label: 'Extend Membership End Date (+1 day)' },
              { value: 'create_credit', label: 'Create Wallet Credit for Next Renewal' },
              { value: 'no_change', label: 'No Price or Date Adjustment' },
            ]}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Support Phone Number"
            type="tel"
            placeholder="e.g. +91 98230 12345"
            value={form.supportPhone || ''}
            onChange={(e) => setForm({ ...form, supportPhone: e.target.value })}
          />
          <Input
            label="WhatsApp Number (with country code)"
            type="tel"
            placeholder="e.g. 919823012345"
            value={form.whatsappNumber || ''}
            onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
          />
        </div>

        <div className="flex flex-col gap-2 pt-1 text-sm text-stone-700">
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.pauseApprovalRequired}
              onChange={(e) => setForm({ ...form, pauseApprovalRequired: e.target.checked })}
            />
            Require admin approval for multi-day pause requests
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.screenshotRequired}
              onChange={(e) => setForm({ ...form, screenshotRequired: e.target.checked })}
            />
            Require payment screenshot upload along with UTR
          </label>
        </div>

        <Button type="submit">Save Meal Policies</Button>
      </form>

      {/* Staff Management */}
      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={handleAddStaff} className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 lg:col-span-4">
          <h2 className="text-base font-bold text-stone-900">Add Staff / Rider</h2>
          <Input
            label="Staff Name"
            value={staffForm.name}
            onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
            required
          />
          <Input
            label="Mobile Number"
            pattern="[0-9]{10}"
            value={staffForm.mobile}
            onChange={(e) => setStaffForm({ ...staffForm, mobile: e.target.value })}
            required
          />
          <Select
            label="Role"
            value={staffForm.role}
            onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}
            options={[
              { value: 'delivery', label: 'Delivery Rider' },
              { value: 'manager', label: 'Manager' },
              ...(isOwner ? [{ value: 'admin', label: 'Admin' }] : []),
            ]}
          />
          <Input
            label="Assigned Nagpur Zones"
            value={staffForm.area}
            onChange={(e) => setStaffForm({ ...staffForm, area: e.target.value })}
            required
          />
          <Button type="submit" className="w-full">Add Staff Member</Button>
        </form>

        <div className="rounded-xl border border-stone-200 bg-white p-5 lg:col-span-8">
          <h2 className="mb-3 text-base font-bold text-stone-900">Mauli Mess Staff Directory</h2>
          {staff.length === 0 ? (
            <EmptyState
              title="No staff or delivery riders added yet"
              description="Use the form on the left to add delivery riders, managers, or admin staff."
            />
          ) : (
          <div className="divide-y divide-stone-100">
            {staff.map((member) => (
              <div key={member.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-stone-900">{member.name}</span>
                    <Badge status={member.status} />
                  </div>
                  <p className="text-xs text-stone-500">
                    <span className="capitalize">{member.role.replace('_', ' ')}</span> · {member.mobile} · {member.area}
                  </p>
                </div>
                {member.role !== 'super_admin' && (
                  <Button size="sm" variant="secondary" onClick={() => toggleStaffStatus(member.id)}>
                    {member.status === 'active' ? 'Deactivate' : 'Activate'}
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
