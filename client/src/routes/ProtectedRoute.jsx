import { Navigate } from 'react-router-dom'
import useAuth from '../hooks/useAuth'
import LoadingScreen from '../components/LoadingScreen'

export default function ProtectedRoute({ children, fallback = '/login' }) {
  const { isLoggedIn, loading } = useAuth()

  if (loading) {
    return (
      <LoadingScreen
        title="Verifying Your Account"
        subtitle="Connecting securely to Mauli Mess Nagpur…"
      />
    )
  }

  if (!isLoggedIn) {
    return <Navigate to={fallback} replace />
  }

  return children
}
