import mongoose from 'mongoose'

const settingSchema = new mongoose.Schema({
  key: {
    type: String,
    required: true,
    unique: true
  },
  value: {
    type: mongoose.Schema.Types.Mixed,
    required: true
  },
  description: {
    type: String,
    required: false
  },
  category: {
    type: String,
    enum: ['payment', 'meal', 'delivery', 'notification', 'general'],
    default: 'general'
  },
  isSystem: {
    type: Boolean,
    default: false
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
})

// Computed settings - will be synced from Clerk settings API
settingSchema.index({ category: 1 })

// Default settings
export const defaultSettings = {
  // Payment settings
  'skip_day_policy': 'extend_end_date', // extend_end_date | create_credit | no_change
  'skipDayPolicy': 'extend_end_date',
  'minSkipDaysForExtension': 3,
  'min_skip_days_for_extension': 3,
  'skipExtensionDays': 0,
  'skip_extension_days': 0,
  'pause_approval_required': true,
  'screenshot_required': false,
  'extra_tiffin_cutoff_minutes': 120,
  'suspension_threshold_days': 7,

  // Payment verification
  'payment_proof_required': true,
  'duplicate_utr_check': true,

  // Meal settings
  'cancellation_days_before': 3,

  // Delivery settings
  'default_delivery_time': '10:00 AM',

  // Notification settings
  'sms_notifications': false,
  'whatsapp_notifications': false,

  // UPI settings
  'default_vupi_qr_id': '',
  'default_vupi_id': '',
  'upin_pattern': '^\\d+$',

  // Area settings (Nagpur 22 zones)
  'areas': JSON.stringify([
    'Dharampeth', 'Sitabuldi', 'Civil Lines', 'Ramdaspeth',
    'Dhantoli', 'Sadar', 'Shankar Nagar', 'Bajaj Nagar',
    'Laxmi Nagar', 'Pratap Nagar', 'Trimurti Nagar', 'Manish Nagar',
    'Wardhaman Nagar', 'Jaripatka', 'Hingna Road', 'Ambazari',
    'Seminary Hills', 'Koradi Road', 'Nandanvan', 'Besa',
    'Beltarodi', 'Hudkeshwar'
  ]),

  // Meal schedule (Lunch & Dinner only)
  'lunchWindow': '12:30 PM – 2:30 PM',
  'dinnerWindow': '8:00 PM – 10:00 PM',
  'lunch_time': '12:30-14:30',
  'dinner_time': '20:00-22:00',
  'extra_tiffin_price': 75
}

const Setting = mongoose.model('Setting', settingSchema)

// Helper to get/set settings
export const getSetting = async (key, defaultValue = null) => {
  try {
    const setting = await Setting.findOne({ key })
    return setting ? setting.value : defaultValue
  } catch (error) {
    return defaultValue
  }
}

export const setSetting = async (key, value, description = '') => {
  try {
    await Setting.findOneAndUpdate(
      { key },
      {
        $set: {
          value,
          description,
          updatedAt: new Date()
        }
      },
      { upsert: true, new: true }
    )
  } catch (error) {
    throw error
  }
}

export const bulkSetSettings = async (settings) => {
  try {
    const bulkOps = settings.map(setting => ({
      updateOne: {
        filter: { key: setting.key },
        update: {
          $set: {
            value: setting.value,
            description: setting.description,
            updatedAt: new Date()
          }
        },
        upsert: true
      }
    }))

    await Setting.bulkWrite(bulkOps)
  } catch (error) {
    throw error
  }
}

export default Setting
