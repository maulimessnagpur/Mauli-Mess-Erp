import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth as useClerkAuth, useUser as useClerkUser } from '@clerk/react'
import { AuthContext } from './authContext'
import { setAuthTokenGetter } from '../api/axios'
import { getMe } from '../api/auth.api'
import { PERMISSIONS } from '../config/roles'

const ROLE_OVERRIDE_KEY = 'mauli_mess_role_override'
const VALID_ROLES = ['super_admin', 'admin', 'manager', 'delivery', 'customer']

// Roles each real Clerk role is permitted to switch into
const ALLOWED_PREVIEW_ROLES = {
  super_admin: ['super_admin', 'admin', 'manager', 'delivery', 'customer'],
  admin: ['admin', 'manager', 'delivery', 'customer'],
  manager: ['manager', 'customer'],
  delivery: ['delivery', 'customer'],
  customer: ['customer'],
}

export default function AuthProvider({ children }) {
  const { isLoaded: authLoaded, isSignedIn, getToken, signOut } = useClerkAuth()
  const { isLoaded: userLoaded, user: clerkUser } = useClerkUser()
  const [dbUser, setDbUser] = useState(null)
  const [syncedClerkId, setSyncedClerkId] = useState(null)
  const authStateRef = useRef({ isSignedIn: false, getToken: null })

  useEffect(() => {
    authStateRef.current = { isSignedIn: Boolean(isSignedIn), getToken }
    setAuthTokenGetter(async () => {
      const { isSignedIn: signedIn, getToken: fetchToken } = authStateRef.current
      if (!signedIn || typeof fetchToken !== 'function') return null
      return fetchToken()
    })
  }, [isSignedIn, getToken])

  const [roleOverride, setRoleOverride] = useState(() => {
    try {
      return sessionStorage.getItem(ROLE_OVERRIDE_KEY) || ''
    } catch {
      return ''
    }
  })

  // Automatically sync & persist authenticated Clerk user in MongoDB on login
  useEffect(() => {
    if (!authLoaded || !userLoaded || !isSignedIn || !clerkUser) return
    if (syncedClerkId === clerkUser.id) return

    let cancelled = false
    const syncUserToDatabase = async () => {
      try {
        const token = await getToken()
        if (cancelled) return
        if (!token) {
          setSyncedClerkId(clerkUser.id)
          return
        }
        const profile = await getMe()
        if (!cancelled && profile) {
          setDbUser(profile)
        }
      } catch (err) {
        console.warn('[AuthProvider] Could not sync user to database:', err?.response?.data?.message || err.message)
      } finally {
        if (!cancelled) setSyncedClerkId(clerkUser.id)
      }
    }

    syncUserToDatabase()
    return () => {
      cancelled = true
    }
  }, [authLoaded, userLoaded, isSignedIn, clerkUser, getToken, syncedClerkId])

  const effectiveDbUser = isSignedIn ? dbUser : null
  const tokenReady = !isSignedIn || syncedClerkId === clerkUser?.id

  const refreshDbUser = useCallback(async () => {
    if (!isSignedIn) return null
    try {
      const profile = await getMe()
      if (profile) setDbUser(profile)
      return profile
    } catch {
      return null
    }
  }, [isSignedIn])

  // Only trust server-controlled publicMetadata.role or DB role (never client-editable unsafeMetadata)
  const baseRole = useMemo(() => {
    if (!isSignedIn || !clerkUser) return 'customer'
    const metadataRole = clerkUser.publicMetadata?.role || effectiveDbUser?.role
    return VALID_ROLES.includes(metadataRole) ? metadataRole : 'customer'
  }, [clerkUser, isSignedIn, effectiveDbUser])

  const allowedRoles = useMemo(
    () => ALLOWED_PREVIEW_ROLES[baseRole] || ['customer'],
    [baseRole]
  )

  const switchRole = useCallback(
    (nextRole) => {
      if (!nextRole || !allowedRoles.includes(nextRole) || nextRole === baseRole) {
        setRoleOverride('')
        try {
          sessionStorage.removeItem(ROLE_OVERRIDE_KEY)
        } catch {
          // ignore storage errors
        }
        return false
      }
      setRoleOverride(nextRole)
      try {
        sessionStorage.setItem(ROLE_OVERRIDE_KEY, nextRole)
      } catch {
        // ignore storage errors
      }
      return true
    },
    [allowedRoles, baseRole]
  )

  const user = useMemo(() => {
    if (!isSignedIn || !clerkUser) return null
    const role = roleOverride && allowedRoles.includes(roleOverride) ? roleOverride : baseRole

    return {
      id: clerkUser.id,
      dbId: effectiveDbUser?.id || null,
      clerkId: clerkUser.id,
      name: effectiveDbUser?.name || clerkUser.fullName || clerkUser.firstName || clerkUser.username || 'Mauli Member',
      mobile: effectiveDbUser?.mobile || clerkUser.primaryPhoneNumber?.phoneNumber?.replace(/^\+91/, '') || '',
      email: effectiveDbUser?.email || clerkUser.primaryEmailAddress?.emailAddress || '',
      avatar: clerkUser.imageUrl || effectiveDbUser?.avatar || null,
      role,
      baseRole,
    }
  }, [clerkUser, effectiveDbUser, isSignedIn, roleOverride, allowedRoles, baseRole])

  const logout = useCallback(async () => {
    setRoleOverride('')
    setSyncedClerkId(null)
    setDbUser(null)
    try {
      sessionStorage.removeItem(ROLE_OVERRIDE_KEY)
    } catch {
      // ignore storage errors
    }
    await signOut()
  }, [signOut])

  const can = useCallback(
    (permission) => {
      const permitted = PERMISSIONS[permission]
      return Boolean(user && permitted && permitted.includes(user.role))
    },
    [user]
  )

  const loading = !authLoaded || !userLoaded || (Boolean(isSignedIn) && !tokenReady)

  const value = useMemo(
    () => ({
      user,
      dbUser: effectiveDbUser,
      refreshDbUser,
      loading,
      isLoggedIn: Boolean(user),
      logout,
      can,
      switchRole,
      allowedRoles,
      baseRole,
    }),
    [user, effectiveDbUser, refreshDbUser, loading, logout, can, switchRole, allowedRoles, baseRole]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
