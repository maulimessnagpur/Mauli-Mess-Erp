import express from 'express'
import { authenticate, authorize } from '../middleware/auth.js'
import {
  getMyMembership,
  listMemberships,
  purchaseSubscription,
  activateSubscriptionByAdmin,
} from '../controllers/subscriptionController.js'

const router = express.Router()

router.get('/mine', authenticate, getMyMembership)
router.post('/purchase', authenticate, purchaseSubscription)
router.get('/', authenticate, authorize('super_admin', 'admin', 'manager'), listMemberships)
router.post('/', authenticate, authorize('super_admin', 'admin', 'manager'), activateSubscriptionByAdmin)

export default router
