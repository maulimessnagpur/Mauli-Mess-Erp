import { Router } from 'express';
import * as userController from '../controllers/user.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../config/constants.js';
import {
  createStaffSchema,
  updateStaffSchema,
  toggleStatusSchema,
} from '../validators/user.validator.js';

const router = Router();

router.use(authenticate, authorize.atLeast(ROLES.ADMIN));

router.post('/', validate(createStaffSchema), userController.createUser);
router.get('/', userController.listUsers);
router.patch('/:id', validate(updateStaffSchema), userController.updateUser);
router.patch('/:id/status', validate(toggleStatusSchema), userController.toggleUserStatus);

export default router;
