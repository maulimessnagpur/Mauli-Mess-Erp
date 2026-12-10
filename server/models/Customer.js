import mongoose from 'mongoose'

const customerSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  isBusiness: {
    type: Boolean,
    default: false
  },
  businessName: {
    type: String,
    default: null
  },
  alternateContact: {
    name: { type: String, default: null },
    mobile: { type: String, default: null }
  },
  dietaryRestrictions: [{
    type: String
  }],
  foodAllergies: [{
    type: String
  }],
  icePreference: {
    type: Boolean,
    default: false
  },
  spicyPreference: {
    type: String,
    enum: ['no_spicy', 'light', 'medium', 'full'],
    default: 'medium'
  },
  area: {
    type: String,
    default: 'Dharampeth',
    trim: true
  },
  address: {
    type: String,
    default: ''
  },
  deliveryInstructions: {
    type: String,
    default: ''
  },
  lat: {
    type: Number,
    default: 21.1458
  },
  lng: {
    type: Number,
    default: 79.0882
  },
  lunchQty: {
    type: Number,
    default: 1,
    min: 0
  },
  dinnerQty: {
    type: Number,
    default: 1,
    min: 0
  },
  creditAmount: {
    type: Number,
    default: 0
  },
  notes: {
    type: String,
    default: null
  },
  isActive: {
    type: Boolean,
    default: true
  }
}, { timestamps: true })

customerSchema.index({ userId: 1 })
customerSchema.index({ isActive: 1 })

const Customer = mongoose.model('Customer', customerSchema)
export default Customer
