import express from 'express'
import { uploadProof } from '../middleware/upload.js'
import { authenticate, authorize } from '../middleware/auth.js'
import {
  getMyPayments,
  submitUpiPayment,
  uploadPaymentScreenshot,
  listPayments,
  verifyPayment,
  recordOfflinePayment,
  notifyPaymentSubmitted,
  notifyPaymentConfirmed,
  syncPaymentRecord,
} from '../controllers/paymentController.js'

const router = express.Router()

router.get('/mine', authenticate, getMyPayments)
router.post('/upload-proof', authenticate, uploadProof.single('screenshot'), uploadPaymentScreenshot)
router.post('/', authenticate, uploadProof.single('screenshot'), submitUpiPayment)
router.get('/', authenticate, authorize('super_admin', 'admin', 'manager'), listPayments)
router.patch('/:id/verify', authenticate, authorize('super_admin', 'admin'), verifyPayment)
router.post('/offline', authenticate, authorize('super_admin', 'admin', 'manager'), recordOfflinePayment)
router.post('/notify-submitted', authenticate, notifyPaymentSubmitted)
router.post('/notify-confirmed', authenticate, authorize('super_admin', 'admin'), notifyPaymentConfirmed)
router.post('/sync', authenticate, syncPaymentRecord)

export default router
