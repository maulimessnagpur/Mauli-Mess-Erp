import mongoose from 'mongoose'

const inquirySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, trim: true },
    area: { type: String, default: '', trim: true },
    message: { type: String, required: true, trim: true },
    status: {
      type: String,
      enum: ['new', 'contacted', 'resolved'],
      default: 'new',
    },
    adminNote: { type: String, default: '', trim: true },
  },
  { timestamps: true }
)

inquirySchema.index({ status: 1, createdAt: -1 })

const Inquiry = mongoose.model('Inquiry', inquirySchema)
export default Inquiry
