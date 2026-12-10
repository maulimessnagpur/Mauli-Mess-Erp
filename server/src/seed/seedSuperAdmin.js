import mongoose from 'mongoose';
import { clerkClient } from '@clerk/express';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { ROLES } from '../config/constants.js';

const promoteToSuperAdmin = async () => {
  const clerkId = process.argv[2];
  if (!clerkId) {
    console.error('Usage: node src/seed/seedSuperAdmin.js <clerk_user_id>');
    process.exit(1);
  }

  await mongoose.connect(env.mongoUri);

  const clerkUser = await clerkClient.users.getUser(clerkId);
  await clerkClient.users.updateUserMetadata(clerkId, {
    publicMetadata: { role: ROLES.SUPER_ADMIN },
  });

  const primaryEmail = clerkUser.emailAddresses?.[0]?.emailAddress;
  const primaryPhone = clerkUser.phoneNumbers?.[0]?.phoneNumber;
  const fullName =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ') || 'Super Admin';

  const user = await User.findOneAndUpdate(
    { clerkId },
    {
      clerkId,
      name: fullName,
      email: primaryEmail,
      mobile: primaryPhone,
      role: ROLES.SUPER_ADMIN,
      isActive: true,
    },
    { upsert: true, new: true }
  );

  console.log('Super Admin promoted successfully:', {
    id: user._id,
    clerkId: user.clerkId,
    name: user.name,
    role: user.role,
  });

  await mongoose.disconnect();
};

promoteToSuperAdmin().catch((err) => {
  console.error(err);
  process.exit(1);
});
