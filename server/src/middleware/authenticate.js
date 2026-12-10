import { getAuth, clerkClient } from '@clerk/express';
import { User } from '../models/User.js';
import { ROLES } from '../config/constants.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) {
    throw new ApiError(401, 'Not authenticated');
  }

  let user = await User.findOne({ clerkId });

  if (!user) {
    const clerkUser = await clerkClient.users.getUser(clerkId);
    const primaryEmail = clerkUser.emailAddresses?.[0]?.emailAddress;
    const primaryPhone = clerkUser.phoneNumbers?.[0]?.phoneNumber;
    const fullName =
      [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ') || 'User';
    const role = clerkUser.publicMetadata?.role || ROLES.CUSTOMER;

    user = await User.create({
      clerkId,
      name: fullName,
      email: primaryEmail,
      mobile: primaryPhone,
      role,
    });
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Account is deactivated. Contact administrator.');
  }

  req.user = user;
  next();
});
