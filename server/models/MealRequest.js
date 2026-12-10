import mongoose from 'mongoose'

const requestType = ['skip', 'pause', 'extra', 'quantity_change']
const requestStatus = ['pending', 'approved', 'rejected', 'modified']

const mealRequestSchema = new mongoose.Schema({
  customerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer',
    required: true
  },
  requestType: {
    type: String,
    enum: requestType,
    required: true
  },
  startDate: {
    type: Date,
    required: true
  },
  endDate: {
    type: Date
  },
  days: [{
    date: { type: Date, required: true },
    slot: {
      type: String,
      enum: ['lunch', 'dinner'],
      required: true
    },
    quantity: {
      type: Number,
      default: 1
    }
  }],
  quantityChange: {
    type: Number,
    default: null
  },
  notes: {
    type: String,
    default: null
  },
  status: {
    type: String,
    enum: requestStatus,
    default: 'pending'
  },
  modifiedOriginalData: {
    type: mongoose.Schema.Types.Mixed,
    default: null
  },
  adminNotes: {
    type: String,
    default: null
  },
  processedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  processedAt: {
    type: Date,
    default: null
  },
  expiryDate: {
    type: Date,
    default: () => new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
})

mealRequestSchema.index({ customerId: 1, status: 1 })
mealRequestSchema.index({ status: 1 })

const MealRequest = mongoose.model('MealRequest', mealRequestSchema)
export default MealRequest
