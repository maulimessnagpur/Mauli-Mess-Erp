import { Router } from 'express';
import authRoutes from './auth.routes.js';
import userRoutes from './user.routes.js';
import { sendResponse } from '../utils/response.js';

const router = Router();

router.get('/health', (_req, res) => {
  return sendResponse(res, 200, { status: 'ok', timestamp: new Date().toISOString() }, 'API healthy');
});

router.use('/auth', authRoutes);
router.use('/users', userRoutes);

export default router;
