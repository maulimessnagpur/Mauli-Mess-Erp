import { useState } from 'react'
import { Cloud, Crown } from 'lucide-react'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import UpiQrCard from '../../components/UpiQrCard'
import { erpApi } from '../../api/erp.api'
import useAuth from '../../hooks/useAuth'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'

export default function OwnerPaymentSettings() {
  const { user } = useAuth()
  const { settings, updateSettings } = useErp()
  const { success, error } = useToast()

  const [formDraft, setFormDraft] = useState({})
  const form = { ...settings, ...formDraft }
  const setForm = (updater) => {
    setFormDraft((prev) => {
      const current = { ...settings, ...prev }
      return typeof updater === 'function' ? updater(current) : updater
    })
  }
  const [uploadingQr, setUploadingQr] = useState(false)

  if (user?.role !== 'super_admin') {
    return null
  }

  const handleSaveOwnerPaymentDetails = (e) => {
    e.preventDefault()
    try {
      updateSettings(
        {
          upiId: form.upiId,
          upiMerchantName: form.upiMerchantName,
          upiQrImageUrl: form.upiQrImageUrl || null,
          bankAccountHolder: form.bankAccountHolder || '',
          bankName: form.bankName || '',
          bankAccountNumber: form.bankAccountNumber || '',
          bankIfsc: (form.bankIfsc || '').toUpperCase(),
          bankBranch: form.bankBranch || '',
        },
        user?.role
      )
      success('Official UPI QR & Bank Details updated!')
    } catch (err) {
      error(err.message)
    }
  }

  const handleQrUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/jpg', 'image/webp'].includes(file.type)) {
      error('Upload a PNG, JPG, or WEBP image for the UPI QR code.')
      return
    }
    setUploadingQr(true)
    try {
      const { qrUrl, storage } = await erpApi.uploadUpiQr(file)
      setForm((prev) => ({ ...prev, upiQrImageUrl: qrUrl }))
      updateSettings({ upiQrImageUrl: qrUrl }, user?.role)
      success(
        storage === 'cloudinary'
          ? 'Uploaded official Mauli Mess UPI QR to Cloudinary!'
          : 'Uploaded official Mauli Mess UPI QR image!'
      )
    } catch (err) {
      error(err?.userMessage || err?.message || 'Failed to upload QR image.')
    } finally {
      setUploadingQr(false)
      e.target.value = ''
    }
  }

  const handleRemoveQr = () => {
    try {
      setForm((prev) => ({ ...prev, upiQrImageUrl: null }))
      updateSettings({ upiQrImageUrl: null }, user?.role)
      success('Removed custom UPI QR image.')
    } catch (err) {
      error(err.message)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            UPI QR &amp; Bank Details
          </h1>
          <p className="text-sm text-stone-500">
            Owner-only payment destination settings displayed to customers during UPI &amp; bank transfers.
          </p>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-950">
          <Crown className="h-3.5 w-3.5 text-amber-700" />
          Owner (Super Admin) Exclusive
        </span>
      </div>

      <form onSubmit={handleSaveOwnerPaymentDetails} className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 lg:col-span-7">
          <h2 className="border-b border-stone-100 pb-3 text-base font-bold text-stone-900">
            UPI &amp; Bank Account Configuration
          </h2>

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
              label="Bank Account Holder Name"
              value={form.bankAccountHolder || ''}
              onChange={(e) => setForm({ ...form, bankAccountHolder: e.target.value })}
              placeholder="e.g. Mauli Mess Nagpur"
            />
            <Input
              label="Bank Name"
              value={form.bankName || ''}
              onChange={(e) => setForm({ ...form, bankName: e.target.value })}
              placeholder="e.g. State Bank of India"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Account Number"
              value={form.bankAccountNumber || ''}
              onChange={(e) => setForm({ ...form, bankAccountNumber: e.target.value })}
              placeholder="Enter A/C number"
            />
            <Input
              label="IFSC Code"
              value={form.bankIfsc || ''}
              onChange={(e) => setForm({ ...form, bankIfsc: e.target.value.toUpperCase() })}
              placeholder="e.g. SBIN0001234"
            />
            <Input
              label="Branch"
              value={form.bankBranch || ''}
              onChange={(e) => setForm({ ...form, bankBranch: e.target.value })}
              placeholder="e.g. Dharampeth, Nagpur"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-sm font-medium text-stone-700">
              <Cloud className="h-4 w-4 text-brand-700" />
              Upload / Replace Official UPI QR Image (Cloudinary)
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="file"
                accept="image/png,image/jpeg,image/jpg,image/webp"
                disabled={uploadingQr}
                onChange={handleQrUpload}
                className="text-xs text-stone-600 file:mr-3 file:rounded file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-brand-700 disabled:opacity-50"
              />
              {uploadingQr && (
                <span className="text-xs font-medium text-brand-700">Uploading QR to Cloudinary...</span>
              )}
              {form.upiQrImageUrl && !uploadingQr && (
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  onClick={handleRemoveQr}
                >
                  Remove QR Image
                </Button>
              )}
            </div>
          </div>

          <Button type="submit" disabled={uploadingQr}>
            Save UPI QR &amp; Bank Details
          </Button>
        </div>

        <div className="lg:col-span-5">
          <UpiQrCard
            upiId={form.upiId}
            merchantName={form.upiMerchantName}
            qrImageUrl={form.upiQrImageUrl}
            bankDetails={form}
          />
        </div>
      </form>
    </div>
  )
}
