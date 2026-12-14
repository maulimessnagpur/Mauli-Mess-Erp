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
  const [tokenReady, setTokenReady] = useState(false)
  const syncedClerkIdRef = useRef(null)
  const authStateRef = useRef({ isSignedIn: false, getToken: null })
  authStateRef.current = { isSignedIn: Boolean(isSignedIn), getToken }

  // Register token getter synchronously so child effects never fire unauthenticated API calls
  setAuthTokenGetter(async () => {
    const { isSignedIn: signedIn, getToken: fetchToken } = authStateRef.current
    if (!signedIn || typeof fetchToken !== 'function') return null
    return fetchToken()
  })

  const [roleOverride, setRoleOverride] = useState(() => {
    try {
      return sessionStorage.getItem(ROLE_OVERRIDE_KEY) || ''
    } catch {
      return ''
    }
  })

  // Automatically sync & persist authenticated Clerk user in MongoDB on login
  useEffect(() => {
    if (!authLoaded || !userLoaded) return
    if (!isSignedIn || !clerkUser) {
      syncedClerkIdRef.current = null
      setDbUser(null)
      setTokenReady(true)
      return
    }
    if (syncedClerkIdRef.current === clerkUser.id) {
      setTokenReady(true)
      return
    }

    let cancelled = false
    const syncUserToDatabase = async () => {
      try {
        const token = await getToken()
        if (cancelled) return
        setTokenReady(true)
        if (!token) return
        const profile = await getMe()
        if (!cancelled && profile) {
          syncedClerkIdRef.current = clerkUser.id
          setDbUser(profile)
        }
      } catch (err) {
        if (!cancelled) setTokenReady(true)
        console.warn('[AuthProvider] Could not sync user to database:', err?.response?.data?.message || err.message)
      }
    }

    syncUserToDatabase()
    return () => {
      cancelled = true
    }
  }, [authLoaded, userLoaded, isSignedIn, clerkUser, getToken])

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
    const metadataRole = clerkUser.publicMetadata?.role || dbUser?.role
    return VALID_ROLES.includes(metadataRole) ? metadataRole : 'customer'
  }, [clerkUser, isSignedIn, dbUser])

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
      dbId: dbUser?.id || null,
      clerkId: clerkUser.id,
      name: dbUser?.name || clerkUser.fullName || clerkUser.firstName || clerkUser.username || 'Mauli Member',
      mobile: dbUser?.mobile || clerkUser.primaryPhoneNumber?.phoneNumber?.replace(/^\+91/, '') || '',
      email: dbUser?.email || clerkUser.primaryEmailAddress?.emailAddress || '',
      avatar: clerkUser.imageUrl || dbUser?.avatar || null,
      role,
      baseRole,
    }
  }, [clerkUser, dbUser, isSignedIn, roleOverride, allowedRoles, baseRole])

  const logout = useCallback(async () => {
    setRoleOverride('')
    syncedClerkIdRef.current = null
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
      dbUser,
      refreshDbUser,
      loading,
      isLoggedIn: Boolean(user),
      logout,
      can,
      switchRole,
      allowedRoles,
      baseRole,
    }),
    [user, dbUser, refreshDbUser, loading, logout, can, switchRole, allowedRoles, baseRole]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
