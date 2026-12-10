import { ROLE_HIERARCHY } from '../config/constants.js';
import { hasPermission } from '../config/permissions.js';
import { ApiError } from '../utils/ApiError.js';

export const authorize = (...allowedRoles) => {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Not authenticated'));
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to perform this action'));
    }
    next();
  };
};

authorize.atLeast = (minimumRole) => {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Not authenticated'));
    }
    const userLevel = ROLE_HIERARCHY[req.user.role] || 0;
    const requiredLevel = ROLE_HIERARCHY[minimumRole] || 999;

    if (userLevel < requiredLevel) {
      return next(new ApiError(403, 'Insufficient role privileges'));
    }
    next();
  };
};

authorize.can = (permission) => {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new ApiError(401, 'Not authenticated'));
    }
    if (!hasPermission(req.user.role, permission)) {
      return next(new ApiError(403, `Missing permission: ${permission}`));
    }
    next();
  };
};
