import { useState } from 'react'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import UpiQrCard from '../../components/UpiQrCard'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'

export default function AdminSettings() {
  const { settings, staff, updateSettings, addStaffMember, toggleStaffStatus, resetDemoData } = useErp()
  const { success, error } = useToast()

  const [form, setForm] = useState(settings)
  const [staffForm, setStaffForm] = useState({
    name: '',
    mobile: '',
    role: 'delivery',
    area: 'Dharampeth, Sitabuldi',
  })

  const handleSaveSettings = (e) => {
    e.preventDefault()
    updateSettings({
      ...form,
      extraTiffinPrice: Number(form.extraTiffinPrice),
      extraTiffinCutoffMinutes: Number(form.extraTiffinCutoffMinutes),
    })
    success('Mess policies & UPI QR settings updated!')
  }

  const handleQrUpload = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/jpg'].includes(file.type)) {
      error('Upload a PNG or JPG image for the UPI QR code.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      setForm((prev) => ({ ...prev, upiQrImageUrl: reader.result }))
      updateSettings({ upiQrImageUrl: reader.result })
      success('Uploaded official Mauli Mess UPI QR image!')
    }
    reader.readAsDataURL(file)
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
            Mess Settings, UPI QR &amp; Staff
          </h1>
          <p className="text-sm text-stone-500">
            Configure skip-day policies, extra tiffin rates, official UPI QR, and Nagpur staff accounts.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            resetDemoData()
            success('Demo Nagpur ERP dataset restored to defaults.')
          }}
        >
          Reset Demo Data
        </Button>
      </div>

      <form onSubmit={handleSaveSettings} className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 lg:col-span-7">
          <h2 className="text-base font-bold text-stone-900">Meal &amp; Billing Policies</h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Official UPI ID"
              value={form.upiId}
              onChange={(e) => setForm({ ...form, upiId: e.target.value })}
              required
            />
            <Input
              label="UPI Merchant Name"
              value={form.upiMerchantName}
              onChange={(e) => setForm({ ...form, upiMerchantName: e.target.value })}
              required
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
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
          </div>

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

          <div>
            <label className="mb-1 block text-sm font-medium text-stone-700">
              Upload / Replace Official UPI QR Image (Optional)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="file"
                accept="image/png,image/jpeg,image/jpg"
                onChange={handleQrUpload}
                className="text-xs text-stone-600 file:mr-3 file:rounded file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-brand-700"
              />
              {form.upiQrImageUrl && (
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    setForm((prev) => ({ ...prev, upiQrImageUrl: null }))
                    updateSettings({ upiQrImageUrl: null })
                  }}
                >
                  Remove QR Image
                </Button>
              )}
            </div>
          </div>

          <Button type="submit">Save Settings</Button>
        </div>

        <div className="lg:col-span-5">
          <UpiQrCard
            upiId={form.upiId}
            merchantName={form.upiMerchantName}
            qrImageUrl={form.upiQrImageUrl}
          />
        </div>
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
              { value: 'admin', label: 'Admin' },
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
        </div>
      </div>
    </div>
  )
}
