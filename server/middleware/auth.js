import jwt from 'jsonwebtoken'
import jwksRsa from 'jwks-rsa'
import User from '../models/User.js'

let jwksClient = null

function getJwksClient() {
  const issuer = process.env.CLERK_JWT_ISSUER
  if (!issuer || issuer.includes('your-app.clerk.accounts.dev')) return null
  if (!jwksClient) {
    jwksClient = jwksRsa({
      jwksUri: `${issuer.replace(/\/$/, '')}/.well-known/jwks.json`,
      cache: true,
      rateLimit: true,
    })
  }
  return jwksClient
}

async function verifyClerkToken(token) {
  const client = getJwksClient()
  if (!client) return null
  const decodedHeader = jwt.decode(token, { complete: true })
  if (!decodedHeader?.header?.kid) return null

  const key = await client.getSigningKey(decodedHeader.header.kid)
  const publicKey = key.getPublicKey()
  return jwt.verify(token, publicKey, {
    issuer: process.env.CLERK_JWT_ISSUER,
    algorithms: ['RS256'],
  })
}

export const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next)

export const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null

  if (!token) {
    return res.status(401).json({ success: false, message: 'Authentication token required' })
  }

  let user = null

  // 1) Try Clerk RS256 JWKS verification if configured
  try {
    const clerkPayload = await verifyClerkToken(token)
    if (clerkPayload?.sub) {
      user = await User.findOne({ clerkId: clerkPayload.sub })
      if (!user) {
        user = await User.create({
          clerkId: clerkPayload.sub,
          name: clerkPayload.name || 'Mauli Member',
          email: clerkPayload.email || '',
          mobile: clerkPayload.phone_number || `clerk-${clerkPayload.sub.slice(-8)}`,
          role: clerkPayload.role || clerkPayload.public_metadata?.role || 'customer',
        })
      }
    }
  } catch {
    // Fall through to local JWT verification if Clerk verification does not apply
  }

  // 2) Local JWT fallback
  if (!user) {
    try {
      const payload = jwt.verify(
        token,
        process.env.JWT_SECRET || 'dev_super_secret_key_xyz123'
      )
      user = await User.findById(payload.id)
    } catch {
      return res.status(401).json({ success: false, message: 'Invalid or expired token' })
    }
  }

  if (!user || user.status !== 'active') {
    return res.status(401).json({ success: false, message: 'Account inactive or not found' })
  }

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
