import { useState } from 'react'
import { CheckCircle2, Mail, MapPin, MessageCircle, Phone } from 'lucide-react'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Select from '../../components/ui/Select'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'

export default function Contact() {
  const { settings, activeDeliveryZones, submitInquiry } = useErp()
  const zoneOptions = activeDeliveryZones || []
  const kitchenShort = (settings.kitchenHubLabel || 'Dharampeth, Nagpur').split(',')[0].trim() || 'Dharampeth'
  const { success, error } = useToast()
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [form, setForm] = useState({ name: '', mobile: '', area: 'Dharampeth', message: '' })

  const handleSubmit = async (e) => {
    e.preventDefault()
    const cleanMobile = String(form.mobile || '').replace(/\D/g, '')
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      error('Please enter a valid 10-digit mobile number.')
      return
    }
    setSubmitting(true)
    try {
      await submitInquiry({
        name: form.name,
        mobile: cleanMobile,
        area: form.area,
        message: form.message,
      })
      setForm((prev) => ({ ...prev, mobile: cleanMobile }))
      setSubmitted(true)
      success('Inquiry saved! Our Nagpur desk will call you shortly.')
    } catch (err) {
      error(err?.userMessage || err?.message || 'Could not send inquiry right now.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="border-b border-stone-200 pb-6">
        <span className="text-xs font-semibold uppercase tracking-wider text-brand-700">
          Mauli Mess Nagpur Desk
        </span>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-stone-900">Contact Us</h1>
        <p className="mt-1.5 text-sm text-stone-600">
          Questions about Nagpur zone coverage, bulk office tiffins, or custom spice preferences? Reach out directly.
        </p>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7">
          {submitted ? (
            <div className="rounded-2xl border border-brand-200 bg-white p-8 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-brand-600" />
              <h2 className="mt-3 text-xl font-bold text-stone-900">Message Received</h2>
              <p className="mt-1 text-sm text-stone-600">
                Our kitchen manager in {kitchenShort} will respond within a few hours.
              </p>
              <Button
                variant="secondary"
                className="mt-5"
                onClick={() => {
                  setSubmitted(false)
                  setForm({ name: '', mobile: '', area: 'Dharampeth', message: '' })
                }}
              >
                Send Another Inquiry
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-stone-200 bg-white p-6">
              <h2 className="text-lg font-bold text-stone-900">Send a Message</h2>
              <Input
                label="Full Name"
                placeholder="Your name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  label="Mobile Number"
                  type="tel"
                  inputMode="numeric"
                  pattern="[6-9][0-9]{9}"
                  maxLength={10}
                  placeholder="10-digit Nagpur mobile"
                  value={form.mobile}
                  onChange={(e) => setForm({ ...form, mobile: e.target.value.replace(/\D/g, '').slice(0, 10) })}
                  required
                />
                <Select
                  label="Nagpur Locality"
                  value={form.area}
                  onChange={(e) => setForm({ ...form, area: e.target.value })}
                  options={[
                    ...zoneOptions.map((z) => ({
                      value: z.name,
                      label: `${z.name} (${z.pincode})`,
                    })),
                    { value: 'Other / Request New Area', label: 'Other / Request New Area' },
                  ]}
                />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-stone-700">Message</label>
                <textarea
                  rows={4}
                  required
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="Tell us which meal slots (Lunch / Dinner) and locality you need..."
                  className="block w-full rounded-md border border-stone-300 px-3 py-2 text-sm text-stone-900 placeholder-stone-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
                />
              </div>
              <Button type="submit" className="w-full" loading={submitting}>
                Submit Inquiry
              </Button>
            </form>
          )}
        </div>

        <div className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-stone-200 bg-white p-6 space-y-5">
            <h2 className="text-lg font-bold text-stone-900">Direct Channels</h2>

            <div className="flex items-start gap-3">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
              <div className="text-sm">
                <div className="font-semibold text-stone-900">Phone Support</div>
                {settings.supportPhone ? (
                  <a href={`tel:${settings.supportPhone.replace(/\s+/g, '')}`} className="text-brand-700 hover:underline">
                    {settings.supportPhone}
                  </a>
                ) : (
                  <span className="text-stone-700">Available 9:30 AM – 9:30 PM</span>
                )}
                <p className="text-xs text-stone-500">9:30 AM – 9:30 PM daily</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
              <div className="text-sm">
                <div className="font-semibold text-stone-900">WhatsApp Desk</div>
                {(settings.whatsappNumber || settings.supportPhone) ? (
                  <a
                    href={`https://wa.me/${(settings.whatsappNumber || settings.supportPhone).replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-brand-700 hover:underline"
                  >
                    Message Mauli Mess Nagpur
                  </a>
                ) : (
                  <span className="text-stone-700">Message Mauli Mess Nagpur</span>
                )}
                <p className="text-xs text-stone-500">Quick response for route &amp; tiffin queries</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
              <div className="text-sm">
                <div className="font-semibold text-stone-900">Email</div>
                <p className="text-stone-700">{settings.supportEmail || '—'}</p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-700" />
              <div className="text-sm">
                <div className="font-semibold text-stone-900">Central Kitchen</div>
                <p className="text-stone-600">
                  {settings.kitchenAddress || 'Khare Town, Near Shankar Nagar Square, Dharampeth, Nagpur, Maharashtra 440010'}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
