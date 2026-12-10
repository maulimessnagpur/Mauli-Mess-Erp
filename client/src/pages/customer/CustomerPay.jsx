import { useState } from 'react'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Table from '../../components/ui/Table'
import UpiQrCard from '../../components/UpiQrCard'
import useAuth from '../../hooks/useAuth'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'

export default function CustomerPay() {
  const { user } = useAuth()
  const { payments, settings, getCustomerForUser, submitPaymentProof } = useErp()
  const { success, error } = useToast()

  const customer = getCustomerForUser(user)
  const pendingDue = Math.max(0, (customer?.monthlyCharges || 0) - (customer?.paidAmount || 0))
  const myPayments = payments.filter((p) => p.customerId === customer?.id)

  const [amount, setAmount] = useState(pendingDue || 1000)
  const [utr, setUtr] = useState('')
  const [note, setNote] = useState('')
  const [screenshot, setScreenshot] = useState(null)

  if (!customer) return null

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/jpg'].includes(file.type)) {
      error('Please upload a JPG or PNG screenshot.')
      return
    }
    const reader = new FileReader()
    reader.onload = () => setScreenshot(reader.result)
    reader.readAsDataURL(file)
  }

  const handleSubmit = (e) => {
    e.preventDefault()
    try {
      submitPaymentProof({
        customerId: customer.id,
        amount,
        utr,
        screenshot,
        note,
      })
      success('UTR submitted! Payment remains Pending until verified by Admin.')
      setUtr('')
      setNote('')
      setScreenshot(null)
    } catch (err) {
      error(err.message)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-stone-900">UPI Payment &amp; Ledger</h1>
        <p className="mt-0.5 text-sm text-stone-500">
          Scan the official Mauli Mess UPI QR in your UPI app, then enter your 12-digit UTR for admin verification.
        </p>
      </div>

      {/* Balance Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs text-stone-500">Total Billed (Plan + Extras)</span>
          <p className="mt-1 text-xl font-bold tabular-nums text-stone-900">
            ₹{customer.monthlyCharges.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs text-stone-500">Verified Paid</span>
          <p className="mt-1 text-xl font-bold tabular-nums text-brand-700">
            ₹{customer.paidAmount.toLocaleString('en-IN')}
          </p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs text-stone-500">Amount Due</span>
          <p className="mt-1 text-xl font-bold tabular-nums text-amber-700">
            ₹{pendingDue.toLocaleString('en-IN')}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <UpiQrCard
            upiId={settings.upiId}
            merchantName={settings.upiMerchantName}
            amount={amount}
            qrImageUrl={settings.upiQrImageUrl}
          />
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 lg:col-span-7"
        >
          <h2 className="text-base font-bold text-stone-900">Submit Payment Proof</h2>
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            Important: Uploading a screenshot or UTR does not confirm payment automatically. Admin marks it Verified after checking the bank statement.
          </p>

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Paid Amount (₹)"
              type="number"
              min={1}
              value={amount}
              onChange={(e) => setAmount(Number(e.target.value))}
              required
            />
            <Input
              label="UTR / Reference Number"
              placeholder="e.g. 434519002311"
              value={utr}
              onChange={(e) => setUtr(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-stone-700">
              Payment Screenshot ({settings.screenshotRequired ? 'Required' : 'Optional'})
            </label>
            <input
              type="file"
              accept="image/png,image/jpeg,image/jpg"
              onChange={handleFileChange}
              className="block w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-xs text-stone-600 file:mr-3 file:rounded file:border-0 file:bg-brand-50 file:px-3 file:py-1 file:text-xs file:font-semibold file:text-brand-700"
            />
            {screenshot && (
              <img
                src={screenshot}
                alt="Payment proof preview"
                className="mt-2 h-28 rounded-lg border border-stone-200 object-contain"
              />
            )}
          </div>

          <Input
            label="Note (Optional)"
            placeholder="e.g. Paid via GPay for December cycle"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />

          <Button type="submit" className="w-full">
            Submit Proof for Verification
          </Button>
        </form>
      </div>

      {/* Payment History */}
      <div>
        <h2 className="mb-3 text-base font-bold text-stone-900">Payment History</h2>
        <Table
          rowKey="id"
          data={myPayments}
          columns={[
            { key: 'createdAt', header: 'Date' },
            {
              key: 'amount',
              header: 'Amount',
              render: (row) => <span className="font-semibold tabular-nums">₹{row.amount.toLocaleString('en-IN')}</span>,
            },
            { key: 'type', header: 'Method', render: (row) => <span className="uppercase">{row.type}</span> },
            { key: 'utr', header: 'UTR / Ref', render: (row) => <code className="font-mono text-xs">{row.utr}</code> },
            { key: 'status', header: 'Status', render: (row) => <Badge status={row.status} /> },
            { key: 'note', header: 'Admin / Note' },
          ]}
        />
      </div>
    </div>
  )
}
