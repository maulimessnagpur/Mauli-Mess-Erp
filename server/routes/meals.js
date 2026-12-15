import express from 'express'
import { authenticate, authorize, asyncHandler } from '../middleware/auth.js'
import { generateDailyMealSheet } from '../services/mealSheetService.js'
import {
  generateKitchenPrepForecast,
  recordShiftSurplus,
  runPreCutoffNudgeJob,
} from '../services/kitchenForecastService.js'
import Customer from '../models/Customer.js'
import MealRequest from '../models/MealRequest.js'
import { MealScheduleLog } from '../models/MealScheduleLog.js'
import { checkGroqConnection } from '../services/groqService.js'

const router = express.Router()

router.get(
  '/daily',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (req, res) => {
    const date = req.query.date || new Date().toISOString().slice(0, 10)
    const sheet = await generateDailyMealSheet(date)
    res.json({ success: true, data: sheet })
  })
)

// Check Groq AI connection status (supports ?ping=true for live API probe)
router.get(
  '/ai-status',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (req, res) => {
    const livePing = req.query.ping === 'true'
    const status = await checkGroqConnection({ livePing })
    res.json({ success: true, data: status })
  })
)

// Smart Daily Meal & Kitchen Prep Forecasting endpoint
router.get(
  '/prep-forecast',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (req, res) => {
    const date = req.query.date || new Date().toISOString().slice(0, 10)
    const slot = req.query.slot === 'dinner' ? 'dinner' : 'lunch'
    const bufferPct = req.query.bufferPct !== undefined ? Number(req.query.bufferPct) : null
    const sabji = typeof req.query.sabji === 'string' ? req.query.sabji.trim() : ''
    const dal = typeof req.query.dal === 'string' ? req.query.dal.trim() : ''
    const forecast = await generateKitchenPrepForecast(date, slot, bufferPct, { sabji, dal })
    res.json({ success: true, data: forecast })
  })
)

// Trigger targeted cutoff nudges to High Skip Risk subscribers
router.post(
  '/nudge-high-risk',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (req, res) => {
    const date = req.body?.date || new Date().toISOString().slice(0, 10)
    const slot = req.body?.slot === 'dinner' ? 'dinner' : 'lunch'
    const result = await runPreCutoffNudgeJob(date, slot, { sendWhatsApp: true })
    res.json({
      success: true,
      data: result,
      message: `Sent cutoff nudges to ${result.nudgedCount} High Skip Risk subscriber(s).`,
    })
  })
)

// Log actual cooked vs consumed tiffins at shift end to calibrate weekly weights
router.post(
  '/shift-surplus',
  authenticate,
  authorize('super_admin', 'admin', 'manager'),
  asyncHandler(async (req, res) => {
    const { date, slot = 'lunch', predictedTiffins, cookedTiffins, consumedTiffins, notes } = req.body || {}
    if (!date || cookedTiffins === undefined || consumedTiffins === undefined) {
      return res.status(400).json({
        success: false,
        message: 'date, cookedTiffins, and consumedTiffins are required.',
      })
    }
    const result = await recordShiftSurplus({
      date,
      slot: slot === 'dinner' ? 'dinner' : 'lunch',
      predictedTiffins,
      cookedTiffins,
      consumedTiffins,
      notes,
      loggedBy: req.user._id,
    })
    res.json({
      success: true,
      data: result,
      message: 'Shift surplus logged and weekly AI forecast weights calibrated.',
    })
  })
)

// One-tap customer confirmation or skip from cutoff nudge
router.post(
  '/quick-confirm',
  authenticate,
  asyncHandler(async (req, res) => {
    const { date, slot = 'lunch', action = 'confirm' } = req.body || {}
    const targetDate = date || new Date().toISOString().slice(0, 10)
    const cleanSlot = slot === 'dinner' ? 'dinner' : 'lunch'

    const customer = await Customer.findOne({ userId: req.user._id })
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer profile not found.' })
    }

    if (action === 'skip') {
      const start = new Date(`${targetDate}T00:00:00.000Z`)
      const end = new Date(`${targetDate}T23:59:59.999Z`)
      await MealRequest.create({
        customerId: customer._id,
        requestType: 'skip',
        startDate: start,
        endDate: end,
        days: [{ date: start, slot: cleanSlot, quantity: 1 }],
        reason: 'Skipped via one-tap pre-cutoff reminder',
        status: 'approved',
        adminNote: 'Auto-approved via pre-cutoff nudge',
      })

      await MealScheduleLog.findOneAndUpdate(
        { date: targetDate, slot: cleanSlot, customerId: customer._id },
        {
          $set: {
            status: 'skipped',
            riskTier: 'high_skip_risk',
            skipProbability: 1,
          },
        },
        { upsert: true }
      )

      return res.json({
        success: true,
        message: `Your ${cleanSlot} tiffin for ${targetDate} is marked Skipped.`,
      })
    }

    await MealScheduleLog.findOneAndUpdate(
      { date: targetDate, slot: cleanSlot, customerId: customer._id },
      {
        $set: {
          status: 'confirmed',
          riskTier: 'confirmed',
          skipProbability: 0.02,
          customerConfirmedAt: new Date(),
        },
      },
      { upsert: true }
    )

    res.json({
      success: true,
      message: `Confirmed! Your ${cleanSlot} tiffin for ${targetDate} is locked in for kitchen prep.`,
    })
  })
)

export default router
