import { Component } from 'react'
import { AlertTriangle, KeyRound, RefreshCw, ServerCrash, WifiOff } from 'lucide-react'
import useErp from '../hooks/useErp'
import useAuth from '../hooks/useAuth'

export function ConnectionBanner() {
  const { isOnline, serverStatus, authSyncError, syncError, retrySync } = useErp()
  const { isLoggedIn, logout } = useAuth()

  if (!isOnline) {
    return (
      <div
        role="alert"
        className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-2 bg-rose-600 px-4 py-2 text-xs font-medium text-white shadow-sm"
      >
        <WifiOff className="h-4 w-4 shrink-0" />
        <span>
          <strong>No internet connection.</strong> Please check your Wi-Fi or mobile data. Your changes are cached locally and will sync once you reconnect.
        </span>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="ml-1 inline-flex items-center gap-1 rounded bg-white/20 px-2 py-0.5 text-[11px] font-semibold hover:bg-white/30"
        >
          <RefreshCw className="h-3 w-3" />
          Retry
        </button>
      </div>
    )
  }

  if (authSyncError) {
    return (
      <div
        role="alert"
        className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-2 bg-amber-700 px-4 py-2 text-xs font-medium text-white shadow-sm"
      >
        <KeyRound className="h-4 w-4 shrink-0" />
        <span>
          <strong>Clerk Session Sync Issue:</strong> {authSyncError}
        </span>
        <button
          type="button"
          onClick={retrySync}
          className="ml-1 inline-flex items-center gap-1 rounded bg-white/20 px-2 py-0.5 text-[11px] font-semibold hover:bg-white/30"
        >
          <RefreshCw className="h-3 w-3" />
          Retry
        </button>
        {isLoggedIn && (
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1 rounded bg-white/20 px-2 py-0.5 text-[11px] font-semibold hover:bg-white/30"
          >
            Re-Sign In
          </button>
        )}
      </div>
    )
  }

  if (serverStatus === 'down') {
    return (
      <div
        role="alert"
        className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-2 bg-amber-600 px-4 py-2 text-xs font-medium text-white shadow-sm"
      >
        <ServerCrash className="h-4 w-4 shrink-0" />
        <span>
          <strong>Server temporarily unreachable.</strong>{' '}
          {syncError || 'Could not connect to Mauli Mess server. Please check your internet connection or try again shortly.'}
        </span>
        {isLoggedIn && (
          <button
            type="button"
            onClick={retrySync}
            className="ml-1 inline-flex items-center gap-1 rounded bg-white/20 px-2 py-0.5 text-[11px] font-semibold hover:bg-white/30"
          >
            <RefreshCw className="h-3 w-3" />
            Reconnect Now
          </button>
        )}
      </div>
    )
  }

  return null
}

export class AppErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, message: '' }
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || 'An unexpected interface error occurred.',
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-[#faf8f4] px-4 text-center">
          <div className="max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-lg font-bold text-stone-900">Something went wrong</h1>
            <p className="mt-1.5 text-xs text-stone-600">{this.state.message}</p>
            <p className="mt-1 text-[11px] text-stone-400">
              If this happened after a network drop, check your internet connection and reload.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-700"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reload Application
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
