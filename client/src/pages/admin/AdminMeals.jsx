import { useEffect, useMemo, useState } from 'react'
import {
  BellRing,
  ChefHat,
  ChevronDown,
  ChevronUp,
  Flame,
  RefreshCw,
  Scale,
  Sparkles,
  TrendingDown,
} from 'lucide-react'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import CalendarDatePicker from '../../components/ui/CalendarDatePicker'
import EmptyState from '../../components/ui/EmptyState'
import Input from '../../components/ui/Input'
import Table from '../../components/ui/Table'
import useErp from '../../hooks/useErp'
import useToast from '../../hooks/useToast'
import { erpApi } from '../../api/erp.api'

function getDefaultDishesForDate(dateStr, slot, menuSource = []) {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const d = new Date(`${dateStr}T12:00:00`)
  const dayName = days[d.getDay()] || 'Monday'
  const list = Array.isArray(menuSource) ? menuSource : []
  const entry = list.find((m) => m.day === dayName)
  const mainText = entry?.[slot]?.main || ''
  const parts = mainText.split(',').map((s) => s.trim()).filter(Boolean)

  return {
    sabji: parts[parts.length - 1] || 'Seasonal Sabzi',
    dal: parts[0] || 'Homestyle Dal',
  }
}

export default function AdminMeals() {
  const {
    requests,
    weeklyMenu,
    saveMenuDay,
    updateSettings,
    settings,
    today,
    getDailyMealSheet,
    decideMealRequest,
    getKitchenPrepForecast,
    nudgeHighSkipRiskMembers,
    recordKitchenShiftSurplus,
  } = useErp()
  const { success, error } = useToast()

  const [selectedDate, setSelectedDate] = useState(today)
  const [forecastSlot, setForecastSlot] = useState('lunch')
  const [bufferPct, setBufferPct] = useState(5)
  const [dishOverrides, setDishOverrides] = useState({})
  const slotKey = `${selectedDate}-${forecastSlot}`
  const defaultDishes = getDefaultDishesForDate(selectedDate, forecastSlot, weeklyMenu)
  const currentDishOverride = dishOverrides[slotKey] || {}
  const selectedSabji = currentDishOverride.sabji ?? defaultDishes.sabji
  const customSabji = currentDishOverride.customSabji ?? ''
  const selectedDal = currentDishOverride.dal ?? defaultDishes.dal
  const customDal = currentDishOverride.customDal ?? ''
  const setSelectedSabji = (val) =>
    setDishOverrides((prev) => ({ ...prev, [slotKey]: { ...prev[slotKey], sabji: val } }))
  const setCustomSabji = (val) =>
    setDishOverrides((prev) => ({ ...prev, [slotKey]: { ...prev[slotKey], customSabji: val } }))
  const setSelectedDal = (val) =>
    setDishOverrides((prev) => ({ ...prev, [slotKey]: { ...prev[slotKey], dal: val } }))
  const setCustomDal = (val) =>
    setDishOverrides((prev) => ({ ...prev, [slotKey]: { ...prev[slotKey], customDal: val } }))
  const [aiPanelOpen, setAiPanelOpen] = useState(false)
  const [remoteForecast, setRemoteForecast] = useState(null)
  const [aiStatus, setAiStatus] = useState({
    state: 'idle', // 'idle' | 'checking' | 'connected' | 'not_configured' | 'error'
    model: '',
    latencyMs: null,
    message: 'Click Open to check AI Tiffin Estimate and AI status.',
  })
  const [checkingAi, setCheckingAi] = useState(false)
  const [sendingNudges, setSendingNudges] = useState(false)
  const [loggingSurplus, setLoggingSurplus] = useState(false)
  const [surplusForm, setSurplusForm] = useState({
    cookedTiffins: null,
    consumedTiffins: null,
    notes: '',
  })
  const [notes, setNotes] = useState({})
  const [menuDay, setMenuDay] = useState('Monday')
  const [menuDraftsByDay, setMenuDraftsByDay] = useState({})
  const foundMenuDay = (weeklyMenu || []).find((m) => m.day === menuDay)
  const menuDraft = menuDraftsByDay[menuDay] || {
    lunchMain: foundMenuDay?.lunch?.main || '',
    lunchSides: foundMenuDay?.lunch?.sides || '',
    dinnerMain: foundMenuDay?.dinner?.main || '',
    dinnerSides: foundMenuDay?.dinner?.sides || '',
  }
  const setMenuDraft = (updater) => {
    setMenuDraftsByDay((prev) => {
      const current = prev[menuDay] || {
        lunchMain: foundMenuDay?.lunch?.main || '',
        lunchSides: foundMenuDay?.lunch?.sides || '',
        dinnerMain: foundMenuDay?.dinner?.main || '',
        dinnerSides: foundMenuDay?.dinner?.sides || '',
      }
      return {
        ...prev,
        [menuDay]: typeof updater === 'function' ? updater(current) : updater,
      }
    })
  }
  const [savingMenu, setSavingMenu] = useState(false)
  const [rotationForm, setRotationForm] = useState({
    title: settings?.rotationTitle || 'This Week’s Pure-Veg Rotation',
    subtitle: settings?.rotationSubtitle || 'Fresh Vidarbha flavours across Monday to Sunday',
    featuredDays:
      Array.isArray(settings?.rotationFeaturedDays) && settings.rotationFeaturedDays.length > 0
        ? settings.rotationFeaturedDays
        : ['Monday', 'Tuesday', 'Wednesday', 'Thursday'],
  })
  const [savingRotation, setSavingRotation] = useState(false)

  const sheet = useMemo(() => getDailyMealSheet(selectedDate), [getDailyMealSheet, selectedDate])
  const localForecast = useMemo(
    () => getKitchenPrepForecast(selectedDate, forecastSlot, bufferPct),
    [getKitchenPrepForecast, selectedDate, forecastSlot, bufferPct]
  )

  const checkAiConnection = async (livePing = false) => {
    setCheckingAi(true)
    setAiStatus((prev) => ({
      ...prev,
      state: 'checking',
      message: 'Checking AI...',
    }))
    try {
      const res = await erpApi.getAiStatus(livePing ? { ping: 'true' } : undefined)
      if (res) {
        setAiStatus({
          state: res.connected ? 'connected' : res.status || 'error',
          model: res.model || '',
          latencyMs: res.latencyMs ?? null,
          message: res.message || '',
        })
        if (livePing) {
          if (res.connected) {
            success('AI is online and ready!')
          } else {
            error('AI is offline right now.')
          }
        }
      }
    } catch {
      setAiStatus((prev) => ({
        ...prev,
        state: 'error',
        message: 'Server not reachable — using normal tiffin count',
      }))
      if (livePing) {
        error('Could not reach server to check AI.')
      }
    } finally {
      setCheckingAi(false)
    }
  }

  const sabjiOptions = useMemo(() => {
    const set = new Set()
    ;(weeklyMenu || []).forEach((m) => {
      ;[m.lunch?.main, m.dinner?.main].forEach((txt) => {
        const parts = String(txt || '').split(',').map((s) => s.trim()).filter(Boolean)
        if (parts.length > 0) set.add(parts[parts.length - 1])
      })
    })
    if (selectedSabji && selectedSabji !== '__custom__') set.add(selectedSabji)
    return Array.from(set)
  }, [weeklyMenu, selectedSabji])

  const dalOptions = useMemo(() => {
    const set = new Set()
    ;(weeklyMenu || []).forEach((m) => {
      ;[m.lunch?.main, m.dinner?.main].forEach((txt) => {
        const parts = String(txt || '').split(',').map((s) => s.trim()).filter(Boolean)
        if (parts.length > 0) set.add(parts[0])
      })
    })
    if (selectedDal && selectedDal !== '__custom__') set.add(selectedDal)
    return Array.from(set)
  }, [weeklyMenu, selectedDal])

  const activeSabji = selectedSabji === '__custom__' ? (customSabji.trim() || 'Custom Sabji') : selectedSabji
  const activeDal = selectedDal === '__custom__' ? (customDal.trim() || 'Custom Dal') : selectedDal

  useEffect(() => {
    if (!aiPanelOpen) return
    let cancelled = false
    erpApi
      .getKitchenPrepForecast({
        date: selectedDate,
        slot: forecastSlot,
        bufferPct,
        sabji: activeSabji,
        dal: activeDal,
      })
      .then((data) => {
        if (!cancelled && data && data.counts?.totalScheduledTiffins > 0) {
          setRemoteForecast(data)
        } else if (!cancelled) {
          setRemoteForecast(null)
        }
      })
      .catch(() => {
        if (!cancelled) setRemoteForecast(null)
      })
    return () => {
      cancelled = true
    }
  }, [aiPanelOpen, selectedDate, forecastSlot, bufferPct, activeSabji, activeDal])

  const forecast = remoteForecast || localForecast

  const cookedTiffinsValue =
    surplusForm.cookedTiffins ?? String(forecast.counts.recommendedPrepTiffins || '')
  const consumedTiffinsValue =
    surplusForm.consumedTiffins ?? String(forecast.counts.expectedAttendanceTiffins || '')

  const handleSendNudges = async () => {
    setSendingNudges(true)
    try {
      const res = await nudgeHighSkipRiskMembers(selectedDate, forecastSlot)
      const count = res?.nudgedCount ?? forecast.subscriberForecasts.filter((s) => s.riskTier === 'high_skip_risk').length
      success(`Sent pre-cutoff WhatsApp & portal nudges to ${count} High Skip Risk member(s)!`)
    } catch (err) {
      error(err?.message || 'Could not send cutoff nudges.')
    } finally {
      setSendingNudges(false)
    }
  }

  const handleLogSurplus = async (e) => {
    e.preventDefault()
    if (cookedTiffinsValue === '' || consumedTiffinsValue === '') return
    setLoggingSurplus(true)
    try {
      const menuTag = `Menu: ${activeSabji} + ${activeDal} + Daily Rice`
      const combinedNotes = surplusForm.notes.trim()
        ? `${menuTag} | ${surplusForm.notes.trim()}`
        : menuTag
      await recordKitchenShiftSurplus({
        dateStr: selectedDate,
        slot: forecastSlot,
        predictedTiffins: forecast.counts.recommendedPrepTiffins,
        cookedTiffins: Number(cookedTiffinsValue),
        consumedTiffins: Number(consumedTiffinsValue),
        notes: combinedNotes,
      })
      success('Shift cooked vs. consumed logged! Weekly prediction weights calibrated.')
      setSurplusForm((prev) => ({ ...prev, notes: '' }))
    } catch (err) {
      error(err?.message || 'Failed to log shift surplus.')
    } finally {
      setLoggingSurplus(false)
    }
  }

  const slotBadge = (state, total, extra) => {
    if (state === 'none') return <span className="text-xs text-stone-400">—</span>
    if (state === 'paused') return <Badge status="paused">Paused</Badge>
    if (state === 'skipped') return <Badge status="skipped">Skipped</Badge>
    if (state === 'extra') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-stone-900">
          {total} <Badge status="extra">+{extra} Extra</Badge>
        </span>
      )
    }
    return <span className="text-xs font-semibold text-brand-700">{total} – Active</span>
  }

  const savedTiffins = Math.max(
    0,
    forecast.counts.totalScheduledTiffins - forecast.counts.recommendedPrepTiffins
  )

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Daily Meal Sheet &amp; Tiffin Estimate
          </h1>
          <p className="text-sm text-stone-500">
            See how many tiffins to cook, remind members who may skip, and manage customer meal requests.
          </p>
        </div>

        <div className="w-56">
          <CalendarDatePicker
            label="Prep Date"
            align="right"
            value={selectedDate}
            onChange={(nextDate) => setSelectedDate(nextDate)}
          />
        </div>
      </div>

      {/* Consolidated Totals */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs text-stone-500">Lunch Tiffins</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-brand-700">{sheet.totals.lunch}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs text-stone-500">Dinner Tiffins</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-brand-700">{sheet.totals.dinner}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs text-stone-500">Extra Guest Tiffins</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-blue-700">{sheet.totals.extra}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs text-stone-500">Skipped Slots</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-amber-700">{sheet.totals.skipped}</p>
        </div>
        <div className="rounded-xl border border-stone-200 bg-white p-4">
          <span className="text-xs text-stone-500">Paused Customers</span>
          <p className="mt-1 text-2xl font-bold tabular-nums text-stone-700">{sheet.totals.paused}</p>
        </div>
      </div>

      {/* Module 1: Collapsible Smart AI Kitchen Prep Forecast */}
      <div className="overflow-hidden rounded-2xl border border-brand-200 bg-gradient-to-br from-white via-[#faf8f4] to-brand-50/40 shadow-xs">
        <button
          type="button"
          onClick={() => {
            const next = !aiPanelOpen
            setAiPanelOpen(next)
            if (next && aiStatus.state === 'idle') {
              checkAiConnection(true)
            }
          }}
          aria-expanded={aiPanelOpen}
          className="flex w-full flex-col justify-between gap-3 px-5 py-4 text-left transition-colors hover:bg-brand-50/40 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3 sm:items-center">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white shadow-2xs">
              <Sparkles className="h-4 w-4" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base font-bold text-stone-900">
                  AI Tiffin Estimate &amp; Skip Check
                </h2>
                <span className="rounded-full bg-brand-100 px-2.5 py-0.5 text-[11px] font-semibold text-brand-800">
                  Cook: {forecast.counts.recommendedPrepTiffins} tiffins ({forecastSlot})
                </span>
                {forecast.isHoliday && (
                  <Badge status="paused">Nagpur Holiday Pattern</Badge>
                )}
                {!forecast.isHoliday && forecast.isWeekend && (
                  <Badge status="extra">Weekend Weighting</Badge>
                )}
              </div>
              <p className="mt-0.5 text-xs text-stone-500">
                {aiPanelOpen
                  ? 'Check who may skip today, see exact cooking amounts, and log leftover tiffins'
                  : 'Click Open to see AI cooking estimate and check if AI is online'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 self-end sm:self-center">
            {aiStatus.state !== 'idle' && (
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                  aiStatus.state === 'connected'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : aiStatus.state === 'not_configured'
                      ? 'border-amber-200 bg-amber-50 text-amber-800'
                      : aiStatus.state === 'checking'
                        ? 'border-stone-200 bg-white text-stone-600'
                        : 'border-red-200 bg-red-50 text-red-800'
                }`}
              >
                <span
                  className={`h-2 w-2 rounded-full ${
                    aiStatus.state === 'connected'
                      ? 'bg-emerald-500 animate-pulse'
                      : aiStatus.state === 'not_configured'
                        ? 'bg-amber-500'
                        : aiStatus.state === 'checking'
                          ? 'bg-stone-400 animate-pulse'
                          : 'bg-red-500'
                  }`}
                />
                {aiStatus.state === 'connected'
                  ? 'AI Online'
                  : aiStatus.state === 'not_configured'
                    ? 'AI Off (Normal Mode)'
                    : aiStatus.state === 'checking'
                      ? 'Checking...'
                      : 'AI Offline'}
              </span>
            )}
            <span className="inline-flex items-center gap-1 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs font-semibold text-stone-700">
              {aiPanelOpen ? 'Hide' : 'Open'}
              {aiPanelOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </span>
          </div>
        </button>

        {aiPanelOpen && (
          <div className="border-t border-stone-200 p-5">
            <div className="flex flex-col justify-between gap-4 border-b border-stone-200 pb-4 lg:flex-row lg:items-center">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <div
                    title={aiStatus.message}
                    className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1 text-xs font-medium ${
                      aiStatus.state === 'connected'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                        : aiStatus.state === 'not_configured'
                          ? 'border-amber-200 bg-amber-50 text-amber-900'
                          : aiStatus.state === 'checking'
                            ? 'border-stone-200 bg-white text-stone-700'
                            : 'border-red-200 bg-red-50 text-red-900'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        aiStatus.state === 'connected'
                          ? 'bg-emerald-500'
                          : aiStatus.state === 'not_configured'
                            ? 'bg-amber-500'
                            : aiStatus.state === 'checking'
                              ? 'bg-stone-400 animate-pulse'
                              : 'bg-red-500'
                      }`}
                    />
                    <span>
                      {aiStatus.state === 'connected'
                        ? 'AI is Online & Ready'
                        : aiStatus.state === 'not_configured'
                          ? 'AI Off (Using Normal Count)'
                          : aiStatus.state === 'checking'
                            ? 'Checking AI...'
                            : `AI Offline: ${aiStatus.message}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => checkAiConnection(true)}
                      disabled={checkingAi}
                      title="Check AI Again"
                      className="ml-1 rounded p-0.5 transition hover:bg-black/5 disabled:opacity-50"
                    >
                      <RefreshCw className={`h-3 w-3 ${checkingAi ? 'animate-spin' : ''}`} />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-stone-600">
                  Auto-check runs at <strong>8:30 AM</strong> (Lunch) &amp; <strong>4:30 PM</strong> (Dinner) to find members likely to skip and send them a reminder before cutoff.
                </p>
                {forecast.ai?.kitchenSummary && (
                  <p className="mt-1.5 rounded-lg border border-brand-200 bg-white/90 px-3 py-1.5 text-xs text-brand-900">
                    <strong>AI Kitchen Tip:</strong> {forecast.ai.kitchenSummary}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
            <div className="inline-flex rounded-lg border border-stone-200 bg-white p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setForecastSlot('lunch')}
                className={`rounded-md px-3 py-1.5 transition-colors ${
                  forecastSlot === 'lunch'
                    ? 'bg-brand-600 text-white'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Lunch Shift
              </button>
              <button
                type="button"
                onClick={() => setForecastSlot('dinner')}
                className={`rounded-md px-3 py-1.5 transition-colors ${
                  forecastSlot === 'dinner'
                    ? 'bg-brand-600 text-white'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Dinner Shift
              </button>
            </div>

            <div className="flex items-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-1.5 text-xs">
              <span className="font-medium text-stone-600">Safety Buffer:</span>
              <input
                type="number"
                min={0}
                max={25}
                value={bufferPct}
                onChange={(e) => setBufferPct(Math.max(0, Math.min(25, Number(e.target.value) || 0)))}
                className="w-12 rounded border border-stone-300 px-1.5 py-0.5 text-center font-bold text-stone-900"
              />
              <span className="text-stone-500">%</span>
            </div>

            <Button
              type="button"
              size="sm"
              variant="spice"
              onClick={handleSendNudges}
              loading={sendingNudges}
            >
              <BellRing className="h-3.5 w-3.5" />
              Remind Likely Skippers
            </Button>
          </div>
        </div>

        {/* Ask What Sabji & Dal Will Be Made (Rice is made every day) */}
        <div className="mt-4 rounded-xl border border-brand-200/80 bg-white p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-stone-900">
                What will be made in {forecastSlot === 'lunch' ? 'Lunch' : 'Dinner'}?
              </h3>
              <p className="text-xs text-stone-500">
                Pick today&apos;s Sabji and Dal below. Steamed Rice and 5 Rotis per tiffin are made every day.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
              🍚 Rice: Made Every Day ({forecast.prepQuantities.riceKg} kg)
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {/* Sabji Picker */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-stone-700">
                Today&apos;s Sabji
              </label>
              <select
                value={selectedSabji}
                onChange={(e) => setSelectedSabji(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-900 focus:border-brand-500 focus:outline-none"
              >
                {sabjiOptions.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
                <option value="__custom__">+ Other Sabji (Type name)</option>
              </select>
              {selectedSabji === '__custom__' && (
                <input
                  type="text"
                  placeholder="Enter Sabji name (e.g. Bharli Vangi)"
                  value={customSabji}
                  onChange={(e) => setCustomSabji(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 px-3 py-1.5 text-xs text-stone-900 focus:border-brand-500 focus:outline-none"
                />
              )}
            </div>

            {/* Dal Picker */}
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-stone-700">
                Today&apos;s Dal
              </label>
              <select
                value={selectedDal}
                onChange={(e) => setSelectedDal(e.target.value)}
                className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-medium text-stone-900 focus:border-brand-500 focus:outline-none"
              >
                {dalOptions.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
                <option value="__custom__">+ Other Dal (Type name)</option>
              </select>
              {selectedDal === '__custom__' && (
                <input
                  type="text"
                  placeholder="Enter Dal name (e.g. Lasooni Dal)"
                  value={customDal}
                  onChange={(e) => setCustomDal(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 px-3 py-1.5 text-xs text-stone-900 focus:border-brand-500 focus:outline-none"
                />
              )}
            </div>

            {/* Daily Fixed Staple Card */}
            <div className="flex flex-col justify-center rounded-lg border border-stone-200 bg-stone-50 px-3.5 py-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-stone-500">
                Daily Fixed Items
              </span>
              <p className="mt-0.5 text-xs font-bold text-stone-900">
                Steamed Rice + 5 Rotis / tiffin
              </p>
              <p className="mt-0.5 text-[11px] text-stone-500">
                Rice is cooked every day automatically
              </p>
            </div>
          </div>
        </div>

        {/* Forecast Comparison & Cooking Ingredients Strip */}
        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 lg:col-span-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Tiffin Count Estimate ({forecastSlot})
              </span>
              {savedTiffins > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                  <TrendingDown className="h-3 w-3" />
                  Saves ~{savedTiffins} extra tiffin(s)
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2.5 pt-1 text-center sm:grid-cols-3">
              <div className="rounded-lg bg-stone-50 p-2.5">
                <p className="text-[11px] text-stone-500">Total Members</p>
                <p className="mt-0.5 text-xl font-bold tabular-nums text-stone-900">
                  {forecast.counts.totalScheduledTiffins}
                </p>
              </div>
              <div className="rounded-lg bg-emerald-50/80 p-2.5">
                <p className="text-[11px] text-emerald-700">Likely to Eat</p>
                <p className="mt-0.5 text-xl font-bold tabular-nums text-emerald-800">
                  {forecast.counts.expectedAttendanceTiffins}
                </p>
              </div>
              <div className="rounded-lg border border-brand-200 bg-brand-50 p-2.5">
                <p className="text-[11px] font-semibold text-brand-700">Cook Target (+{bufferPct}%)</p>
                <p className="mt-0.5 text-xl font-bold tabular-nums text-brand-800">
                  {forecast.counts.recommendedPrepTiffins}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 border-t border-stone-100 pt-3 text-xs sm:grid-cols-3">
              <div>
                <span className="text-stone-500">Confirmed:</span>{' '}
                <strong className="text-emerald-700">{forecast.counts.byTier.confirmed}</strong>
              </div>
              <div>
                <span className="text-stone-500">Likely:</span>{' '}
                <strong className="text-blue-700">{forecast.counts.byTier.likely_attending}</strong>
              </div>
              <div>
                <span className="text-stone-500">May Skip:</span>{' '}
                <strong className="text-rose-700">{forecast.counts.byTier.high_skip_risk}</strong>
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 lg:col-span-7">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ChefHat className="h-4 w-4 text-brand-700" />
                <span className="text-xs font-bold uppercase tracking-wider text-stone-700">
                  Kitchen Cooking Guide ({forecast.prepQuantities.totalTiffins} Tiffins)
                </span>
              </div>
              <span className="text-[11px] text-stone-400">
                Weights: DoW {Math.round((forecast.weights?.dayOfWeekWeight ?? 0.45) * 100)}% ·
                Skips {Math.round((forecast.weights?.consecutiveSkipWeight ?? 0.35) * 100)}% ·
                Holiday {Math.round((forecast.weights?.holidayWeight ?? 0.2) * 100)}%
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-xl border border-stone-100 bg-stone-50 p-3">
                <p className="text-[11px] font-medium text-stone-500">Rotis / Chapatis</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-stone-900">
                  {forecast.prepQuantities.chapatiCount} pcs
                </p>
                <p className="text-[10px] text-stone-400">5 / tiffin + {bufferPct}% buffer</p>
              </div>
              <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-3">
                <p className="text-[11px] font-semibold text-emerald-800">Rice (Every Day)</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-stone-900">
                  {forecast.prepQuantities.riceKg} kg
                </p>
                <p className="text-[10px] text-emerald-700">Daily fixed staple</p>
              </div>
              <div className="rounded-xl border border-brand-200/70 bg-brand-50/40 p-3">
                <p className="truncate text-[11px] font-semibold text-brand-800" title={activeDal}>
                  Dal: {activeDal}
                </p>
                <p className="mt-1 text-lg font-bold tabular-nums text-stone-900">
                  {forecast.prepQuantities.dalLiters} L
                </p>
                <p className="text-[10px] text-stone-500">160 ml / tiffin</p>
              </div>
              <div className="rounded-xl border border-brand-200/70 bg-brand-50/40 p-3">
                <p className="truncate text-[11px] font-semibold text-brand-800" title={activeSabji}>
                  Sabji: {activeSabji}
                </p>
                <p className="mt-1 text-lg font-bold tabular-nums text-stone-900">
                  {forecast.prepQuantities.sabziKg} kg
                </p>
                <p className="text-[10px] text-stone-500">150 g / tiffin</p>
              </div>
              <div className="rounded-xl border border-stone-100 bg-stone-50 p-3">
                <p className="text-[11px] font-medium text-stone-500">Koshimbir / Salad</p>
                <p className="mt-1 text-lg font-bold tabular-nums text-stone-900">
                  {forecast.prepQuantities.saladKoshimbirKg} kg
                </p>
                <p className="text-[10px] text-stone-400">60 g / tiffin</p>
              </div>
            </div>
          </div>
        </div>

        {/* Subscriber Risk Classification & End-of-Shift Surplus Calibration */}
        <div className="mt-5 grid gap-5 lg:grid-cols-12">
          <div className="rounded-xl border border-stone-200 bg-white p-4 lg:col-span-7">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-bold text-stone-900">
                Who Will Eat Today ({forecastSlot})
              </h3>
              <span className="text-xs text-stone-500">
                {forecast.subscriberForecasts.length} active subscribers
              </span>
            </div>

            {forecast.subscriberForecasts.length === 0 ? (
              <p className="py-6 text-center text-xs text-stone-500">
                No active subscribers scheduled for {forecastSlot} on {selectedDate}.
              </p>
            ) : (
              <div className="max-h-64 divide-y divide-stone-100 overflow-y-auto pr-1">
                {forecast.subscriberForecasts.map((sub) => (
                  <div
                    key={sub.customerId}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-stone-900">{sub.customerName}</span>
                        <span className="text-stone-400">({sub.area})</span>
                        <Badge status={sub.riskTier} />
                      </div>
                      <p className="mt-0.5 text-[11px] text-stone-500">
                        {sub.factors.join(' · ')}
                      </p>
                    </div>
                    <div className="text-right">
                      <span className="font-mono font-semibold text-stone-800">
                        {Math.round(sub.skipProbability * 100)}% chance to skip
                      </span>
                      <p className="text-[11px] text-stone-500">{sub.tiffins} tiffin</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <form
            onSubmit={handleLogSurplus}
            className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 lg:col-span-5"
          >
            <div className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-brand-700" />
              <h3 className="text-sm font-bold text-stone-900">
                After-Meal Leftover Log
              </h3>
            </div>
            <p className="text-xs text-stone-500">
              Enter how many tiffins were cooked and eaten after {forecastSlot} to make future estimates more accurate.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input
                label="Cooked Tiffins"
                type="number"
                min={0}
                value={cookedTiffinsValue}
                onChange={(e) => setSurplusForm({ ...surplusForm, cookedTiffins: e.target.value })}
                required
              />
              <Input
                label="Consumed / Delivered"
                type="number"
                min={0}
                value={consumedTiffinsValue}
                onChange={(e) =>
                  setSurplusForm({ ...surplusForm, consumedTiffins: e.target.value })
                }
                required
              />
            </div>

            <Input
              label="Kitchen Shift Note (Optional)"
              placeholder="e.g. Rainy evening, 3 extra walk-ins"
              value={surplusForm.notes}
              onChange={(e) => setSurplusForm({ ...surplusForm, notes: e.target.value })}
            />

            <Button type="submit" size="sm" className="w-full" loading={loggingSurplus}>
              <Flame className="h-3.5 w-3.5" />
              Save Leftover Count
            </Button>

            {forecast.recentShiftSurplus?.length > 0 && (
              <div className="border-t border-stone-100 pt-2 text-[11px] text-stone-600">
                <p className="font-semibold text-stone-700">Recent Shift Logs:</p>
                {forecast.recentShiftSurplus.slice(0, 2).map((s, idx) => (
                  <div key={s._id || s.id || idx} className="mt-1 flex justify-between">
                    <span>
                      {s.date} ({s.slot})
                    </span>
                    <span>
                      Cooked {s.cookedTiffins} · Consumed {s.consumedTiffins} (Surplus{' '}
                      {s.surplusTiffins})
                    </span>
                  </div>
                ))}
              </div>
            )}
          </form>
            </div>
          </div>
        )}
      </div>

      {/* Customer-wise Meal Sheet */}
      <div>
        <h2 className="mb-3 text-base font-bold text-stone-900">
          Customer-wise Meal Distribution ({selectedDate})
        </h2>
        <Table
          rowKey="customerId"
          data={sheet.rows}
          columns={[
            { key: 'customerName', header: 'Customer' },
            { key: 'area', header: 'Nagpur Zone' },
            {
              key: 'lunch',
              header: `Lunch (${settings?.lunchWindow || '12:30–2:30 PM'})`,
              render: (row) => slotBadge(row.lunchState, row.lunchTotal, row.extraLunch),
            },
            {
              key: 'dinner',
              header: `Dinner (${settings?.dinnerWindow || '8:00–10:00 PM'})`,
              render: (row) => slotBadge(row.dinnerState, row.dinnerTotal, row.extraDinner),
            },
          ]}
        />
      </div>

      {/* Requests Queue */}
      <div className="rounded-xl border border-stone-200 bg-white p-5">
        <h2 className="mb-4 text-base font-bold text-stone-900">
          Customer Skip, Pause &amp; Extra Requests
        </h2>
        {requests.length === 0 ? (
          <EmptyState
            title="No skip, pause, or extra meal requests"
            description="Customer meal adjustments and extra tiffin requests will appear here for approval."
          />
        ) : (
        <div className="space-y-3">
          {requests.map((req) => (
            <div
              key={req.id}
              className="flex flex-col justify-between gap-3 rounded-xl border border-stone-200 p-4 lg:flex-row lg:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-stone-900">{req.customerName}</span>
                  <span className="text-xs text-stone-500">({req.area})</span>
                  <Badge status={req.status} />
                </div>
                <p className="text-xs font-medium capitalize text-brand-700">
                  {req.type.replace(/_/g, ' ')} · {req.slot} · {req.startDate}
                  {req.endDate && req.endDate !== req.startDate ? ` → ${req.endDate}` : ''}
                  {req.type === 'extra' ? ` · Qty ${req.quantity}` : ''}
                </p>
                <p className="text-xs text-stone-600">{req.reason}</p>
              </div>

              {req.status === 'pending' ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    placeholder="Admin note (optional)"
                    value={notes[req.id] || ''}
                    onChange={(e) => setNotes({ ...notes, [req.id]: e.target.value })}
                    className="rounded-md border border-stone-300 px-2.5 py-1.5 text-xs focus:border-brand-500 focus:outline-none"
                  />
                  <Button
                    size="sm"
                    onClick={() => {
                      decideMealRequest(req.id, 'approved', notes[req.id] || 'Approved')
                      success(`Approved ${req.customerName}'s request`)
                    }}
                  >
                    Approve
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() => {
                      decideMealRequest(req.id, 'rejected', notes[req.id] || 'Rejected')
                      success(`Rejected ${req.customerName}'s request`)
                    }}
                  >
                    Reject
                  </Button>
                </div>
              ) : (
                <span className="text-xs text-stone-500">{req.adminNote}</span>
              )}
            </div>
          ))}
        </div>
        )}
      </div>

      {/* Weekly Pure-Veg Menu Editor */}
      <div className="rounded-xl border border-stone-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-stone-900">Weekly Pure-Veg Menu Editor</h2>
            <p className="text-xs text-stone-500">
              Update Lunch &amp; Dinner items for any day of the week in MongoDB.
            </p>
          </div>
          <select
            value={menuDay}
            onChange={(e) => setMenuDay(e.target.value)}
            className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-800"
          >
            {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault()
            setSavingMenu(true)
            try {
              await saveMenuDay(menuDay, {
                lunch: { main: menuDraft.lunchMain, sides: menuDraft.lunchSides },
                dinner: { main: menuDraft.dinnerMain, sides: menuDraft.dinnerSides },
              })
              success(`Saved ${menuDay} menu!`)
            } catch (err) {
              error(err?.userMessage || err?.message || 'Could not save menu day.')
            } finally {
              setSavingMenu(false)
            }
          }}
          className="grid gap-4 sm:grid-cols-2"
        >
          <div className="space-y-3 rounded-lg border border-stone-200 bg-stone-50 p-3.5">
            <span className="text-xs font-bold uppercase tracking-wide text-brand-700">Lunch</span>
            <Input
              label="Main Items"
              value={menuDraft.lunchMain}
              onChange={(e) => setMenuDraft({ ...menuDraft, lunchMain: e.target.value })}
              placeholder="e.g. Varhadi Dal Fry, Jeera Rice, 4 Phulkas, Aloo Gobi"
              required
            />
            <Input
              label="Sides"
              value={menuDraft.lunchSides}
              onChange={(e) => setMenuDraft({ ...menuDraft, lunchSides: e.target.value })}
              placeholder="e.g. Koshimbir, Pickle, Papad"
            />
          </div>

          <div className="space-y-3 rounded-lg border border-stone-200 bg-stone-50 p-3.5">
            <span className="text-xs font-bold uppercase tracking-wide text-spice-700">Dinner</span>
            <Input
              label="Main Items"
              value={menuDraft.dinnerMain}
              onChange={(e) => setMenuDraft({ ...menuDraft, dinnerMain: e.target.value })}
              placeholder="e.g. Moong Dal Khichdi, Kadhi, 3 Phulkas, Baingan Bharta"
              required
            />
            <Input
              label="Sides"
              value={menuDraft.dinnerSides}
              onChange={(e) => setMenuDraft({ ...menuDraft, dinnerSides: e.target.value })}
              placeholder="e.g. Roasted Papad, Masala Taak"
            />
          </div>

          <div className="sm:col-span-2 flex justify-end">
            <Button type="submit" size="sm" loading={savingMenu}>
              Save {menuDay} Menu
            </Button>
          </div>
        </form>

        <div className="border-t border-stone-200 pt-4">
          <div className="mb-3">
            <h3 className="text-sm font-bold text-stone-900">Home Page Rotation Display</h3>
            <p className="text-xs text-stone-500">
              Customize the heading, subtitle, and which days appear in the Home page preview strip.
            </p>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault()
              setSavingRotation(true)
              try {
                await updateSettings({
                  rotationTitle: rotationForm.title.trim() || 'This Week’s Pure-Veg Rotation',
                  rotationSubtitle:
                    rotationForm.subtitle.trim() || 'Fresh Vidarbha flavours across Monday to Sunday',
                  rotationFeaturedDays:
                    rotationForm.featuredDays.length > 0
                      ? rotationForm.featuredDays
                      : ['Monday', 'Tuesday', 'Wednesday', 'Thursday'],
                })
                success('Home page rotation display updated!')
              } catch (err) {
                error(err?.userMessage || err?.message || 'Could not update rotation display.')
              } finally {
                setSavingRotation(false)
              }
            }}
            className="space-y-3"
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Section Heading"
                value={rotationForm.title}
                onChange={(e) => setRotationForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="This Week’s Pure-Veg Rotation"
              />
              <Input
                label="Section Subtitle"
                value={rotationForm.subtitle}
                onChange={(e) => setRotationForm((prev) => ({ ...prev, subtitle: e.target.value }))}
                placeholder="Fresh Vidarbha flavours across Monday to Sunday"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                Featured Days on Home Page
              </label>
              <div className="flex flex-wrap gap-2">
                {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map((d) => {
                  const selected = rotationForm.featuredDays.includes(d)
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() =>
                        setRotationForm((prev) => ({
                          ...prev,
                          featuredDays: selected
                            ? prev.featuredDays.filter((item) => item !== d)
                            : [...prev.featuredDays, d],
                        }))
                      }
                      className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                        selected
                          ? 'border-brand-600 bg-brand-600 text-white'
                          : 'border-stone-300 bg-white text-stone-600 hover:bg-stone-50'
                      }`}
                    >
                      {d.slice(0, 3)}
                    </button>
                  )
                })}
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" variant="secondary" size="sm" loading={savingRotation}>
                Save Display Settings
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  )
}
