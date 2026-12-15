import { useEffect, useMemo, useRef, useState } from 'react'
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from 'lucide-react'

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]
const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

function getLocalTodayIso() {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function addDaysIso(isoStr, days) {
  const base = isoStr && /^\d{4}-\d{2}-\d{2}$/.test(isoStr) ? isoStr : getLocalTodayIso()
  const d = new Date(`${base}T12:00:00`)
  d.setDate(d.getDate() + Number(days || 0))
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function parseIsoParts(isoStr) {
  const clean = isoStr && /^\d{4}-\d{2}-\d{2}$/.test(isoStr) ? isoStr : getLocalTodayIso()
  const [y, m, d] = clean.split('-').map(Number)
  return { year: y, monthIndex: m - 1, day: d, iso: clean }
}

export function formatReadableDate(isoStr) {
  if (!isoStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoStr)) return 'Select date'
  const [y, m, d] = isoStr.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  const dayName = dt.toLocaleDateString('en-IN', { weekday: 'short' })
  return `${dayName}, ${String(d).padStart(2, '0')} ${SHORT_MONTHS[m - 1]} ${y}`
}

export default function CalendarDatePicker({
  label,
  value,
  onChange,
  minDate,
  maxDate,
  required = false,
  quickPresets,
  className = '',
  align = 'left', // 'left' | 'right'
}) {
  const todayIso = getLocalTodayIso()
  const activeParts = parseIsoParts(value || minDate || todayIso)

  const [open, setOpen] = useState(false)
  const [viewYear, setViewYear] = useState(activeParts.year)
  const [viewMonth, setViewMonth] = useState(activeParts.monthIndex)
  const containerRef = useRef(null)

  useEffect(() => {
    const next = parseIsoParts(value || minDate || todayIso)
    setViewYear(next.year)
    setViewMonth(next.monthIndex)
  }, [value, minDate, todayIso])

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

  const defaultPresets = useMemo(() => {
    if (Array.isArray(quickPresets)) return quickPresets
    const list = [
      { label: 'Today', iso: todayIso },
      { label: 'Tomorrow', iso: addDaysIso(todayIso, 1) },
      { label: '+2 Days', iso: addDaysIso(todayIso, 2) },
    ]
    return list.filter((item) => {
      if (minDate && item.iso < minDate) return false
      if (maxDate && item.iso > maxDate) return false
      return true
    })
  }, [quickPresets, todayIso, minDate, maxDate])

  const calendarCells = useMemo(() => {
    const firstDow = new Date(viewYear, viewMonth, 1).getDay()
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate()
    const cells = []

    for (let i = 0; i < firstDow; i += 1) {
      cells.push(null)
    }
    for (let day = 1; day <= daysInMonth; day += 1) {
      const iso = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      const disabled = Boolean((minDate && iso < minDate) || (maxDate && iso > maxDate))
      cells.push({ day, iso, disabled })
    }
    return cells
  }, [viewYear, viewMonth, minDate, maxDate])

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1)
      setViewMonth(11)
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1)
      setViewMonth(0)
    } else {
      setViewMonth((m) => m + 1)
    }
  }

  const handleSelectIso = (iso) => {
    if (minDate && iso < minDate) return
    if (maxDate && iso > maxDate) return
    onChange(iso)
    setOpen(false)
  }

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
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 rounded-md border border-gray-300 bg-white px-3 py-2 text-left text-sm font-medium text-gray-900 shadow-2xs transition hover:border-brand-500 focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-100"
      >
        <span className="truncate">{formatReadableDate(value)}</span>
        <span className="inline-flex shrink-0 items-center gap-1 rounded bg-brand-50 px-1.5 py-0.5 text-[11px] font-semibold text-brand-700">
          <CalendarIcon className="h-3.5 w-3.5" />
          Pick
        </span>
      </button>

      {open && (
        <div
          className={`absolute ${
            align === 'right' ? 'right-0' : 'left-0'
          } z-50 mt-1.5 w-72 rounded-xl border border-stone-200 bg-white p-3.5 shadow-xl`}
        >
          {/* Quick Presets */}
          {defaultPresets.length > 0 && (
            <div className="mb-2.5 flex flex-wrap gap-1.5 border-b border-stone-100 pb-2.5">
              {defaultPresets.map((preset) => {
                const isSelected = value === preset.iso
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => handleSelectIso(preset.iso)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition ${
                      isSelected
                        ? 'bg-brand-600 text-white'
                        : 'bg-stone-100 text-stone-700 hover:bg-brand-50 hover:text-brand-800'
                    }`}
                  >
                    {preset.label}
                  </button>
                )
              })}
            </div>
          )}

          {/* Month / Year Header */}
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="Previous month"
              className="rounded-lg border border-stone-200 p-1 text-stone-600 hover:bg-stone-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <span className="text-xs font-bold text-stone-900">
              {MONTH_NAMES[viewMonth]} {viewYear}
            </span>

            <button
              type="button"
              onClick={goNextMonth}
              aria-label="Next month"
              className="rounded-lg border border-stone-200 p-1 text-stone-600 hover:bg-stone-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          {/* Weekday Labels */}
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-stone-400">
            {WEEKDAYS.map((wd) => (
              <div key={wd} className="py-1">
                {wd}
              </div>
            ))}
          </div>

          {/* Day Grid */}
          <div className="mt-0.5 grid grid-cols-7 gap-1 text-center">
            {calendarCells.map((cell, idx) => {
              if (!cell) {
                return <div key={`empty-${idx}`} className="h-8" />
              }
              const isSelected = value === cell.iso
              const isToday = cell.iso === todayIso

              return (
                <button
                  key={cell.iso}
                  type="button"
                  disabled={cell.disabled}
                  onClick={() => handleSelectIso(cell.iso)}
                  className={`flex h-8 w-full items-center justify-center rounded-lg text-xs font-semibold tabular-nums transition ${
                    cell.disabled
                      ? 'cursor-not-allowed text-stone-300'
                      : isSelected
                        ? 'bg-brand-600 text-white shadow-xs'
                        : isToday
                          ? 'border border-brand-400 bg-brand-50/70 text-brand-800 hover:bg-brand-100'
                          : 'text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {cell.day}
                </button>
              )
            })}
          </div>

          {/* Footer */}
          <div className="mt-2.5 flex items-center justify-between border-t border-stone-100 pt-2 text-[11px] text-stone-500">
            <span className="font-mono">{value || 'No date selected'}</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="font-semibold text-brand-700 hover:underline"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
