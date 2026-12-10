import { clerkClient } from '@clerk/express';
import { User } from '../models/User.js';
import { ROLES, ROLE_HIERARCHY } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendResponse } from '../utils/response.js';
import { logAction } from '../utils/logAction.js';

const assertStrictlyLowerRank = (actorRole, targetRole) => {
  if ((ROLE_HIERARCHY[targetRole] || 0) >= (ROLE_HIERARCHY[actorRole] || 0)) {
    throw new ApiError(403, 'Cannot create or modify a user at or above your privilege level');
  }
};

const assertNotLastActiveSuperAdmin = async (targetUser) => {
  if (targetUser.role === ROLES.SUPER_ADMIN && targetUser.isActive) {
    const activeSuperAdmins = await User.countDocuments({
      role: ROLES.SUPER_ADMIN,
      isActive: true,
    });
    if (activeSuperAdmins <= 1) {
      throw new ApiError(403, 'The last active Super Admin cannot be deactivated or demoted');
    }
  }
};

export const createUser = asyncHandler(async (req, res) => {
  const { name, mobile, email, password, role } = req.body;

  assertStrictlyLowerRank(req.user.role, role);

  const [firstName, ...rest] = name.trim().split(' ');
  const lastName = rest.join(' ') || undefined;

  const clerkUser = await clerkClient.users.createUser({
    firstName,
    lastName,
    emailAddress: email ? [email] : undefined,
    phoneNumber: mobile ? [`+91${mobile}`] : undefined,
    password,
    publicMetadata: { role },
  });

  const user = await User.create({
    clerkId: clerkUser.id,
    name,
    mobile,
    email: email || undefined,
    role,
    createdBy: req.user._id,
  });

  await logAction({
    req,
    action: 'STAFF_CREATED',
    entityType: 'User',
    entityId: user._id,
    details: { role: user.role, clerkId: clerkUser.id },
  });

  return sendResponse(res, 201, { user }, 'Staff account created');
});

export const listUsers = asyncHandler(async (req, res) => {
  const callerLevel = ROLE_HIERARCHY[req.user.role];
  const allowedRoles = Object.entries(ROLE_HIERARCHY)
    .filter(([role, level]) => level < callerLevel && role !== ROLES.CUSTOMER)
    .map(([role]) => role);

  const { role, isActive, search, page = 1, limit = 20 } = req.query;
  const filter = { role: { $in: allowedRoles } };

  if (role && allowedRoles.includes(role)) filter.role = role;
  if (isActive !== undefined) filter.isActive = isActive === 'true';
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { mobile: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }

  const skip = (Number(page) - 1) * Number(limit);
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(Number(limit)),
    User.countDocuments(filter),
  ]);

  return sendResponse(res, 200, {
    users,
    pagination: {
      total,
      page: Number(page),
      pages: Math.ceil(total / Number(limit)),
    },
  });
});

export const updateUser = asyncHandler(async (req, res) => {
  const target = await User.findById(req.params.id);
  if (!target) throw new ApiError(404, 'User not found');

  assertStrictlyLowerRank(req.user.role, target.role);

  if (req.body.role) {
    assertStrictlyLowerRank(req.user.role, req.body.role);
    if (target.role === ROLES.SUPER_ADMIN && req.body.role !== ROLES.SUPER_ADMIN) {
      await assertNotLastActiveSuperAdmin(target);
    }
    await clerkClient.users.updateUserMetadata(target.clerkId, {
      publicMetadata: { role: req.body.role },
    });
  }

  Object.assign(target, req.body);
  await target.save();

  await logAction({
    req,
    action: 'USER_UPDATED',
    entityType: 'User',
    entityId: target._id,
    details: req.body,
  });

  return sendResponse(res, 200, { user: target }, 'User updated');
});

export const toggleUserStatus = asyncHandler(async (req, res) => {
  const target = await User.findById(req.params.id);
  if (!target) throw new ApiError(404, 'User not found');

  assertStrictlyLowerRank(req.user.role, target.role);

  if (req.body.isActive === false) {
    await assertNotLastActiveSuperAdmin(target);
  }

  target.isActive = Boolean(req.body.isActive);
  await target.save();

  if (target.isActive) {
    await clerkClient.users.unbanUser(target.clerkId);
  } else {
    await clerkClient.users.banUser(target.clerkId);
  }

  await logAction({
    req,
    action: target.isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    entityType: 'User',
    entityId: target._id,
  });

  return sendResponse(res, 200, { user: target }, 'User status updated');
});
