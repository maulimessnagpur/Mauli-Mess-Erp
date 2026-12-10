import { Navigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth'

export default function RoleRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth()

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center"><div className="h-8 w-8 animate-spin rounded-full border-2 border-brand-600 border-t-transparent" /></div>
  }

  if (!user || !allowedRoles.includes(user.role)) {
    // Redirect to home based on role
    const ROLE_HOME = {
      super_admin: '/admin',
      admin: '/admin',
      manager: '/admin',
      delivery: '/delivery',
      customer: '/account',
    }
    return <Navigate to={ROLE_HOME[user?.role] || '/'} replace />
  }

  return children
}
