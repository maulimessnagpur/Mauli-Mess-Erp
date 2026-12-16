import Customer from '../models/Customer.js'
import Membership from '../models/Membership.js'
import MealRequest from '../models/MealRequest.js'
import Delivery from '../models/Delivery.js'
import Notification from '../models/Notification.js'
import Setting, { setSetting } from '../models/Setting.js'
import { MealScheduleLog, ShiftSurplusLog } from '../models/MealScheduleLog.js'
import { sendCustomerWhatsAppMessage } from '../utils/whatsappService.js'
import { analyzeKitchenForecastWithGroq, DEFAULT_GROQ_MODEL, isGroqConfigured } from './groqService.js'
import { logger } from '../utils/logger.js'

// Key Nagpur & Maharashtra regional holidays / exam-break dates (MM-DD or YYYY-MM-DD)
const REGIONAL_HOLIDAYS = new Set([
  '01-26', // Republic Day
  '02-19', // Chhatrapati Shivaji Maharaj Jayanti
  '03-14', // Holi / Dhulivandan
  '03-30', // Gudi Padwa
  '04-14', // Dr. Babasaheb Ambedkar Jayanti
  '05-01', // Maharashtra Day
  '08-15', // Independence Day
  '08-27', // Ganesh Chaturthi
  '10-02', // Gandhi Jayanti
  '10-20', // Dussehra (Nagpur Deekshabhoomi)
  '11-01', // Diwali Laxmi Pujan
  '12-25', // Christmas
])

const DEFAULT_WEIGHTS = {
  dayOfWeekWeight: 0.45,
  consecutiveSkipWeight: 0.35,
  holidayWeight: 0.20,
  safetyBufferPct: 5,
  lastCalibratedAt: null,
}

export async function getForecastWeights() {
  try {
    const doc = await Setting.findOne({ key: 'ai_forecast_weights' }).lean()
    if (doc && doc.value && typeof doc.value === 'object') {
      return { ...DEFAULT_WEIGHTS, ...doc.value }
    }
  } catch {
    // fallback to defaults
  }
  return { ...DEFAULT_WEIGHTS }
}

/**
 * Calibrates weekly prediction weights based on recent cooked vs. consumed shift logs.
 */
export async function calibrateForecastWeights() {
  const recentShifts = await ShiftSurplusLog.find().sort({ date: -1 }).limit(14).lean()
  if (recentShifts.length === 0) return getForecastWeights()

  const current = await getForecastWeights()
  let totalSurplus = 0
  let totalShortage = 0
  let totalCooked = 0

  for (const s of recentShifts) {
    totalSurplus += Math.max(0, (s.cookedTiffins || 0) - (s.consumedTiffins || 0))
    totalShortage += Math.max(0, (s.consumedTiffins || 0) - (s.cookedTiffins || 0))
    totalCooked += Math.max(1, s.cookedTiffins || 1)
  }

  const surplusRatio = totalSurplus / totalCooked
  const shortageRatio = totalShortage / totalCooked

  let nextBuffer = current.safetyBufferPct
  let nextConsecWeight = current.consecutiveSkipWeight
  let nextDowWeight = current.dayOfWeekWeight

  if (surplusRatio > 0.08) {
    nextBuffer = Math.max(2, Number((nextBuffer - 1).toFixed(1)))
    nextConsecWeight = Math.min(0.45, Number((nextConsecWeight + 0.02).toFixed(2)))
    nextDowWeight = Number((1 - nextConsecWeight - current.holidayWeight).toFixed(2))
  } else if (shortageRatio > 0.03) {
    nextBuffer = Math.min(12, Number((nextBuffer + 1.5).toFixed(1)))
    nextConsecWeight = Math.max(0.25, Number((nextConsecWeight - 0.02).toFixed(2)))
    nextDowWeight = Number((1 - nextConsecWeight - current.holidayWeight).toFixed(2))
  }

  const updated = {
    ...current,
    dayOfWeekWeight: nextDowWeight,
    consecutiveSkipWeight: nextConsecWeight,
    safetyBufferPct: nextBuffer,
    lastCalibratedAt: new Date().toISOString(),
  }

  await setSetting(
    'ai_forecast_weights',
    updated,
    'Auto-calibrated AI kitchen prep forecasting weights from shift surplus feedback'
  )
  return updated
}

/**
 * Converts tiffin count into concrete Nagpur pure-veg kitchen prep quantities.
 */
export function computeKitchenPrepQuantities(tiffinCount, slot = 'lunch', bufferPct = 0) {
  const count = Math.max(0, Math.round(tiffinCount))
  const factor = 1 + Math.max(0, Number(bufferPct || 0)) / 100
  const chapatisPerTiffin = 5
  const baseChapatis = count * chapatisPerTiffin
  const chapatiCount = bufferPct > 0 && count > 0 ? Math.ceil(baseChapatis * factor) : baseChapatis
  const riceKgPerTiffin = slot === 'lunch' ? 0.14 : 0.11
  const dalLitersPerTiffin = 0.16
  const sabziKgPerTiffin = 0.15

  return {
    totalTiffins: count,
    chapatiCount,
    riceKg: Number((count * riceKgPerTiffin * factor).toFixed(1)),
    dalLiters: Number((count * dalLitersPerTiffin * factor).toFixed(1)),
    sabziKg: Number((count * sabziKgPerTiffin * factor).toFixed(1)),
    saladKoshimbirKg: Number((count * 0.06 * factor).toFixed(1)),
  }
}

/**
 * Inspects last 30 days of MealScheduleLog + MealRequest + Delivery history per customer
 * and generates Skip-Probability Scores & Kitchen Prep Forecast.
 */
export async function generateKitchenPrepForecast(dateStr, slot = 'lunch', overrideBufferPct = null, menuItems = {}) {
  const targetDate = dateStr || new Date().toISOString().slice(0, 10)
  const targetObj = new Date(`${targetDate}T12:00:00.000Z`)
  const targetDow = targetObj.getUTCDay()
  const mmdd = targetDate.slice(5)
  const isHoliday = REGIONAL_HOLIDAYS.has(mmdd) || REGIONAL_HOLIDAYS.has(targetDate)
  const isWeekend = targetDow === 0 || targetDow === 6

  const start30 = new Date(targetObj.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  const dayStart = new Date(`${targetDate}T00:00:00.000Z`)
  const dayEnd = new Date(`${targetDate}T23:59:59.999Z`)

  const weights = await getForecastWeights()
  let safetyBufferPct =
    overrideBufferPct !== null && !Number.isNaN(Number(overrideBufferPct))
      ? Math.max(0, Math.min(25, Number(overrideBufferPct)))
      : weights.safetyBufferPct

  const [
    customers,
    activeMemberships,
    approvedRequests,
    recentLogs,
    recentRequests30,
    recentDeliveries30,
    existingTargetLogs,
    recentShiftSurplus,
  ] = await Promise.all([
    Customer.find({ isActive: true }).populate('userId', 'name mobile').lean(),
    Membership.find({
      status: { $in: ['active', 'paused'] },
      startDate: { $lte: dayEnd },
      endDate: { $gte: dayStart },
    })
      .populate('planId', 'slots')
      .lean(),
    MealRequest.find({
      status: 'approved',
      startDate: { $lte: dayEnd },
      $or: [{ endDate: { $gte: dayStart } }, { endDate: null }],
    }).lean(),
    MealScheduleLog.find({
      date: { $gte: start30, $lt: targetDate },
      slot,
    })
      .sort({ date: -1 })
      .lean(),
    MealRequest.find({
      status: 'approved',
      requestType: { $in: ['skip', 'pause'] },
      startDate: { $gte: new Date(`${start30}T00:00:00.000Z`), $lt: dayStart },
    }).lean(),
    Delivery.find({
      date: { $gte: start30, $lt: targetDate },
      slot,
    }).lean(),
    MealScheduleLog.find({ date: targetDate, slot }).lean(),
    ShiftSurplusLog.find({ slot }).sort({ date: -1 }).limit(7).lean(),
  ])

  const membershipByCustomer = new Map(activeMemberships.map((m) => [String(m.customerId), m]))
  const targetLogByCustomer = new Map(existingTargetLogs.map((l) => [String(l.customerId), l]))

  let hardConfirmedTiffins = 0
  let expectedUnconfirmedTiffins = 0
  let extraGuestTiffins = 0
  let explicitlySkippedCount = 0
  let pausedCount = 0

  const countsByTier = {
    confirmed: 0,
    likely_attending: 0,
    high_skip_risk: 0,
  }

  const subscriberForecasts = []

  for (const c of customers) {
    const cid = String(c._id)
    const membership = membershipByCustomer.get(cid)
    if (!membership) continue

    const planSlots = Array.isArray(membership.planId?.slots) ? membership.planId.slots : null
    const rawSlotQty = slot === 'lunch' ? Number(c.lunchQty || 0) : Number(c.dinnerQty || 0)
    const baseQty = planSlots ? (planSlots.includes(slot) ? Math.max(1, rawSlotQty || 1) : 0) : rawSlotQty
    const custReqs = approvedRequests.filter((r) => String(r.customerId) === cid)

    const isPaused =
      membership.status === 'paused' || custReqs.some((r) => r.requestType === 'pause')
    const isExplicitlySkipped = custReqs.some(
      (r) => r.requestType === 'skip' && r.days.some((d) => d.slot === slot)
    )
    const extraQty = custReqs
      .filter((r) => r.requestType === 'extra')
      .reduce(
        (sum, r) =>
          sum +
          r.days
            .filter((d) => d.slot === slot)
            .reduce((s, d) => s + Number(d.quantity || 1), 0),
        0
      )

    if (isPaused) {
      pausedCount += 1
      continue
    }

    if (isExplicitlySkipped) {
      explicitlySkippedCount += 1
      continue
    }

    const totalSlotTiffins = baseQty + extraQty
    if (totalSlotTiffins <= 0) continue

    extraGuestTiffins += extraQty

    const existingLog = targetLogByCustomer.get(cid)
    const explicitlyConfirmed = Boolean(existingLog?.customerConfirmedAt)

    const custLogs = recentLogs.filter((l) => String(l.customerId) === cid)
    const custSkips30 = recentRequests30.filter(
      (r) =>
        String(r.customerId) === cid &&
        (r.requestType === 'pause' || r.days.some((d) => d.slot === slot))
    )
    const custDels = recentDeliveries30.filter((d) => String(d.customerId) === cid)

    // 1) Day-of-week skip rate
    const sameDowLogs = custLogs.filter(
      (l) => new Date(`${l.date}T12:00:00.000Z`).getUTCDay() === targetDow
    )
    const sameDowSkips = sameDowLogs.filter((l) =>
      ['skipped', 'paused', 'no_show'].includes(l.status)
    ).length
    const dowRequestSkips = custSkips30.filter(
      (r) => new Date(r.startDate).getUTCDay() === targetDow
    ).length

    let dowSkipRate = 0.08
    if (sameDowLogs.length >= 2) {
      dowSkipRate = sameDowSkips / sameDowLogs.length
    } else if (dowRequestSkips > 0) {
      dowSkipRate = Math.min(0.85, dowRequestSkips * 0.3)
    } else if (isWeekend) {
      dowSkipRate = 0.24
    }

    // 2) Consecutive recent skips signal
    let consecutiveSkips = 0
    for (const l of custLogs.slice(0, 4)) {
      if (['skipped', 'paused', 'no_show'].includes(l.status)) {
        consecutiveSkips += 1
      } else {
        break
      }
    }
    const notDeliveredRecent = custDels
      .slice(0, 3)
      .filter((d) => d.status === 'not_delivered').length
    const consecutiveScore = Math.min(1, (consecutiveSkips + notDeliveredRecent) * 0.35)

    // 3) Holiday / exam calendar signal
    const holidayScore = isHoliday ? 0.72 : isWeekend ? 0.25 : 0.05

    let skipProbability =
      weights.dayOfWeekWeight * dowSkipRate +
      weights.consecutiveSkipWeight * consecutiveScore +
      weights.holidayWeight * holidayScore

    if (explicitlyConfirmed || extraQty > 0) {
      skipProbability = 0.02
    }

    skipProbability = Number(Math.max(0.02, Math.min(0.95, skipProbability)).toFixed(2))

    let riskTier = 'confirmed'
    if (explicitlyConfirmed || extraQty > 0 || skipProbability < 0.22) {
      riskTier = 'confirmed'
    } else if (skipProbability < 0.52) {
      riskTier = 'likely_attending'
    } else {
      riskTier = 'high_skip_risk'
    }

    countsByTier[riskTier] += totalSlotTiffins

    if (riskTier === 'confirmed') {
      hardConfirmedTiffins += totalSlotTiffins
      expectedUnconfirmedTiffins += totalSlotTiffins
    } else {
      expectedUnconfirmedTiffins += totalSlotTiffins * (1 - skipProbability)
    }

    const factors = []
    if (explicitlyConfirmed) factors.push('One-tap confirmed by member')
    if (extraQty > 0) factors.push(`+${extraQty} guest tiffin booked`)
    if (consecutiveSkips > 0) factors.push(`${consecutiveSkips} consecutive recent skip(s)`)
    if (dowSkipRate >= 0.35) factors.push('Frequent skip pattern on this weekday')
    if (isHoliday) factors.push('Nagpur holiday / break window')
    if (factors.length === 0) factors.push('Consistent 30-day attendance')

    subscriberForecasts.push({
      customerId: cid,
      customerName: c.userId?.name || 'Subscriber',
      mobile: c.userId?.mobile || '',
      area: c.area,
      tiffins: totalSlotTiffins,
      baseQty,
      extraQty,
      skipProbability,
      riskTier,
      factors,
      nudgeSentAt: existingLog?.nudgeSentAt || null,
      customerConfirmedAt: existingLog?.customerConfirmedAt || null,
    })
  }

  const tierPriority = { high_skip_risk: 0, likely_attending: 1, confirmed: 2 }
  subscriberForecasts.sort(
    (a, b) =>
      tierPriority[a.riskTier] - tierPriority[b.riskTier] ||
      b.skipProbability - a.skipProbability
  )

  // Refine skip probabilities, personalized Marathi/English nudges, and kitchen advisory via Groq LLM
  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  const groqMeta = {
    enabled: isGroqConfigured(),
    used: false,
    model: process.env.GROQ_MODEL || DEFAULT_GROQ_MODEL,
    kitchenSummary: '',
  }

  const groqResult = await analyzeKitchenForecastWithGroq({
    date: targetDate,
    slot,
    dayOfWeekName: dayNames[targetDow],
    isHoliday,
    isWeekend,
    safetyBufferPct,
    sabji: menuItems?.sabji || '',
    dal: menuItems?.dal || '',
    subscribers: subscriberForecasts,
    recentShiftSurplus,
  })

  if (groqResult?.parsed && Array.isArray(groqResult.parsed.subscribers)) {
    groqMeta.used = true
    groqMeta.model = groqResult.model || groqMeta.model
    groqMeta.kitchenSummary = String(groqResult.parsed.kitchenSummary || '').trim()

    if (
      overrideBufferPct === null &&
      typeof groqResult.parsed.recommendedBufferPct === 'number' &&
      !Number.isNaN(groqResult.parsed.recommendedBufferPct)
    ) {
      safetyBufferPct = Math.max(0, Math.min(20, Number(groqResult.parsed.recommendedBufferPct)))
    }

    const aiByCustomer = new Map(
      groqResult.parsed.subscribers.map((item) => [String(item.customerId), item])
    )

    countsByTier.confirmed = 0
    countsByTier.likely_attending = 0
    countsByTier.high_skip_risk = 0
    hardConfirmedTiffins = 0
    expectedUnconfirmedTiffins = 0

    for (const sub of subscriberForecasts) {
      const aiSub = aiByCustomer.get(sub.customerId)
      if (aiSub && !sub.customerConfirmedAt && sub.extraQty === 0) {
        const refinedProb = Number(
          Math.max(0.02, Math.min(0.95, Number(aiSub.skipProbability ?? sub.skipProbability))).toFixed(2)
        )
        const validTiers = ['confirmed', 'likely_attending', 'high_skip_risk']
        const refinedTier = validTiers.includes(aiSub.riskTier)
          ? aiSub.riskTier
          : refinedProb < 0.22
            ? 'confirmed'
            : refinedProb < 0.52
              ? 'likely_attending'
              : 'high_skip_risk'

        sub.skipProbability = refinedProb
        sub.riskTier = refinedTier
        if (aiSub.reason) {
          sub.factors = [String(aiSub.reason).trim(), ...sub.factors.slice(0, 1)]
        }
        if (aiSub.whatsappNudge) {
          sub.customWhatsappNudge = String(aiSub.whatsappNudge).trim()
        }
      }

      countsByTier[sub.riskTier] += sub.tiffins
      if (sub.riskTier === 'confirmed') {
        hardConfirmedTiffins += sub.tiffins
        expectedUnconfirmedTiffins += sub.tiffins
      } else {
        expectedUnconfirmedTiffins += sub.tiffins * (1 - sub.skipProbability)
      }
    }

    subscriberForecasts.sort(
      (a, b) =>
        tierPriority[a.riskTier] - tierPriority[b.riskTier] ||
        b.skipProbability - a.skipProbability
    )
  }

  const totalScheduledTiffins =
    countsByTier.confirmed + countsByTier.likely_attending + countsByTier.high_skip_risk

  const rawPredictedTiffins = Math.round(expectedUnconfirmedTiffins)
  const bufferedEstimate = Math.round(rawPredictedTiffins * (1 + safetyBufferPct / 100))
  const recommendedPrepTiffins =
    totalScheduledTiffins === 0
      ? 0
      : Math.max(hardConfirmedTiffins, bufferedEstimate)
  const safetyBufferTiffins = Math.max(0, recommendedPrepTiffins - rawPredictedTiffins)

  const prepQuantities = computeKitchenPrepQuantities(recommendedPrepTiffins, slot, safetyBufferPct)
  const hardConfirmedPrepQuantities = computeKitchenPrepQuantities(totalScheduledTiffins, slot, 0)

  return {
    date: targetDate,
    slot,
    isHoliday,
    isWeekend,
    weights,
    safetyBufferPct,
    ai: groqMeta,
    groq: groqMeta,
    counts: {
      totalScheduledTiffins,
      hardConfirmedTiffins,
      expectedAttendanceTiffins: rawPredictedTiffins,
      safetyBufferTiffins,
      recommendedPrepTiffins,
      extraGuestTiffins,
      explicitlySkippedCount,
      pausedCount,
      byTier: countsByTier,
    },
    prepQuantities,
    hardConfirmedPrepQuantities,
    subscriberForecasts,
    recentShiftSurplus,
  }
}

/**
 * Persists daily forecast classifications into MealScheduleLog and sends targeted
 * WhatsApp + in-app cutoff nudges ONLY to High Skip Risk subscribers.
 */
export async function runPreCutoffNudgeJob(dateStr, slot = 'lunch', { sendWhatsApp = true } = {}) {
  const forecast = await generateKitchenPrepForecast(dateStr, slot)
  let nudgedCount = 0

  for (const sub of forecast.subscriberForecasts) {
    const existing = await MealScheduleLog.findOne({
      date: forecast.date,
      slot,
      customerId: sub.customerId,
    })

    const shouldNudge =
      sub.riskTier === 'high_skip_risk' &&
      !sub.customerConfirmedAt &&
      (!existing || !existing.nudgeSentAt)

    await MealScheduleLog.findOneAndUpdate(
      { date: forecast.date, slot, customerId: sub.customerId },
      {
        $set: {
          skipProbability: sub.skipProbability,
          riskTier: sub.riskTier,
          quantity: sub.tiffins,
          ...(shouldNudge ? { nudgeSentAt: new Date() } : {}),
        },
        $setOnInsert: {
          status: 'confirmed',
        },
      },
      { upsert: true, new: true }
    )

    if (shouldNudge) {
      nudgedCount += 1
      const slotSettingDoc = await Setting.findOne({ key: slot === 'lunch' ? 'lunchWindow' : 'dinnerWindow' }).lean()
      const slotWindowText = slotSettingDoc?.value || (slot === 'lunch' ? '12:30 PM – 2:30 PM' : '8:00 PM – 10:00 PM')
      const slotLabel = `${slot === 'lunch' ? 'Lunch' : 'Dinner'} (${slotWindowText})`

      await Notification.create({
        targetRole: 'customer',
        customerId: sub.customerId,
        title: `Confirm Today's ${slot === 'lunch' ? 'Lunch' : 'Dinner'} Tiffin`,
        message: `Namaskar ${sub.customerName}! Please confirm if you need today's ${slotLabel} tiffin or tap Skip before kitchen cutoff so we cook fresh without food wastage.`,
      })

      if (sendWhatsApp && sub.mobile) {
        const waText =
          sub.customWhatsappNudge ||
          [
            `🍱 *Mauli Mess Nagpur — ${slot === 'lunch' ? 'Lunch' : 'Dinner'} Cutoff Check*`,
          `Namaskar ${sub.customerName},`,
          `Will you be taking today's *${slotLabel}* tiffin?`,
          `Please confirm or skip in your Mauli Mess portal before cutoff so we prepare fresh food with zero wastage. 🙏`,
        ].join('\n')
        await sendCustomerWhatsAppMessage(sub.mobile, waText)
      }
    }
  }

  logger.info(
    `Kitchen Forecast Job (${forecast.date} ${slot}): total=${forecast.counts.totalScheduledTiffins}, highRisk=${forecast.counts.byTier.high_skip_risk}, nudged=${nudgedCount}`
  )

  return {
    ...forecast,
    nudgedCount,
  }
}

/**
 * Logs actual cooked vs. consumed tiffins after a shift and recalibrates weekly prediction weights.
 */
export async function recordShiftSurplus({
  date,
  slot = 'lunch',
  predictedTiffins,
  cookedTiffins,
  consumedTiffins,
  notes = '',
  loggedBy = null,
}) {
  const cooked = Math.max(0, Number(cookedTiffins || 0))
  const consumed = Math.max(0, Number(consumedTiffins || 0))
  const predicted = Math.max(0, Number(predictedTiffins || cooked))
  const surplus = Math.max(0, cooked - consumed)
  const shortage = Math.max(0, consumed - cooked)

  const entry = await ShiftSurplusLog.findOneAndUpdate(
    { date, slot },
    {
      $set: {
        predictedTiffins: predicted,
        cookedTiffins: cooked,
        consumedTiffins: consumed,
        surplusTiffins: surplus,
        shortageTiffins: shortage,
        notes: String(notes || '').trim(),
        loggedBy,
      },
    },
    { upsert: true, new: true }
  )

  const activeCustomers = await Customer.find({ isActive: true }).lean()
  for (const c of activeCustomers) {
    const qty = slot === 'lunch' ? Number(c.lunchQty || 0) : Number(c.dinnerQty || 0)
    if (qty <= 0) continue
    await MealScheduleLog.findOneAndUpdate(
      { date, slot, customerId: c._id },
      {
        $setOnInsert: {
          status: 'attended',
          quantity: qty,
          riskTier: 'confirmed',
          skipProbability: 0.05,
        },
      },
      { upsert: true }
    )
  }

  const updatedWeights = await calibrateForecastWeights()
  return { entry, updatedWeights }
}
