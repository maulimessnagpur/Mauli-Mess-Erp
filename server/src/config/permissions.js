import { ROLES } from './constants.js';

const { SUPER_ADMIN, ADMIN, MANAGER, DELIVERY, CUSTOMER } = ROLES;

export const PERMISSIONS = Object.freeze({
  // Users & Staff
  'user.manage_admin': [SUPER_ADMIN],
  'user.manage_staff': [SUPER_ADMIN, ADMIN],
  'audit.view': [SUPER_ADMIN],

  // Settings
  'settings.payment_qr': [SUPER_ADMIN],
  'settings.general': [SUPER_ADMIN, ADMIN],

  // Customers
  'customer.view': [SUPER_ADMIN, ADMIN, MANAGER],
  'customer.manage': [SUPER_ADMIN, ADMIN, MANAGER],
  'customer.delete': [SUPER_ADMIN],

  // Plans & Memberships
  'plan.manage': [SUPER_ADMIN, ADMIN],
  'membership.view': [SUPER_ADMIN, ADMIN, MANAGER],
  'membership.manage': [SUPER_ADMIN, ADMIN, MANAGER],
  'membership.subscribe': [CUSTOMER],

  // Meals & Requests
  'meal.view': [SUPER_ADMIN, ADMIN, MANAGER],
  'meal.decide_request': [SUPER_ADMIN, ADMIN, MANAGER],
  'meal.create_request': [CUSTOMER],

  // Delivery
  'delivery.assign': [SUPER_ADMIN, ADMIN, MANAGER],
  'delivery.update_own': [DELIVERY],
  'delivery.view_all': [SUPER_ADMIN, ADMIN, MANAGER],

  // Payments & Financials
  'payment.verify': [SUPER_ADMIN, ADMIN],
  'payment.view_financials': [SUPER_ADMIN, ADMIN],
  'payment.add_offline': [SUPER_ADMIN, ADMIN, MANAGER],
  'payment.submit_proof': [CUSTOMER],

  // Reports
  'report.financial': [SUPER_ADMIN, ADMIN],
  'report.operational': [SUPER_ADMIN, ADMIN, MANAGER],
});

export const hasPermission = (role, permission) => {
  const allowedRoles = PERMISSIONS[permission];
  return Array.isArray(allowedRoles) && allowedRoles.includes(role);
};
