import { useSearchParams } from 'react-router-dom'
import { SignIn } from '@clerk/react'
import Spinner from '../../components/ui/Spinner'
import useAuth from '../../hooks/useAuth'

export default function Login() {
  const [searchParams] = useSearchParams()
  const explicitRedirect = searchParams.get('redirect') || '/account'
  const { loading } = useAuth()

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner />
      </div>
    )
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-md flex-col items-center justify-center px-4 py-10">
      <SignIn
        routing="path"
        path="/login"
        signUpUrl="/register"
        forceRedirectUrl={explicitRedirect}
      />
    </div>
  )
}
