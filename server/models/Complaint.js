import mongoose from 'mongoose'

const complaintSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
    },
    category: {
      type: String,
      enum: ['delivery', 'food_quality', 'quantity', 'billing'],
      default: 'delivery',
    },
    subject: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['open', 'in_progress', 'resolved'],
      default: 'open',
    },
    adminResponse: { type: String, default: '' },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  { timestamps: true }
)

const Complaint = mongoose.model('Complaint', complaintSchema)
export default Complaint
