import mongoose from 'mongoose'

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const menuDaySchema = new mongoose.Schema(
  {
    day: { type: String, enum: DAYS_OF_WEEK, required: true, unique: true },
    sortOrder: { type: Number, required: true },
    lunch: {
      main: { type: String, required: true, trim: true },
      sides: { type: String, default: '', trim: true },
    },
    dinner: {
      main: { type: String, required: true, trim: true },
      sides: { type: String, default: '', trim: true },
    },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
)

menuDaySchema.index({ sortOrder: 1 })

const MenuDay = mongoose.model('MenuDay', menuDaySchema)
export default MenuDay
