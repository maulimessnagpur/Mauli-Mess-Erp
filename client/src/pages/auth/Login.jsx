import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useSignIn } from '@clerk/react'
import { Eye, EyeOff, KeyRound, Lock, Mail, ShieldCheck } from 'lucide-react'
import BrandLogo from '../../components/BrandLogo'
import PureVegBadge from '../../components/PureVegBadge'
import Spinner from '../../components/ui/Spinner'
import useAuth from '../../hooks/useAuth'

function extractAuthError(err, fallback = 'Unable to sign in. Please check your details and try again.') {
  if (!err) return fallback
  if (typeof err === 'string') return err
  const first =
    err?.errors?.[0]?.longMessage ||
    err?.errors?.[0]?.message ||
    err?.message ||
    fallback
  return String(first).replace(/clerk/gi, 'account')
}

export default function Login() {
  const [searchParams] = useSearchParams()
  const explicitRedirect = searchParams.get('redirect') || '/account'
  const navigate = useNavigate()
  const { loading } = useAuth()
  const signInHook = useSignIn()
  const { signIn, fetchStatus } = signInHook

  const [mode, setMode] = useState('password') // 'password' | 'otp' | 'verify_otp' | 'forgot' | 'reset_verify'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [code, setCode] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [infoMsg, setInfoMsg] = useState('')

  const isBusy = submitting || fetchStatus === 'fetching'

  const finishSignIn = async (attempt) => {
    const target = attempt || signIn
    if (!target) return
    if (typeof target.finalize === 'function') {
      await target.finalize({
        navigate: async ({ decorateUrl }) => {
          const url = decorateUrl ? decorateUrl(explicitRedirect) : explicitRedirect
          if (url.startsWith('http')) {
            window.location.href = url
          } else {
            navigate(url, { replace: true })
          }
        },
      })
      return
    }
    if (typeof signInHook.setActive === 'function' && target.createdSessionId) {
      await signInHook.setActive({ session: target.createdSessionId })
      navigate(explicitRedirect, { replace: true })
    }
  }

  const handlePasswordSubmit = async (e) => {
    e.preventDefault()
    if (!signIn || isBusy) return
    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail || !password) {
      setErrorMsg('Please enter both your email address and password.')
      return
    }
    setSubmitting(true)
    setErrorMsg('')
    setInfoMsg('')
    try {
      if (typeof signIn.password === 'function') {
        const res = await signIn.password({ emailAddress: cleanEmail, password })
        if (res?.error) {
          setErrorMsg(extractAuthError(res.error))
          return
        }
        if (signIn.status === 'complete') {
          await finishSignIn(signIn)
          return
        }
        if (signIn.status === 'needs_second_factor' || signIn.status === 'needs_client_trust') {
          if (signIn.mfa?.sendEmailCode) {
            await signIn.mfa.sendEmailCode()
          }
          setMode('verify_otp')
          setInfoMsg(`We sent a 6-digit verification code to ${cleanEmail}.`)
          return
        }
        setErrorMsg('Additional verification is required to complete sign-in.')
      } else {
        const attempt = await signIn.create({ identifier: cleanEmail, password })
        if (attempt.status === 'complete') {
          await finishSignIn(attempt)
        } else {
          setErrorMsg('Additional verification is required to complete sign-in.')
        }
      }
    } catch (err) {
      setErrorMsg(extractAuthError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleSendEmailOtp = async (e) => {
    e.preventDefault()
    if (!signIn || isBusy) return
    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail) {
      setErrorMsg('Please enter your registered email address.')
      return
    }
    setSubmitting(true)
    setErrorMsg('')
    setInfoMsg('')
    try {
      if (signIn.emailCode?.sendCode) {
        const res = await signIn.emailCode.sendCode({ emailAddress: cleanEmail })
        if (res?.error) {
          setErrorMsg(extractAuthError(res.error))
          return
        }
        setMode('verify_otp')
        setInfoMsg(`Verification code sent to ${cleanEmail}.`)
      } else {
        const attempt = await signIn.create({ identifier: cleanEmail })
        const emailFactor = attempt.supportedFirstFactors?.find((f) => f.strategy === 'email_code')
        if (!emailFactor) {
          setErrorMsg('Email code sign-in is not enabled for this account. Please use your password.')
          return
        }
        await attempt.prepareFirstFactor({
          strategy: 'email_code',
          emailAddressId: emailFactor.emailAddressId,
        })
        setMode('verify_otp')
        setInfoMsg(`Verification code sent to ${cleanEmail}.`)
      }
    } catch (err) {
      setErrorMsg(extractAuthError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleVerifyOtp = async (e) => {
    e.preventDefault()
    if (!signIn || isBusy) return
    if (!code.trim()) {
      setErrorMsg('Please enter the verification code sent to your email.')
      return
    }
    setSubmitting(true)
    setErrorMsg('')
    try {
      if (
        (signIn.status === 'needs_second_factor' || signIn.status === 'needs_client_trust') &&
        signIn.mfa?.verifyEmailCode
      ) {
        const res = await signIn.mfa.verifyEmailCode({ code: code.trim() })
        if (res?.error) {
          setErrorMsg(extractAuthError(res.error, 'Invalid or expired code.'))
          return
        }
        if (signIn.status === 'complete') {
          await finishSignIn(signIn)
        }
        return
      }
      if (signIn.emailCode?.verifyCode) {
        const res = await signIn.emailCode.verifyCode({ code: code.trim() })
        if (res?.error) {
          setErrorMsg(extractAuthError(res.error, 'Invalid or expired code.'))
          return
        }
        if (signIn.status === 'complete') {
          await finishSignIn(signIn)
        }
        return
      }
      const attempt = await signIn.attemptFirstFactor({ strategy: 'email_code', code: code.trim() })
      if (attempt.status === 'complete') {
        await finishSignIn(attempt)
      }
    } catch (err) {
      setErrorMsg(extractAuthError(err, 'Invalid or expired verification code.'))
    } finally {
      setSubmitting(false)
    }
  }

  const handleForgotPassword = async (e) => {
    e.preventDefault()
    if (!signIn || isBusy) return
    const cleanEmail = email.trim().toLowerCase()
    if (!cleanEmail) {
      setErrorMsg('Please enter your email address first.')
      return
    }
    setSubmitting(true)
    setErrorMsg('')
    setInfoMsg('')
    try {
      if (signIn.resetPasswordEmailCode?.sendCode) {
        const res = await signIn.resetPasswordEmailCode.sendCode({ emailAddress: cleanEmail })
        if (res?.error) {
          setErrorMsg(extractAuthError(res.error))
          return
        }
        setMode('reset_verify')
        setInfoMsg(`Password reset code sent to ${cleanEmail}.`)
      } else {
        await signIn.create({ strategy: 'reset_password_email_code', identifier: cleanEmail })
        setMode('reset_verify')
        setInfoMsg(`Password reset code sent to ${cleanEmail}.`)
      }
    } catch (err) {
      setErrorMsg(extractAuthError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleResetVerify = async (e) => {
    e.preventDefault()
    if (!signIn || isBusy) return
    if (!code.trim() || newPassword.length < 8) {
      setErrorMsg('Enter the reset code and a new password (minimum 8 characters).')
      return
    }
    setSubmitting(true)
    setErrorMsg('')
    try {
      if (signIn.resetPasswordEmailCode?.verifyCode) {
        const verifyRes = await signIn.resetPasswordEmailCode.verifyCode({ code: code.trim() })
        if (verifyRes?.error) {
          setErrorMsg(extractAuthError(verifyRes.error))
          return
        }
        const passRes = await signIn.resetPasswordEmailCode.submitPassword({ password: newPassword })
        if (passRes?.error) {
          setErrorMsg(extractAuthError(passRes.error))
          return
        }
        if (signIn.status === 'complete') {
          await finishSignIn(signIn)
        }
      } else {
        const attempt = await signIn.attemptFirstFactor({
          strategy: 'reset_password_email_code',
          code: code.trim(),
          password: newPassword,
        })
        if (attempt.status === 'complete') {
          await finishSignIn(attempt)
        }
      }
    } catch (err) {
      setErrorMsg(extractAuthError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const handleGoogleSignIn = async () => {
    if (!signIn || isBusy) return
    setErrorMsg('')
    try {
      if (typeof signIn.sso === 'function') {
        const res = await signIn.sso({
          strategy: 'oauth_google',
          redirectUrl: explicitRedirect,
          redirectCallbackUrl: '/sso-callback',
        })
        if (res?.error) setErrorMsg(extractAuthError(res.error))
      } else if (typeof signIn.authenticateWithRedirect === 'function') {
        await signIn.authenticateWithRedirect({
          strategy: 'oauth_google',
          redirectUrl: '/sso-callback',
          redirectUrlComplete: explicitRedirect,
        })
      }
    } catch (err) {
      setErrorMsg(extractAuthError(err))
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
            {mode === 'forgot' || mode === 'reset_verify'
              ? 'Reset your password'
              : mode === 'verify_otp'
                ? 'Verify your email'
                : 'Welcome back to Mauli Mess'}
          </h1>
          <p className="mt-1 text-xs text-stone-500">
            {mode === 'forgot'
              ? 'Enter your email to receive a password reset code'
              : mode === 'reset_verify'
                ? 'Enter the verification code and choose a new password'
                : mode === 'verify_otp'
                  ? 'Enter the 6-digit code sent to your inbox'
                  : 'Sign in to manage your tiffin subscription, meals & payments'}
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

        {mode === 'password' && (
          <>
            <button
              type="button"
              onClick={handleGoogleSignIn}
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
              <span>or sign in with email</span>
              <div className="h-px flex-1 bg-stone-200" />
            </div>

            <form onSubmit={handlePasswordSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-email" className="block text-xs font-semibold text-stone-700">
                  Email Address
                </label>
                <div className="relative mt-1.5">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    id="login-email"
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
                <div className="flex items-center justify-between">
                  <label htmlFor="login-password" className="block text-xs font-semibold text-stone-700">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMsg('')
                      setInfoMsg('')
                      setMode('forgot')
                    }}
                    className="text-[11px] font-semibold text-brand-600 hover:text-brand-700"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative mt-1.5">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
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
                className="w-full rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-700 disabled:opacity-60"
              >
                {isBusy ? 'Signing in…' : 'Sign In'}
              </button>
            </form>

            <div className="mt-3 text-center">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('')
                  setInfoMsg('')
                  setMode('otp')
                }}
                className="text-xs font-medium text-stone-600 hover:text-brand-700"
              >
                Sign in using a one-time email code instead
              </button>
            </div>
          </>
        )}

        {mode === 'otp' && (
          <form onSubmit={handleSendEmailOtp} className="mt-6 space-y-4">
            <div>
              <label htmlFor="otp-email" className="block text-xs font-semibold text-stone-700">
                Registered Email Address
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="otp-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-700 disabled:opacity-60"
            >
              {isBusy ? 'Sending code…' : 'Send Verification Code'}
            </button>

            <button
              type="button"
              onClick={() => {
                setErrorMsg('')
                setInfoMsg('')
                setMode('password')
              }}
              className="w-full text-center text-xs font-medium text-stone-500 hover:text-stone-800"
            >
              Back to password sign-in
            </button>
          </form>
        )}

        {mode === 'verify_otp' && (
          <form onSubmit={handleVerifyOtp} className="mt-6 space-y-4">
            <div>
              <label htmlFor="verify-code" className="block text-xs font-semibold text-stone-700">
                6-Digit Verification Code
              </label>
              <div className="relative mt-1.5">
                <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="verify-code"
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
              {isBusy ? 'Verifying…' : 'Verify & Continue'}
            </button>

            <button
              type="button"
              onClick={() => {
                setCode('')
                setErrorMsg('')
                setInfoMsg('')
                setMode('password')
              }}
              className="w-full text-center text-xs font-medium text-stone-500 hover:text-stone-800"
            >
              Use another sign-in method
            </button>
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleForgotPassword} className="mt-6 space-y-4">
            <div>
              <label htmlFor="forgot-email" className="block text-xs font-semibold text-stone-700">
                Email Address
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="forgot-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-stone-300 bg-white py-2.5 pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-700 disabled:opacity-60"
            >
              {isBusy ? 'Sending reset code…' : 'Send Reset Code'}
            </button>

            <button
              type="button"
              onClick={() => {
                setErrorMsg('')
                setInfoMsg('')
                setMode('password')
              }}
              className="w-full text-center text-xs font-medium text-stone-500 hover:text-stone-800"
            >
              Back to sign-in
            </button>
          </form>
        )}

        {mode === 'reset_verify' && (
          <form onSubmit={handleResetVerify} className="mt-6 space-y-4">
            <div>
              <label htmlFor="reset-code" className="block text-xs font-semibold text-stone-700">
                Reset Code
              </label>
              <input
                id="reset-code"
                type="text"
                inputMode="numeric"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Enter 6-digit code"
                className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm tracking-widest text-stone-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              />
            </div>

            <div>
              <label htmlFor="reset-new-password" className="block text-xs font-semibold text-stone-700">
                New Password
              </label>
              <input
                id="reset-new-password"
                type="password"
                required
                minLength={8}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm text-stone-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
              />
            </div>

            <button
              type="submit"
              disabled={isBusy}
              className="w-full rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-brand-700 disabled:opacity-60"
            >
              {isBusy ? 'Updating password…' : 'Update Password & Sign In'}
            </button>
          </form>
        )}

        <div className="mt-6 border-t border-stone-100 pt-4 text-center text-xs text-stone-600">
          New to Mauli Mess?{' '}
          <Link to="/register" className="font-semibold text-spice-600 hover:text-spice-700">
            Create an account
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
