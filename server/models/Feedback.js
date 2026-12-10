import mongoose from 'mongoose'

const feedbackSchema = new mongoose.Schema(
  {
    customerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
    },
    category: {
      type: String,
      enum: ['food_quality', 'quantity', 'hygiene', 'delivery'],
      default: 'food_quality',
    },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true },
  },
  { timestamps: true }
)

const Feedback = mongoose.model('Feedback', feedbackSchema)
export default Feedback
