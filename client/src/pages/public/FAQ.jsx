import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, ChevronUp, Search } from 'lucide-react'
import Button from '../../components/ui/Button'
import useErp from '../../hooks/useErp'

const CATEGORIES = ['All', 'Meals & Plans', 'Nagpur Delivery', 'Skip & Pause', 'UPI Payments']

function formatCutoff(minutes) {
  const mins = Math.max(0, Number(minutes ?? 120))
  if (mins % 60 === 0 && mins >= 60) {
    const hrs = mins / 60
    return `${hrs} ${hrs === 1 ? 'hour' : 'hours'} (${mins} minutes)`
  }
  return `${mins} minutes`
}

export default function FAQ() {
  const { settings, plans, activeDeliveryZones } = useErp()
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [openIndex, setOpenIndex] = useState(0)

  const kitchenShort =
    (settings?.kitchenHubLabel || 'Dharampeth, Nagpur').split(',')[0].trim() || 'Dharampeth'

  const resolvedFaqItems = useMemo(() => {
    const lunchWin = settings?.lunchWindow || '12:30 PM – 2:30 PM'
    const dinnerWin = settings?.dinnerWindow || '8:00 PM – 10:00 PM'
    const extraPrice = Number(settings?.extraTiffinPrice ?? 75)
    const cutoffText = formatCutoff(settings?.extraTiffinCutoffMinutes ?? 120)
    const skipPolicy = settings?.skipDayPolicy || settings?.skip_day_policy || 'extend_end_date'
    const minSkipDays = Number(settings?.minSkipDaysForExtension ?? 3)
    const skipExtendDays = Number(settings?.skipExtensionDays ?? 0)
    const pauseNeedsApproval = settings?.pauseApprovalRequired !== false
    const suspensionDays = Number(settings?.suspension_threshold_days ?? 7)
    const proofRequired = Boolean(settings?.screenshotRequired || settings?.payment_proof_required)
    const upiId = (settings?.upiId || '').trim()

    const activePlans = (plans || []).filter((p) => p.active !== false)
    const planSummary =
      activePlans.length > 0
        ? `Yes. We offer ${activePlans
            .map((p) => `${p.name} (₹${Number(p.price).toLocaleString('en-IN')} / ${p.durationDays} days)`)
            .join(', ')} across Lunch + Dinner, Lunch Only, or Dinner Only options.`
        : 'Yes. You can choose Lunch + Dinner, Lunch Only, or Dinner Only under either a 7-day Daily cycle or a Mon–Sat cycle.'

    const zoneNames = activeDeliveryZones.map((z) => z.name)
    const areaAnswer = zoneNames.length
      ? `We currently deliver across ${zoneNames.length} active Nagpur ${
          zoneNames.length === 1 ? 'zone' : 'zones'
        }: ${zoneNames.join(', ')}.`
      : 'Check our Nagpur Zones page for currently active delivery areas.'

    let skipPolicyDetail = ''
    if (skipPolicy === 'extend_end_date') {
      const extendDesc =
        skipExtendDays > 0
          ? `by ${skipExtendDays} ${skipExtendDays === 1 ? 'day' : 'days'}`
          : 'by the exact number of approved skipped days'
      skipPolicyDetail = `Under our active policy, your membership validity is extended ${extendDesc} once total approved skipped days in your cycle exceed ${minSkipDays} days.`
    } else if (skipPolicy === 'create_credit') {
      skipPolicyDetail = `Under our active policy, approved skipped days add ₹${extraPrice.toLocaleString(
        'en-IN'
      )} per day as wallet credit toward your next renewal.`
    } else {
      skipPolicyDetail =
        'Skip requests notify the kitchen in advance so food is not wasted, without changing your validity dates.'
    }

    const pauseRule = pauseNeedsApproval
      ? 'Multi-day pauses are reviewed by Admin before taking effect.'
      : 'Multi-day pauses are approved automatically.'

    return [
      {
        category: 'Meals & Plans',
        question: 'Is Mauli Mess 100% Pure Vegetarian?',
        answer: `Yes. Mauli Mess is strictly 100% Pure Veg with dedicated vegetarian prep counters, cooking vessels, and packing lines for Lunch (${lunchWin}) and Dinner (${dinnerWin}).`,
      },
      {
        category: 'Meals & Plans',
        question: 'Can I subscribe to Lunch only or Dinner only?',
        answer: planSummary,
      },
      {
        category: 'Nagpur Delivery',
        question: 'Which Nagpur areas do you deliver to?',
        answer: areaAnswer,
      },
      {
        category: 'Nagpur Delivery',
        question: 'How do you locate my exact building or hostel gate?',
        answer:
          'During registration or in Profile settings, you can pick your Nagpur zone and pinpoint your exact street or landmark using OpenStreetMap (Nominatim) plus add gate/watchman instructions.',
      },
      {
        category: 'Skip & Pause',
        question: 'Can I skip a single meal or pause my tiffin when travelling?',
        answer: `Yes. Submit a Skip or Pause request from your Customer Portal at least ${cutoffText} before the meal window. ${skipPolicyDetail} ${pauseRule}`,
      },
      {
        category: 'Skip & Pause',
        question: 'How do extra guest tiffins work?',
        answer: `You can request extra Lunch or Dinner tiffins from the Requests page at ₹${extraPrice.toLocaleString(
          'en-IN'
        )} per tiffin (minimum ${cutoffText} before the meal window). Once approved, extra charges are added to your account ledger.`,
      },
      {
        category: 'UPI Payments',
        question: 'Why is there no Razorpay or card checkout?',
        answer: `Mauli Mess uses direct Admin UPI QR payments${
          upiId ? ` (${upiId})` : ''
        } to keep monthly pricing affordable with zero gateway commission. Pay to our official UPI ID via GPay, PhonePe, or Paytm and submit your UTR reference${
          proofRequired ? ' with payment screenshot' : ''
        }.`,
      },
      {
        category: 'UPI Payments',
        question: 'When does a submitted payment show as Verified?',
        answer: `Submitting a UTR marks the payment as Pending. Our admin verifies the transaction against the actual UPI bank statement and marks it Verified or Rejected with a note. Balances unpaid beyond ${suspensionDays} days from cycle start may pause service.`,
      },
    ]
  }, [settings, plans, activeDeliveryZones])

  const filtered = useMemo(() => {
    return resolvedFaqItems.filter((item) => {
      if (category !== 'All' && item.category !== category) return false
      if (search.trim()) {
        const q = search.toLowerCase()
        return item.question.toLowerCase().includes(q) || item.answer.toLowerCase().includes(q)
      }
      return true
    })
  }, [resolvedFaqItems, search, category])

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="border-b border-stone-200 pb-6">
        <span className="text-xs font-semibold uppercase tracking-wider text-brand-700">
          Help &amp; Policies
        </span>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-stone-900">
          Frequently Asked Questions
        </h1>
        <p className="mt-1.5 text-sm text-stone-600">
          Everything about Nagpur deliveries, Lunch &amp; Dinner plans, meal skips, and UPI verification.
        </p>
      </div>

      {/* Search & Category Filter */}
      <div className="mt-6 space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-stone-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search questions (e.g. UPI, Nagpur, skip, extra tiffin)..."
            className="w-full rounded-lg border border-stone-300 bg-white py-2.5 pl-10 pr-4 text-sm text-stone-900 placeholder-stone-400 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat)
                setOpenIndex(0)
              }}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                category === cat
                  ? 'bg-brand-600 text-white'
                  : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Accordion */}
      <div className="mt-6 space-y-3">
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
            No matching questions found. Try another keyword or contact our Nagpur desk.
          </div>
        ) : (
          filtered.map((faq, idx) => {
            const isOpen = openIndex === idx
            return (
              <div key={faq.question} className="rounded-xl border border-stone-200 bg-white">
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                >
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wide text-brand-700">
                      {faq.category}
                    </span>
                    <p className="mt-0.5 text-sm font-semibold text-stone-900">{faq.question}</p>
                  </div>
                  {isOpen ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-stone-500" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-stone-500" />
                  )}
                </button>
                {isOpen && (
                  <div className="border-t border-stone-100 px-5 pb-4 pt-3 text-sm leading-relaxed text-stone-600">
                    {faq.answer}
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      <div className="mt-10 flex flex-col justify-between gap-4 rounded-xl border border-brand-200 bg-brand-50/70 p-6 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-bold text-stone-900">Still have a question?</h2>
          <p className="mt-0.5 text-xs text-stone-600">
            Reach our {kitchenShort} desk directly on phone or WhatsApp.
          </p>
        </div>
        <Link to="/contact">
          <Button>Contact Nagpur Desk</Button>
        </Link>
      </div>
    </div>
  )
}
