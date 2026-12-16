import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useClerk } from '@clerk/react'
import LoadingScreen from '../../components/LoadingScreen'

export default function SsoCallback() {
  const clerk = useClerk()
  const navigate = useNavigate()

  useEffect(() => {
    let active = true
    const completeOAuth = async () => {
      try {
        if (typeof clerk?.handleRedirectCallback === 'function') {
          await clerk.handleRedirectCallback({
            afterSignInUrl: '/account',
            afterSignUpUrl: '/account',
            redirectUrl: '/account',
          })
        }
      } catch {
        if (active) navigate('/login', { replace: true })
      }
    }
    completeOAuth()
    return () => {
      active = false
    }
  }, [clerk, navigate])

  return (
    <LoadingScreen
      title="Signing you in to Mauli Mess"
      subtitle="Completing secure authentication…"
    />
  )
}
