import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ChevronDown, ChevronUp, Search } from 'lucide-react'
import Button from '../../components/ui/Button'
import useErp from '../../hooks/useErp'

const FAQ_ITEMS = [
  {
    category: 'Meals & Plans',
    question: 'Is Mauli Mess 100% Pure Vegetarian?',
    answerKey: 'pure_veg',
  },
  {
    category: 'Meals & Plans',
    question: 'Can I subscribe to Lunch only or Dinner only?',
    answer: 'Yes. You can choose Lunch + Dinner, Lunch Only, or Dinner Only under either a 7-day Daily cycle or a Mon–Sat cycle.',
  },
  {
    category: 'Nagpur Delivery',
    question: 'Which Nagpur areas do you deliver to?',
    answerKey: 'areas',
  },
  {
    category: 'Nagpur Delivery',
    question: 'How do you locate my exact building or hostel gate?',
    answer: 'During registration or in Profile settings, you can pick your Nagpur zone and pinpoint your exact street or landmark using OpenStreetMap (Nominatim) plus add gate/watchman instructions.',
  },
  {
    category: 'Skip & Pause',
    question: 'Can I skip a single meal or pause my tiffin when travelling?',
    answer: 'Yes. Submit a Skip or Pause request from your Customer Portal before the cutoff window. Under our active extend-end-date policy, approved skipped days extend your membership validity.',
  },
  {
    category: 'Skip & Pause',
    question: 'How do extra guest tiffins work?',
    answer: 'You can request extra Lunch or Dinner tiffins from the Requests page at ₹75 per tiffin (minimum 2 hours before the meal window). Once approved, extra charges are added to your account ledger.',
  },
  {
    category: 'UPI Payments',
    question: 'Why is there no Razorpay or card checkout?',
    answer: 'Mauli Mess uses direct Admin UPI QR payments to keep monthly pricing affordable with zero gateway commission. Pay to our official UPI ID via GPay, PhonePe, or Paytm and submit your UTR reference.',
  },
  {
    category: 'UPI Payments',
    question: 'When does a submitted payment show as Verified?',
    answer: 'Submitting a UTR marks the payment as Pending. Our admin verifies the transaction against the actual UPI bank statement and marks it Verified or Rejected with a note.',
  },
]

const CATEGORIES = ['All', 'Meals & Plans', 'Nagpur Delivery', 'Skip & Pause', 'UPI Payments']

export default function FAQ() {
  const { settings, activeDeliveryZones } = useErp()
  const kitchenShort = (settings?.kitchenHubLabel || 'Dharampeth, Nagpur').split(',')[0].trim() || 'Dharampeth'
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [openIndex, setOpenIndex] = useState(0)

  const resolvedFaqItems = useMemo(() => {
    const names = activeDeliveryZones.map((z) => z.name)
    const areaAnswer = names.length
      ? `We currently deliver across ${names.length} active Nagpur ${names.length === 1 ? 'zone' : 'zones'}: ${names.join(', ')}.`
      : 'Check our Nagpur Zones page for currently active delivery areas.'
    const lunchWin = settings?.lunchWindow || '12:30 PM – 2:30 PM'
    const dinnerWin = settings?.dinnerWindow || '8:00 PM – 10:00 PM'
    return FAQ_ITEMS.map((item) => {
      if (item.answerKey === 'areas') return { ...item, answer: areaAnswer }
      if (item.answerKey === 'pure_veg') {
        return {
          ...item,
          answer: `Yes. Mauli Mess is strictly 100% Pure Veg with dedicated vegetarian prep counters, cooking vessels, and packing lines for Lunch (${lunchWin}) and Dinner (${dinnerWin}).`,
        }
      }
      return item
    })
  }, [activeDeliveryZones, settings?.lunchWindow, settings?.dinnerWindow])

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
