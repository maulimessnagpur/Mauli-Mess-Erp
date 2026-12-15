import mongoose from 'mongoose'

const mealScheduleLogSchema = new mongoose.Schema(
  {
    date: { type: String, required: true, index: true }, // YYYY-MM-DD
    slot: { type: String, enum: ['lunch', 'dinner'], required: true, index: true },
    customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    status: {
      type: String,
      enum: ['confirmed', 'attended', 'skipped', 'paused', 'extra', 'no_show'],
      default: 'confirmed',
    },
    skipProbability: { type: Number, min: 0, max: 1, default: 0 },
    riskTier: {
      type: String,
      enum: ['confirmed', 'likely_attending', 'high_skip_risk'],
      default: 'confirmed',
    },
    nudgeSentAt: { type: Date, default: null },
    customerConfirmedAt: { type: Date, default: null },
    quantity: { type: Number, default: 1 },
  },
  { timestamps: true }
)

mealScheduleLogSchema.index({ date: 1, slot: 1, customerId: 1 }, { unique: true })

const shiftSurplusLogSchema = new mongoose.Schema(
  {
    date: { type: String, required: true, index: true }, // YYYY-MM-DD
    slot: { type: String, enum: ['lunch', 'dinner'], required: true },
    predictedTiffins: { type: Number, required: true },
    cookedTiffins: { type: Number, required: true },
    consumedTiffins: { type: Number, required: true },
    surplusTiffins: { type: Number, default: 0 },
    shortageTiffins: { type: Number, default: 0 },
    notes: { type: String, default: '' },
    loggedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
)

shiftSurplusLogSchema.index({ date: 1, slot: 1 }, { unique: true })

export const MealScheduleLog = mongoose.model('MealScheduleLog', mealScheduleLogSchema)
export const ShiftSurplusLog = mongoose.model('ShiftSurplusLog', shiftSurplusLogSchema)

export default MealScheduleLog
