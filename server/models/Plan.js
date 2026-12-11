import mongoose from 'mongoose'

const planSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, default: '' },
    slots: {
      type: [String],
      enum: ['lunch', 'dinner'],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one meal slot (lunch or dinner) is required',
      },
    },
    schedule: {
      type: String,
      enum: ['daily', 'mon_sat'],
      default: 'mon_sat',
    },
    durationDays: { type: Number, required: true, min: 1 },
    price: { type: Number, required: true, min: 0 },
    badgeText: { type: String, default: 'Most Popular', trim: true },
    features: { type: [String], default: [] },
    sortOrder: { type: Number, default: 10 },
    popular: { type: Boolean, default: false },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
)

const Plan = mongoose.model('Plan', planSchema)
export default Plan
