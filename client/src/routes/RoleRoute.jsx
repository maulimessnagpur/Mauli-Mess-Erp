import { Navigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import LoadingScreen from '../components/LoadingScreen'

export default function RoleRoute({ children, allowedRoles }) {
  const { user, loading } = useAuth()

  if (loading) {
    return (
      <LoadingScreen
        title="Loading Workspace"
        subtitle="Checking your staff & role permissions…"
      />
    )
  }

  if (!user || !allowedRoles.includes(user.role)) {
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
