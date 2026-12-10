import { createContext } from 'react'

export const AuthContext = createContext(null)

export function isClerkConfigured() {
  const key = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || ''
  if (!key) return false
  if (!/^pk_(test|live)_[A-Za-z0-9_-]{12,}/.test(key)) return false
  if (/^pk_test_0+$/.test(key)) return false
  return true
}