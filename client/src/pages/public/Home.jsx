import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  HeartHandshake,
  Leaf,
  MapPin,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Truck,
  Utensils,
} from 'lucide-react'
import Button from '../../components/ui/Button'
import PureVegBadge from '../../components/PureVegBadge'
import useAuth from '../../hooks/useAuth'
import useErp from '../../hooks/useErp'
import { WEEKLY_MENU } from '../../data/weeklyMenu'

const MARATHI_SLOGANS = [
  {
    id: 'brahma',
    marathi: 'अन्न हे पूर्णब्रह्म',
    translit: 'Anna He Purnabrahma',
    meaning: 'Food is sacred — every tiffin is prepared with clean devotion, fresh grains, and pure-veg care.',
    tag: 'Kitchen Ethos',
  },
  {
    id: 'mauli',
    marathi: 'माऊलीच्या हातची घरगुती चव',
    translit: 'Maulichya Hatchi Gharguti Chav',
    meaning: 'The warmth of a Maharashtrian home kitchen, packed hot from Dharampeth twice every day.',
    tag: 'Nagpur Heritage',
  },
  {
    id: 'samadhan',
    marathi: 'पोटभर जेवण, मनभर समाधान',
    translit: 'Potbhar Jevan, Manbhar Samadhan',
    meaning: 'Wholesome phulkas, comforting varan, and seasonal sabzi that leave both stomach and heart content.',
    tag: 'Daily Promise',
  },
  {
    id: 'shuddha',
    marathi: 'शुद्ध शाकाहारी, वेळेवर घरी',
    translit: 'Shuddha Shakahari, Velevar Ghari',
    meaning: '100% pure vegetarian meals arriving reliably across 22 Nagpur neighborhoods.',
    tag: 'Pure Veg & On-Time',
  },
]

const fadeUp = {
  hidden: { opacity: 0, y: 18 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: { duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] },
  }),
}

export default function Home() {
  const { isLoggedIn } = useAuth()
  const { settings } = useErp()
  const [sloganIdx, setSloganIdx] = useState(0)

  useEffect(() => {
    const timer = setInterval(() => {
      setSloganIdx((prev) => (prev + 1) % MARATHI_SLOGANS.length)
    }, 4500)
    return () => clearInterval(timer)
  }, [])

  const currentSlogan = MARATHI_SLOGANS[sloganIdx]

  return (
    <div className="overflow-x-hidden">
      {/* Modern Pure-Veg Mess Hero Section */}
      <section className="relative border-b border-[#e7e2da] bg-gradient-to-b from-white via-[#faf8f4] to-[#f4efe6]">
        <div className="mx-auto grid max-w-7xl gap-12 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-20">
          {/* Left Copy Column */}
          <div className="space-y-6 lg:col-span-6">
            <motion.div
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={0}
              className="flex flex-wrap items-center gap-2.5"
            >
              <PureVegBadge label="100% Pure Veg Kitchen" />
              <span className="inline-flex items-center gap-1.5 rounded-full border border-spice-200 bg-spice-50 px-3 py-1 text-xs font-semibold text-spice-700">
                <MapPin className="h-3.5 w-3.5" />
                22 Nagpur Zones
              </span>
            </motion.div>

            <motion.h1
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={0.08}
              className="text-4xl font-bold tracking-tight text-stone-900 sm:text-5xl lg:text-[52px] lg:leading-[1.08]"
            >
              Fresh Pure-Veg{' '}
              <span className="text-brand-600">Ghar-Ka-Khana</span>, delivered warm in Nagpur.
            </motion.h1>

            <motion.p
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={0.16}
              className="max-w-xl text-base leading-relaxed text-stone-600 sm:text-lg"
            >
              Daily Lunch &amp; Dinner tiffins cooked fresh in our Dharampeth vegetarian kitchen. Zero preservatives, flexible skip &amp; pause controls, and transparent UPI billing.
            </motion.p>

            <motion.div
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={0.24}
              className="flex flex-wrap items-center gap-3"
            >
              <Link to={isLoggedIn ? '/account/membership' : '/plans'}>
                <Button size="lg" variant="spice">
                  {isLoggedIn ? 'Manage My Subscription' : 'Explore Tiffin Plans'}
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/menu">
                <Button size="lg" variant="secondary">
                  See Weekly Veg Menu
                </Button>
              </Link>
            </motion.div>

            {/* Operational Highlights */}
            <motion.div
              variants={fadeUp}
              initial="hidden"
              animate="visible"
              custom={0.32}
              className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-3"
            >
              <div className="rounded-xl border border-[#e7e2da] bg-white/80 p-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-stone-500">
                  <Clock className="h-3.5 w-3.5 text-brand-600" />
                  Lunch Window
                </div>
                <p className="mt-1 text-sm font-bold tabular-nums text-stone-900">
                  {settings.lunchWindow}
                </p>
              </div>
              <div className="rounded-xl border border-[#e7e2da] bg-white/80 p-3">
                <div className="flex items-center gap-1.5 text-xs font-medium text-stone-500">
                  <Clock className="h-3.5 w-3.5 text-spice-500" />
                  Dinner Window
                </div>
                <p className="mt-1 text-sm font-bold tabular-nums text-stone-900">
                  {settings.dinnerWindow}
                </p>
              </div>
              <div className="col-span-2 rounded-xl border border-[#e7e2da] bg-white/80 p-3 sm:col-span-1">
                <div className="flex items-center gap-1.5 text-xs font-medium text-stone-500">
                  <Leaf className="h-3.5 w-3.5 text-emerald-600" />
                  Kitchen Standard
                </div>
                <p className="mt-1 text-sm font-bold text-stone-900">
                  100% Vegetarian
                </p>
              </div>
            </motion.div>
          </div>

          {/* Right Column: Interactive Marathi Slogans & Kitchen Soul Showcase */}
          <div className="relative lg:col-span-6">
            <motion.div
              animate={{ y: [0, -6, 0] }}
              transition={{ repeat: Infinity, duration: 4, ease: 'easeInOut' }}
              className="mb-3 inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-emerald-800 shadow-sm lg:absolute lg:-top-5 lg:right-6 lg:z-10"
            >
              <Flame className="h-3.5 w-3.5 text-spice-500" />
              माऊली मेस · नागपूर
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 16 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.15, ease: [0.22, 1, 0.36, 1] }}
              className="relative overflow-hidden rounded-3xl bg-brand-700 p-6 text-white shadow-2xl shadow-brand-900/20 sm:p-8"
            >
              {/* Subtle architectural ring accents */}
              <div className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 rounded-full border border-white/10" />
              <div className="pointer-events-none absolute -bottom-16 -left-16 h-56 w-56 rounded-full border border-white/10" />

              <div className="relative flex items-center justify-between gap-3 border-b border-white/15 pb-4">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-turmeric-400">
                  <Sparkles className="h-3.5 w-3.5" />
                  Our Marathi Kitchen Mantra
                </span>
                <span className="rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold text-emerald-100">
                  100% Pure Veg
                </span>
              </div>

              {/* Animated Marathi Slogan Carousel */}
              <div className="relative mt-6 min-h-[168px]">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentSlogan.id}
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -14 }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    className="space-y-3"
                  >
                    <span className="inline-block rounded-md bg-spice-500/90 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white">
                      {currentSlogan.tag}
                    </span>

                    <h2
                      className="text-3xl font-bold leading-snug tracking-tight text-white sm:text-4xl"
                      style={{ fontFamily: '"Noto Sans Devanagari", "Plus Jakarta Sans", sans-serif' }}
                    >
                      “{currentSlogan.marathi}”
                    </h2>

                    <p className="text-xs font-semibold uppercase tracking-wider text-turmeric-400">
                      {currentSlogan.translit}
                    </p>

                    <p className="max-w-lg text-sm leading-relaxed text-emerald-100/90">
                      {currentSlogan.meaning}
                    </p>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Interactive Slogan Selector Pills */}
              <div className="relative mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-white/15 pt-5">
                <div className="flex items-center gap-2">
                  {MARATHI_SLOGANS.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSloganIdx(idx)}
                      aria-label={`Show slogan ${s.translit}`}
                      className={`h-2 rounded-full transition-all ${
                        sloganIdx === idx ? 'w-8 bg-turmeric-400' : 'w-2 bg-white/30 hover:bg-white/60'
                      }`}
                    />
                  ))}
                </div>
                <span className="text-xs font-medium text-emerald-100/80">
                  {sloganIdx + 1} / {MARATHI_SLOGANS.length} · Tap to read
                </span>
              </div>

              {/* 3 Cultural & Operational Pillars */}
              <div className="relative mt-5 grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-xl bg-white/10 p-3 backdrop-blur-xs">
                  <Leaf className="mx-auto h-4 w-4 text-turmeric-400" />
                  <p className="mt-1.5 text-xs font-bold text-white">Pure Veg</p>
                  <p className="text-[10px] text-emerald-100/80">Dedicated Kitchen</p>
                </div>
                <div className="rounded-xl bg-white/10 p-3 backdrop-blur-xs">
                  <HeartHandshake className="mx-auto h-4 w-4 text-turmeric-400" />
                  <p className="mt-1.5 text-xs font-bold text-white">Homestyle</p>
                  <p className="text-[10px] text-emerald-100/80">Zero Soda / Colors</p>
                </div>
                <div className="rounded-xl bg-white/10 p-3 backdrop-blur-xs">
                  <Truck className="mx-auto h-4 w-4 text-turmeric-400" />
                  <p className="mt-1.5 text-xs font-bold text-white">22 Zones</p>
                  <p className="text-[10px] text-emerald-100/80">Across Nagpur</p>
                </div>
              </div>
            </motion.div>

            <motion.div
              animate={{ y: [0, 6, 0] }}
              transition={{ repeat: Infinity, duration: 4.5, ease: 'easeInOut' }}
              className="mt-3 inline-flex items-center gap-2 rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-800 shadow-sm lg:absolute lg:-bottom-4 lg:left-6"
            >
              <MapPin className="h-3.5 w-3.5 text-brand-600" />
              Dharampeth Central Kitchen · OpenStreetMap Verified
            </motion.div>
          </div>
        </div>
      </section>

      {/* Pure Veg Standards & Interactive Mess Features */}
      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <span className="text-xs font-bold uppercase tracking-wider text-spice-600">
              Why Nagpur Subscribers Trust Us
            </span>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-stone-900 sm:text-3xl">
              Pure Vegetarian Kitchen, Modern Tiffin Control
            </h2>
          </div>
          <Link to="/areas" className="text-sm font-semibold text-brand-700 hover:underline">
            Explore 22 Nagpur zones →
          </Link>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            {
              icon: Leaf,
              title: '100% Pure Veg Utensils & Prep',
              desc: 'Strictly vegetarian kitchen in Dharampeth using fresh market vegetables, filtered cooking oil, and separate tiffin packing lines.',
            },
            {
              icon: Utensils,
              title: 'Skip or Pause Any Day',
              desc: 'Travelling out of Nagpur? Submit a skip or multi-day pause before cutoff and your validity extends automatically.',
            },
            {
              icon: Smartphone,
              title: 'Direct UPI QR Verification',
              desc: 'Zero gateway fees. Pay directly via GPay, PhonePe, or Paytm to Mauli Mess UPI and submit your UTR in one tap.',
            },
            {
              icon: MapPin,
              title: 'OpenStreetMap Nagpur Pinning',
              desc: 'Pin your hostel gate, flat, or office in Dharampeth, Manish Nagar, Sitabuldi, or Hingna Road for zero-confusion drops.',
            },
            {
              icon: CheckCircle2,
              title: 'Extra Guest Tiffins',
              desc: `Friends or family visiting? Add extra Lunch or Dinner tiffins at ₹${settings.extraTiffinPrice} each right from your Customer Portal.`,
            },
            {
              icon: ShieldCheck,
              title: 'Live Dispatch & Rider Tracking',
              desc: 'See when your Lunch or Dinner tiffin is Out for Delivery or Delivered with rider contact and timestamp updates.',
            },
          ].map((item, idx) => {
            const Icon = item.icon
            return (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 0.35, delay: idx * 0.05 }}
                whileHover={{ y: -3 }}
                className="rounded-2xl border border-[#e7e2da] bg-white p-6 transition-shadow hover:shadow-md"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-base font-bold text-stone-900">{item.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-stone-600">{item.desc}</p>
              </motion.div>
            )
          })}
        </div>
      </section>

      {/* Weekly Rotation Preview Strip */}
      <section className="border-t border-[#e7e2da] bg-white py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-stone-900">This Week’s Pure-Veg Rotation</h2>
              <p className="text-xs text-stone-500">Fresh Vidarbha flavours across Monday to Sunday</p>
            </div>
            <Link to="/menu">
              <Button variant="secondary" size="sm">
                Full 7-Day Menu
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {WEEKLY_MENU.slice(0, 4).map((day) => (
              <div key={day.day} className="rounded-xl border border-[#e7e2da] bg-[#faf8f4] p-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-stone-900">{day.day}</span>
                  <PureVegBadge label="Veg" />
                </div>
                <p className="mt-2.5 text-xs font-semibold text-brand-700">Lunch</p>
                <p className="text-xs text-stone-700">{day.lunch.main}</p>
                <p className="mt-2 text-xs font-semibold text-spice-600">Dinner</p>
                <p className="text-xs text-stone-700">{day.dinner.main}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  )
}
