import mongoose from 'mongoose'

const deliverySchema = new mongoose.Schema(
  {
    date: { type: String, required: true, index: true }, // YYYY-MM-DD
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
    },
    slot: {
      type: String,
      enum: ['lunch', 'dinner'],
      required: true,
    },
    quantity: { type: Number, default: 1, min: 1 },
    area: { type: String, required: true, trim: true },
    address: { type: String, required: true },
    instructions: { type: String, default: '' },
    lat: { type: Number, default: 21.1458 },
    lng: { type: Number, default: 79.0882 },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    riderName: { type: String, default: 'Unassigned' },
    status: {
      type: String,
      enum: ['pending', 'out_for_delivery', 'delivered', 'not_delivered'],
      default: 'pending',
    },
    note: { type: String, default: '' },
    deliveredAt: { type: Date, default: null },
  },
  { timestamps: true }
)

deliverySchema.index({ date: 1, slot: 1, area: 1 })
deliverySchema.index({ assignedTo: 1, date: 1 })

const Delivery = mongoose.model('Delivery', deliverySchema)
export default Delivery
