import mongoose from 'mongoose'

const membershipStatus = ['active', 'expired', 'paused', 'cancelled', 'pending']

const membershipSchema = new mongoose.Schema({
  customerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer',
    required: true,
    index: true
  },
  planId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Plan',
    required: true
  },
  startDate: {
    type: Date,
    required: true
  },
  endDate: {
    type: Date,
    required: true
  },
  renewalDate: {
    type: Date,
    default: null
  },
  status: {
    type: String,
    enum: membershipStatus,
    default: 'pending'
  },
  monthlyCharges: {
    type: Number,
    required: true
  },
  notes: {
    type: String,
    default: null
  },
  pausedDates: [{
    date: { type: Date, required: true },
    reason: { type: String, default: null },
    pausedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  }],
  skippedDates: [{
    date: { type: Date, required: true },
    reason: { type: String, default: null },
    skippedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
  }],
  cancelledDate: {
    type: Date,
    default: null
  },
  cancelledBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  adjustmentHistory: [{
    amountChange: Number,
    reason: String,
    adjustedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    adjustedAt: { type: Date, default: Date.now }
  }]
}, { timestamps: true })

// Auto-expire membership
membershipSchema.index({ endDate: 1, status: 1 })

const Membership = mongoose.model('Membership', membershipSchema)
export default Membership
