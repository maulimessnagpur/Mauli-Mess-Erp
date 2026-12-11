import { useSearchParams } from 'react-router-dom'
import { SignUp } from '@clerk/react'
import Spinner from '../../components/ui/Spinner'
import useAuth from '../../hooks/useAuth'

export default function Register() {
  const [searchParams] = useSearchParams()
  const planId = searchParams.get('plan')
  const area = searchParams.get('area')
  const { loading } = useAuth()

  const redirectTarget = planId
    ? `/account/membership?plan=${encodeURIComponent(planId)}${area ? `&area=${encodeURIComponent(area)}` : ''}`
    : '/account'

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner />
      </div>
    )
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-md flex-col items-center justify-center px-4 py-10">
      <SignUp
        routing="path"
        path="/register"
        signInUrl="/login"
        forceRedirectUrl={redirectTarget}
      />
    </div>
  )
}
