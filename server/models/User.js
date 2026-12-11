import mongoose from 'mongoose'

const userSchema = new mongoose.Schema({
  clerkId: {
    type: String,
    required: true,
    unique: true,
    index: true,
  },
  name: {
    type: String,
    required: true,
    trim: true,
  },
  email: {
    type: String,
    required: false,
    trim: true,
    lowercase: true,
    sparse: true,
  },
  mobile: {
    type: String,
    required: false,
    trim: true,
    unique: true,
    sparse: true,
  },
  role: {
    type: String,
    enum: ['super_admin', 'admin', 'manager', 'delivery', 'customer'],
    required: true,
    default: 'customer',
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'suspended'],
    default: 'active',
  },
  avatar: {
    type: String,
    default: null,
  },
  lastLogin: {
    type: Date,
    default: Date.now,
  },
  locations: [{
    area: { type: String, default: '' },
    address: { type: String, default: '' },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    isDefault: { type: Boolean, default: false },
  }],
  emergencyContact: {
    name: { type: String, default: null },
    mobile: { type: String, default: null },
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
})

userSchema.index({ role: 1, status: 1 })
userSchema.index({ mobile: 1 })
userSchema.index({ clerkId: 1 })

userSchema.pre('save', function (next) {
  this.updatedAt = Date.now()
  next()
})

const User = mongoose.model('User', userSchema)

export default User
