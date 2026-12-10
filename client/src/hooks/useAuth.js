import { useContext } from 'react'
import { AuthContext } from '../context/authContext'

export default function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used inside <AuthProvider>')
  }
  return ctx
}

export const useAuthValue = () => {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuthValue must be used inside <AuthProvider>')
  }
  return ctx
}

