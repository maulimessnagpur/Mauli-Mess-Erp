import { z } from 'zod';
import { ROLES } from '../config/constants.js';

const mobileRegex = /^[6-9]\d{9}$/;

export const createStaffSchema = z.object({
  body: z.object({
    name: z.string().min(2, 'Name must be at least 2 characters').max(80),
    mobile: z.string().regex(mobileRegex, 'Enter a valid 10-digit Indian mobile number'),
    email: z.string().email('Invalid email').optional().or(z.literal('')),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    role: z.enum([ROLES.ADMIN, ROLES.MANAGER, ROLES.DELIVERY]),
  }),
});

export const updateStaffSchema = z.object({
  body: z.object({
    name: z.string().min(2).max(80).optional(),
    mobile: z.string().regex(mobileRegex).optional(),
    email: z.string().email().optional().or(z.literal('')),
    role: z.enum([ROLES.ADMIN, ROLES.MANAGER, ROLES.DELIVERY]).optional(),
  }),
});

export const toggleStatusSchema = z.object({
  body: z.object({
    isActive: z.boolean(),
  }),
});
