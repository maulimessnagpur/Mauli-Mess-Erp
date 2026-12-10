import { useCallback, useEffect, useMemo, useState } from 'react'
import { useAuth as useClerkAuth, useUser as useClerkUser } from '@clerk/clerk-react'
import { AuthContext, isClerkConfigured } from './authContext'
import * as authApi from '../api/auth.api'
import { setAuthTokenGetter } from '../api/axios'
import { PERMISSIONS } from '../config/roles'

function ClerkAuthProviderInner({ children }) {
  const { isLoaded: authLoaded, isSignedIn, getToken, signOut } = useClerkAuth()
  const { isLoaded: userLoaded, user: clerkUser } = useClerkUser()

  useEffect(() => {
    setAuthTokenGetter(async () => {
      if (!isSignedIn) return null
      return getToken()
    })
    return () => setAuthTokenGetter(null)
  }, [getToken, isSignedIn])

  const mappedUser = useMemo(() => {
    if (!isSignedIn || !clerkUser) return null
    const metadataRole = clerkUser.publicMetadata?.role || clerkUser.unsafeMetadata?.role
    const role = metadataRole && Object.values(PERMISSIONS).some((roles) => roles.includes(metadataRole))
      ? metadataRole
      : metadataRole || 'customer'
    return {
      id: clerkUser.id,
      clerkId: clerkUser.id,
      name: clerkUser.fullName || clerkUser.firstName || clerkUser.username || 'Mauli Member',
      mobile: clerkUser.primaryPhoneNumber?.phoneNumber?.replace(/^\+91/, '') || '9000000005',
      email: clerkUser.primaryEmailAddress?.emailAddress || '',
      avatar: clerkUser.imageUrl || null,
      role,
    }
  }, [clerkUser, isSignedIn])

  const login = useCallback(async () => {
    throw new Error('Use the Clerk sign-in widget on /login when Clerk is enabled.')
  }, [])

  const register = useCallback(async () => {
    throw new Error('Use the Clerk sign-up widget on /register when Clerk is enabled.')
  }, [])

  const logout = useCallback(async () => {
    localStorage.removeItem('accessToken')
    await signOut()
  }, [signOut])

  const can = useCallback(
    (permission) => {
      const allowedRoles = PERMISSIONS[permission]
      return Boolean(mappedUser && allowedRoles && allowedRoles.includes(mappedUser.role))
    },
    [mappedUser]
  )

  const value = useMemo(
    () => ({
      user: mappedUser,
      loading: !authLoaded || !userLoaded,
      isLoggedIn: Boolean(mappedUser),
      isClerkEnabled: true,
      login,
      register,
      logout,
      can,
    }),
    [mappedUser, authLoaded, userLoaded, login, register, logout, can]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

function LocalAuthProviderInner({ children }) {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(() => Boolean(localStorage.getItem('accessToken')))

  useEffect(() => {
    setAuthTokenGetter(null)
    if (!localStorage.getItem('accessToken')) return

    authApi
      .getMe()
      .then(setUser)
      .catch(() => localStorage.removeItem('accessToken'))
      .finally(() => setLoading(false))
  }, [])

  const login = useCallback(async (mobile, password) => {
    const { accessToken, user: loggedInUser } = await authApi.login(mobile, password)
    localStorage.setItem('accessToken', accessToken)
    setUser(loggedInUser)
    return loggedInUser
  }, [])

  const register = useCallback(async (payload) => {
    const { accessToken, user: createdUser } = await authApi.registerUser(payload)
    localStorage.setItem('accessToken', accessToken)
    setUser(createdUser)
    return createdUser
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem('accessToken')
    setUser(null)
  }, [])

  const can = useCallback(
    (permission) => {
      const allowedRoles = PERMISSIONS[permission]
      return Boolean(user && allowedRoles && allowedRoles.includes(user.role))
    },
    [user]
  )

  const value = useMemo(
    () => ({
      user,
      loading,
      isLoggedIn: Boolean(user),
      isClerkEnabled: false,
      login,
      register,
      logout,
      can,
    }),
    [user, loading, login, register, logout, can]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default function AuthProvider({ children }) {
  if (isClerkConfigured()) {
    return <ClerkAuthProviderInner>{children}</ClerkAuthProviderInner>
  }
  return <LocalAuthProviderInner>{children}</LocalAuthProviderInner>
}
