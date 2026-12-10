import mongoose from 'mongoose'

const notificationSchema = new mongoose.Schema(
  {
    targetRole: {
      type: String,
      enum: ['customer', 'admin', 'delivery'],
      default: 'customer',
    },
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    read: { type: Boolean, default: false },
  },
  { timestamps: true }
)

notificationSchema.index({ targetRole: 1, customerId: 1, read: 1 })

const Notification = mongoose.model('Notification', notificationSchema)
export default Notification
