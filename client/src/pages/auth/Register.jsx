import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useSignUp } from '@clerk/react'
import { Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck, User } from 'lucide-react'
import BrandLogo from '../../components/BrandLogo'
import PureVegBadge from '../../components/PureVegBadge'
import Spinner from '../../components/ui/Spinner'
import useAuth from '../../hooks/useAuth'

function extractSignUpError(err, fallback = 'Unable to create account. Please check your details.') {
  if (!err) return fallback
  if (typeof err === 'string') return err
  const first =
    err?.errors?.[0]?.longMessage ||
    err?.errors?.[0]?.message ||
    err?.message ||
    fallback
  return String(first).replace(/clerk/gi, 'account')
}

export default function Register() {
  const [searchParams] = useSearchParams()
  const planId = searchParams.get('plan')
  const area = searchParams.get('area')
  const navigate = useNavigate()
  const { loading } = useAuth()
  const signUpHook = useSignUp()
  const { signUp, fetchStatus } = signUpHook

  const redirectTarget = planId
    ? `/account/membership?plan=${encodeURIComponent(planId)}${area ? `&area=${encodeURIComponent(area)}` : ''}`
    : '/account'

  const [step, setStep] = useState('details') // 'details' | 'verify'
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [infoMsg, setInfoMsg] = useState('')

  const isBusy = submitting || fetchStatus === 'fetching'

  const finishSignUp = async (attempt) => {
    const target = attempt || signUp
    if (!target) return
    if (typeof target.finalize === 'function') {
      await target.finalize({
        navigate: async ({ decorateUrl }) => {
          const url = decorateUrl ? decorateUrl(redirectTarget) : redirectTarget
          if (url.startsWith('http')) {
            window.location.href = url
          } else {
            navigate(url, { replace: true })
          }
        },
      })
      return
    }
    if (typeof signUpHook.setActive === 'function' && target.createdSessionId) {
      await signUpHook.setActive({ session: target.createdSessionId })
      navigate(redirectTarget, { replace: true })
    }
  }

  const handleCreateAccount = async (e) => {
    e.preventDefault()
    if (!signUp || isBusy) return
    const cleanName = fullName.trim()
    const cleanEmail = email.trim().toLowerCase()
    if (!cleanName || !cleanEmail || password.length < 8) {
      setErrorMsg('Please enter your name, email address, and a password of at least 8 characters.')
      return
    }
    const [firstName, ...rest] = cleanName.split(/\s+/)
    const lastName = rest.join(' ') || undefined

    setSubmitting(true)
    setErrorMsg('')
    setInfoMsg('')
    try {
      if (typeof signUp.password === 'function') {
        const res = await signUp.password({
          emailAddress: cleanEmail,
          password,
          firstName,
          ...(lastName ? { lastName } : {}),
        })
        if (res?.error) {
          setErrorMsg(extractSignUpError(res.error))
          return
        }
        if (signUp.status === 'complete') {
          await finishSignUp(signUp)
          return
        }
        if (signUp.verifications?.sendEmailCode) {
          const sendRes = await signUp.verifications.sendEmailCode()
          if (sendRes?.error) {
            setErrorMsg(extractSignUpError(sendRes.error))
            return
          }
        }
        setStep('verify')
        setInfoMsg(`We sent a 6-digit verification code to ${cleanEmail}.`)
      } else {
        const attempt = await signUp.create({
          emailAddress: cleanEmail,
          password,
          firstName,
          ...(lastName ? { lastName } : {}),
        })
        if (attempt.status === 'complete') {
          await finishSignUp(attempt)
          return
        }
        await attempt.prepareEmailAddressVerification({ strategy: 'email_code' })
        setStep('verify')
        setInfoMsg(`We sent a 6-digit verification code to ${cleanEmail}.`)
      }
    } catch (err) {
      setErrorMsg(extractSignUpError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleVerifyEmail = async (e) => {
    e.preventDefault()
    if (!signUp || isBusy) return
    if (!code.trim()) {
      setErrorMsg('Please enter the verification code sent to your email.')
      return
    }
    setSubmitting(true)
    setErrorMsg('')
    try {
      if (signUp.verifications?.verifyEmailCode) {
        const res = await signUp.verifications.verifyEmailCode({ code: code.trim() })
        if (res?.error) {
          setErrorMsg(extractSignUpError(res.error, 'Invalid or expired verification code.'))
          return
        }
        if (signUp.status === 'complete') {
          await finishSignUp(signUp)
          return
        }
        setErrorMsg('Please complete all required fields to finish registration.')
      } else {
        const attempt = await signUp.attemptEmailAddressVerification({ code: code.trim() })
        if (attempt.status === 'complete') {
          await finishSignUp(attempt)
        }
      }
    } catch (err) {
      setErrorMsg(extractSignUpError(err, 'Invalid or expired verification code.'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleGoogleSignUp = async () => {
    if (!signUp || isBusy) return
    setErrorMsg('')
    try {
      if (typeof signUp.sso === 'function') {
        const res = await signUp.sso({
          strategy: 'oauth_google',
          redirectUrl: redirectTarget,
          redirectCallbackUrl: '/sso-callback',
        })
        if (res?.error) setErrorMsg(extractSignUpError(res.error))
      } else if (typeof signUp.authenticateWithRedirect === 'function') {
        await signUp.authenticateWithRedirect({
          strategy: 'oauth_google',
          redirectUrl: '/sso-callback',
          redirectUrlComplete: redirectTarget,
        })
      }
    } catch (err) {
      setErrorMsg(extractSignUpError(err))
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner />
      </div>
    )
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-md flex-col items-center justify-center px-4 py-10">
      <div className="w-full rounded-2xl border border-stone-200/90 bg-white p-7 shadow-sm sm:p-8">
        <div className="flex flex-col items-center text-center">
          <BrandLogo wrapperClass="h-24 w-28 sm:h-28 sm:w-32 rounded-2xl" />
          <div className="mt-3">
            <PureVegBadge />
          </div>
          <h1 className="mt-4 text-xl font-bold tracking-tight text-stone-900">
            {step === 'verify' ? 'Verify your email' : 'Start your Mauli Mess tiffin'}
          </h1>
          <p className="mt-1 text-xs text-stone-500">
            {step === 'verify'
              ? 'Enter the verification code sent to your inbox to activate your account'
              : 'Fresh home-style pure-veg meals delivered across Nagpur'}
          </p>
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
          >
            {errorMsg}
          </div>
        )}

        {infoMsg && (
          <div className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
            {infoMsg}
          </div>
        )}

        {step === 'details' ? (
          <>
            <button
              type="button"
              onClick={handleGoogleSignUp}
              disabled={isBusy}
              className="mt-6 flex w-full items-center justify-center gap-2.5 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-semibold text-stone-800 shadow-2xs transition hover:bg-stone-50 disabled:opacity-60"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96Z"
                />
              </svg>
              Continue with Google
            </button>

            <div className="my-5 flex items-center gap-3 text-[11px] font-medium text-stone-400">
              <div className="h-px flex-1 bg-stone-200" />
              <span>or register with email</span>
              <div className="h-px flex-1 bg-stone-200" />
            </div>

            <form onSubmit={handleCreateAccount} className="space-y-4">
              <div>
                <label htmlFor="reg-name" className="block text-xs font-semibold text-stone-700">
                  Full Name
                </label>
                <div className="relative mt-1.5">
                  <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    id="reg-name"
                    type="text"
                    autoComplete="name"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Aarav Kulkarni"
                    className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-xs font-semibold text-stone-700">
                  Email Address
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-xs font-semibold text-stone-700">
                  Create Password
                </label>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-10 text-sm text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isBusy}
                className="w-full rounded-xl bg-spice-500 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-spice-600 disabled:opacity-60"
              >
                {isBusy ? 'Creating account…' : 'Create Mauli Mess Account'}
              </button>
            </form>
          </>
        ) : (
          <form onSubmit={handleVerifyEmail} className="mt-6 space-y-4">
            <div>
              <label htmlFor="reg-code" className="block text-xs font-semibold text-stone-700">
                6-Digit Verification Code
              </label>
              <div className="relative mt-1.5">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="reg-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="123456"
                  className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3 text-sm tracking-widest text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-700 disabled:opacity-60"
            >
              {isBusy ? 'Verifying…' : 'Verify & Open Portal'}
            </button>

            <button
              type="button"
              onClick={() => {
                setCode('')
                setErrorMsg('')
                setStep('details')
              }}
              className="w-full text-center text-xs font-medium text-stone-500 hover:text-stone-800"
            >
              Edit registration details
            </button>
          </form>
        )}

        <div className="mt-6 border-t border-stone-100 pt-4 text-center text-xs text-stone-600">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-brand-600 hover:text-brand-700">
            Sign in
          </Link>
        </div>

        <div className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-stone-400">
          <ShieldCheck className="h-3.5 w-3.5 text-brand-600" />
          <span>Protected Mauli Mess Member Portal · Nagpur</span>
        </div>
      </div>
    </div>
  )
}
