import mongoose from 'mongoose';

const settingsSchema = new mongoose.Schema(
  {
    skipDayPolicy: {
      type: String,
      enum: ['extend', 'credit', 'none'],
      default: 'extend',
    },
    pauseApprovalRequired: {
      type: Boolean,
      default: true,
    },
    extraTiffinCutoffHour: {
      type: Number,
      default: 10, // 10:00 AM
    },
    extraTiffinPrice: {
      type: Number,
      default: 60,
    },
    screenshotRequired: {
      type: Boolean,
      default: true,
    },
    upiId: {
      type: String,
      default: '',
    },
    qrImagePath: {
      type: String,
      default: '',
    },
    expiryReminderDays: {
      type: Number,
      default: 3,
    },
    pendingPaymentAutoCancelDays: {
      type: Number,
      default: 3,
    },
    businessInfo: {
      name: { type: String, default: 'Mauli Mess' },
      phone: { type: String, default: '' },
      whatsapp: { type: String, default: '' },
      address: { type: String, default: '' },
      timings: { type: String, default: '7:30 AM - 9:30 PM' },
    },
  },
  { timestamps: true }
);

export const Settings = mongoose.model('Settings', settingsSchema);
