import mongoose from 'mongoose'

const paymentStatus = ['pending', 'verified', 'rejected', 'pending_payment']
const paymentType = ['upi', 'cash', 'other']

const paymentSchema = new mongoose.Schema({
  customerId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Customer',
    required: true,
    index: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  amount: {
    type: Number,
    required: true
  },
  dueAmount: {
    type: Number,
    default: null
  },
  type: {
    type: String,
    enum: paymentType,
    required: true
  },
  upiId: {
    type: String,
    default: null
  },
  utr: {
    type: String,
    default: null,
    unique: true,
    trim: true
  },
  proofUrl: {
    type: String,
    default: null
  },
  imageUrl: {
    type: String,
    default: null
  },
  status: {
    type: String,
    enum: paymentStatus,
    default: 'pending'
  },
  notes: {
    type: String,
    default: null
  },
  verifiedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  verifiedAt: {
    type: Date,
    default: null
  },
  rejectedReason: {
    type: String,
    default: null
  },
  offlineNote: {
    type: String,
    default: null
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

// Index for pending payments
paymentSchema.index({ customerId: 1, status: 1, createdAt: -1 })

const Payment = mongoose.model('Payment', paymentSchema)
export default Payment
