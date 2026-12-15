import { useEffect, useRef, useState } from 'react'
import { Clock } from 'lucide-react'

function parse12HourTime(str, fallback = { hour: 12, minute: 30, period: 'PM' }) {
  if (!str || typeof str !== 'string') return fallback
  const trimmed = str.trim()

  // Match "12:45 PM" or "8:05 am"
  const match12 = trimmed.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i)
  if (match12) {
    let h = parseInt(match12[1], 10)
    const m = Math.min(59, Math.max(0, parseInt(match12[2], 10)))
    const p = match12[3].toUpperCase()
    if (h < 1 || h > 12) h = 12
    return { hour: h, minute: m, period: p }
  }

  // Match 24-hour "14:30"
  const match24 = trimmed.match(/^(\d{1,2}):(\d{2})$/)
  if (match24) {
    const h24 = parseInt(match24[1], 10)
    const m = Math.min(59, Math.max(0, parseInt(match24[2], 10)))
    const p = h24 >= 12 ? 'PM' : 'AM'
    const h = h24 % 12 === 0 ? 12 : h24 % 12
    return { hour: h, minute: m, period: p }
  }

  return fallback
}

function format12HourTime({ hour, minute, period }) {
  const h = hour < 1 || hour > 12 ? 12 : hour
  const m = String(Math.min(59, Math.max(0, minute))).padStart(2, '0')
  const p = period === 'AM' ? 'AM' : 'PM'
  return `${h}:${m} ${p}`
}

const CLOCK_HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
const CLOCK_MINUTES = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]

export default function ClockTimePicker({
  label,
  value,
  onChange,
  required = false,
  fallback = '12:30 PM',
  className = '',
}) {
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState('hour') // 'hour' | 'minute'
  const containerRef = useRef(null)

  const parsed = parse12HourTime(value, parse12HourTime(fallback))

  useEffect(() => {
    if (!open) return
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [open])

  const commit = (next) => {
    onChange(format12HourTime(next))
  }

  const handleHourPick = (h) => {
    commit({ ...parsed, hour: h })
    setMode('minute')
  }

  const handleMinutePick = (m) => {
    commit({ ...parsed, minute: m })
  }

  const stepMinute = (delta) => {
    const nextMin = (parsed.minute + delta + 60) % 60
    commit({ ...parsed, minute: nextMin })
  }

  const activeIndex =
    mode === 'hour'
      ? parsed.hour % 12
      : Math.round(parsed.minute / 5) % 12
  const handAngleDeg = mode === 'hour' ? (parsed.hour % 12) * 30 : parsed.minute * 6

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      {label && (
        <label className="mb-1 block text-sm font-medium text-gray-700">
          {label}
          {required && <span className="ml-0.5 text-red-500">*</span>}
        </label>
      )}

      <button
        type="button"
        onClick={() => {
          setMode('hour')
          setOpen((prev) => !prev)
        }}
        className="flex w-full items-center justify-between gap-2 rounded-md border border-gray-300 bg-white px-3 py-2 text-left text-sm font-medium text-gray-900 shadow-2xs transition hover:border-brand-500 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
      >
        <span className="tabular-nums">{format12HourTime(parsed)}</span>
        <span className="inline-flex items-center gap-1 rounded bg-brand-50 px-1.5 py-0.5 text-[11px] font-semibold text-brand-700">
          <Clock className="h-3.5 w-3.5" />
          Clock
        </span>
      </button>

      {open && (
        <div className="absolute left-0 z-50 mt-1.5 w-64 rounded-xl border border-stone-200 bg-white p-3.5 shadow-xl">
          {/* Digital Readout + AM/PM Switch */}
          <div className="flex items-center justify-between rounded-lg bg-stone-50 px-3 py-2">
            <div className="flex items-center gap-1 text-lg font-bold tabular-nums">
              <button
                type="button"
                onClick={() => setMode('hour')}
                className={`rounded px-1.5 py-0.5 transition ${
                  mode === 'hour'
                    ? 'bg-brand-600 text-white'
                    : 'text-stone-700 hover:bg-stone-200/70'
                }`}
              >
                {String(parsed.hour).padStart(2, '0')}
              </button>
              <span className="text-stone-400">:</span>
              <button
                type="button"
                onClick={() => setMode('minute')}
                className={`rounded px-1.5 py-0.5 transition ${
                  mode === 'minute'
                    ? 'bg-brand-600 text-white'
                    : 'text-stone-700 hover:bg-stone-200/70'
                }`}
              >
                {String(parsed.minute).padStart(2, '0')}
              </button>
            </div>

            <div className="inline-flex overflow-hidden rounded-md border border-stone-200 bg-white text-xs font-bold">
              {['AM', 'PM'].map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => commit({ ...parsed, period: p })}
                  className={`px-2 py-1 transition ${
                    parsed.period === p
                      ? 'bg-brand-600 text-white'
                      : 'text-stone-600 hover:bg-stone-100'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Analog Clock Face */}
          <div className="my-3 flex flex-col items-center">
            <div className="relative h-44 w-44 rounded-full border border-stone-200 bg-stone-50/90 shadow-inner">
              {/* Center pivot */}
              <div className="absolute left-1/2 top-1/2 z-20 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-600" />

              {/* Clock hand */}
              <div
                style={{
                  transform: `translate(-50%, -100%) rotate(${handAngleDeg}deg)`,
                }}
                className="absolute left-1/2 top-1/2 z-10 h-14 w-0.5 origin-bottom bg-brand-600 transition-transform duration-150"
              />

              {(mode === 'hour' ? CLOCK_HOURS : CLOCK_MINUTES).map((num, idx) => {
                const angleRad = ((idx * 30 - 90) * Math.PI) / 180
                const radius = 66
                const x = 88 + radius * Math.cos(angleRad)
                const y = 88 + radius * Math.sin(angleRad)
                const isSelected =
                  mode === 'hour' ? parsed.hour === num : parsed.minute === num

                return (
                  <button
                    key={num}
                    type="button"
                    style={{ left: `${x}px`, top: `${y}px` }}
                    onClick={() =>
                      mode === 'hour' ? handleHourPick(num) : handleMinutePick(num)
                    }
                    className={`absolute z-20 flex h-7 w-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-xs font-semibold tabular-nums transition ${
                      isSelected
                        ? 'bg-brand-600 text-white shadow-xs'
                        : 'text-stone-700 hover:bg-brand-100 hover:text-brand-800'
                    }`}
                  >
                    {mode === 'hour' ? num : String(num).padStart(2, '0')}
                  </button>
                )
              })}
            </div>

            {mode === 'minute' && (
              <div className="mt-2 flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => stepMinute(-1)}
                  className="rounded border border-stone-200 px-2 py-0.5 font-semibold text-stone-600 hover:bg-stone-100"
                >
                  -1 min
                </button>
                <span className="text-[11px] text-stone-500">Fine adjust</span>
                <button
                  type="button"
                  onClick={() => stepMinute(1)}
                  className="rounded border border-stone-200 px-2 py-0.5 font-semibold text-stone-600 hover:bg-stone-100"
                >
                  +1 min
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between border-t border-stone-100 pt-2 text-xs">
            <span className="text-[11px] text-stone-500">
              {mode === 'hour' ? 'Tap hour on clock' : 'Tap minute on clock'}
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md bg-brand-600 px-3 py-1 font-semibold text-white hover:bg-brand-700"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export function TimeRangeClockPicker({
  label,
  value,
  onChange,
  required = false,
  defaultStart = '12:30 PM',
  defaultEnd = '2:30 PM',
}) {
  const parts = String(value || '').split(/\s*[–-]\s*/)
  const startVal = parts[0]?.trim() || defaultStart
  const endVal = parts[1]?.trim() || defaultEnd

  return (
    <div>
      {label && (
        <label className="mb-1 block text-sm font-medium text-gray-700">
          {label}
          {required && <span className="ml-0.5 text-red-500">*</span>}
        </label>
      )}
      <div className="grid grid-cols-2 gap-2">
        <ClockTimePicker
          value={startVal}
          fallback={defaultStart}
          onChange={(nextStart) => onChange(`${nextStart} – ${endVal}`)}
        />
        <ClockTimePicker
          value={endVal}
          fallback={defaultEnd}
          onChange={(nextEnd) => onChange(`${startVal} – ${nextEnd}`)}
        />
      </div>
    </div>
  )
}
