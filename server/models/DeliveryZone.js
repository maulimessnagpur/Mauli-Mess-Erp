import mongoose from 'mongoose'

const deliveryZoneSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true },
    hub: { type: String, default: 'Nagpur', trim: true },
    pincode: { type: String, required: true, trim: true },
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    etaLunch: { type: String, default: '12:45 PM', trim: true },
    etaDinner: { type: String, default: '8:15 PM', trim: true },
    available: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
)

deliveryZoneSchema.index({ available: 1, sortOrder: 1, name: 1 })

const DeliveryZone = mongoose.model('DeliveryZone', deliveryZoneSchema)
export default DeliveryZone
