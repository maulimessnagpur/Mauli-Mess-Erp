import { getAuth, clerkClient } from '@clerk/express'
import User from '../models/User.js'
import Customer from '../models/Customer.js'

const VALID_ROLES = ['super_admin', 'admin', 'manager', 'delivery', 'customer']

export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next)

export const authenticate = asyncHandler(async (req, res, next) => {
  const authState = getAuth(req)
  const { userId: clerkId, sessionClaims } = authState

  if (!clerkId) {
    const hasBearer = Boolean(req.headers.authorization?.startsWith('Bearer '))
    const missingKeys =
      !process.env.CLERK_SECRET_KEY ||
      process.env.CLERK_SECRET_KEY.includes('your_secret_key') ||
      !process.env.CLERK_PUBLISHABLE_KEY ||
      process.env.CLERK_PUBLISHABLE_KEY.includes('your_publishable_key')

    const detail = missingKeys
      ? 'Server Clerk keys (CLERK_PUBLISHABLE_KEY / CLERK_SECRET_KEY) are missing or still placeholders in server/.env.'
      : hasBearer
        ? `Clerk session token was rejected (${authState.reason || 'verify CLERK_PUBLISHABLE_KEY and CLERK_SECRET_KEY in server/.env match client VITE_CLERK_PUBLISHABLE_KEY'}).`
        : 'No Clerk Bearer token was attached to the request. Please sign out and sign in again.'

    console.warn('[Auth] 401 Unauthorized:', detail)
    return res.status(401).json({
      success: false,
      code: 'CLERK_AUTH_FAILED',
      message: `Authentication required. ${detail}`,
    })
  }

  let user = await User.findOne({ clerkId })

  if (!user) {
    const clerkUser = await clerkClient.users.getUser(clerkId)
    const primaryEmail =
      clerkUser.emailAddresses?.find((e) => e.id === clerkUser.primaryEmailAddressId)?.emailAddress ||
      clerkUser.emailAddresses?.[0]?.emailAddress ||
      ''
    const cleanEmail = primaryEmail.trim().toLowerCase() || undefined

    const rawPhone =
      clerkUser.phoneNumbers?.find((p) => p.id === clerkUser.primaryPhoneNumberId)?.phoneNumber ||
      clerkUser.phoneNumbers?.[0]?.phoneNumber ||
      ''
    const cleanMobile = rawPhone ? rawPhone.replace(/^\+91/, '').trim() || undefined : undefined

    const fullName =
      [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ').trim() ||
      clerkUser.username ||
      (cleanEmail ? cleanEmail.split('@')[0] : 'Mauli Member')

    const metaRole =
      clerkUser.publicMetadata?.role ||
      sessionClaims?.metadata?.role
    const role = VALID_ROLES.includes(metaRole) ? metaRole : 'customer'

    // If an existing user was pre-seeded by mobile/email without clerkId, link them; otherwise create fresh
    const existingByContact =
      (cleanMobile && (await User.findOne({ mobile: cleanMobile }))) ||
      (cleanEmail && (await User.findOne({ email: cleanEmail }))) ||
      null

    if (existingByContact) {
      existingByContact.clerkId = clerkId
      existingByContact.name = fullName || existingByContact.name
      if (cleanEmail) existingByContact.email = cleanEmail
      if (cleanMobile) existingByContact.mobile = cleanMobile
      if (clerkUser.imageUrl) existingByContact.avatar = clerkUser.imageUrl
      existingByContact.lastLogin = new Date()
      user = await existingByContact.save()
    } else {
      user = await User.create({
        clerkId,
        name: fullName,
        ...(cleanEmail ? { email: cleanEmail } : {}),
        ...(cleanMobile ? { mobile: cleanMobile } : {}),
        avatar: clerkUser.imageUrl || null,
        role,
        lastLogin: new Date(),
      })
    }

    if (user.role === 'customer') {
      await Customer.findOneAndUpdate(
        { userId: user._id },
        {
          $setOnInsert: {
            userId: user._id,
            area: 'Dharampeth',
            address: 'Dharampeth, Nagpur',
          },
        },
        { upsert: true, new: true }
      )
    }
  } else {
    user.lastLogin = new Date()
    await user.save()
  }

  if (user.status !== 'active') {
    return res.status(403).json({
      success: false,
      message: 'Account is inactive or suspended. Contact administrator.',
    })
  }

  req.auth = { clerkId, sessionClaims }
  req.user = user
  next()
})

export const authorize = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return res.status(403).json({
      success: false,
      message: 'You do not have permission to access this resource',
    })
  }
  next()
}
