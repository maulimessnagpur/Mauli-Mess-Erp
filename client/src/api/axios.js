import axios from 'axios'

const rawApiUrl = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1').replace(/\/$/, '')
const normalizedBaseUrl = rawApiUrl.endsWith('/api/v1') ? rawApiUrl : `${rawApiUrl}/api/v1`

const api = axios.create({
  baseURL: normalizedBaseUrl,
  timeout: 45000,
})

let tokenGetter = null

export function setAuthTokenGetter(getter) {
  tokenGetter = getter
}

api.interceptors.request.use(async (config) => {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    const offlineErr = new Error('No internet connection. Please check your Wi-Fi or mobile data.')
    offlineErr.isOffline = true
    return Promise.reject(offlineErr)
  }

  if (typeof tokenGetter === 'function') {
    try {
      const token = await tokenGetter()
      if (token) {
        config.headers.Authorization = `Bearer ${token}`
      }
    } catch {
      // Ignore if session token cannot be retrieved
    }
  }
  return config
})

api.interceptors.response.use(
  (response) => {
    window.dispatchEvent(new CustomEvent('mauli:network-ok'))
    return response
  },
  async (error) => {
    const originalRequest = error.config

    // If a request got 401 before Clerk finished attaching the session token, retry once with a fresh token
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retriedAuth &&
      typeof tokenGetter === 'function'
    ) {
      originalRequest._retriedAuth = true
      try {
        await new Promise((r) => setTimeout(r, 250))
        const freshToken = await tokenGetter()
        if (freshToken) {
          originalRequest.headers = originalRequest.headers || {}
          originalRequest.headers.Authorization = `Bearer ${freshToken}`
          return api(originalRequest)
        }
      } catch {
        // Fall through to standard error handling
      }
    }

    const isOffline =
      error.isOffline || (typeof navigator !== 'undefined' && navigator.onLine === false)
    const isNetworkOrServerDown =
      isOffline ||
      !error.response ||
      error.code === 'ECONNABORTED' ||
      error.code === 'ERR_NETWORK' ||
      [502, 503, 504].includes(error.response?.status)

    if (isNetworkOrServerDown) {
      const friendlyMessage = isOffline
        ? 'No internet connection. Please check your Wi-Fi or mobile data.'
        : error.code === 'ECONNABORTED'
          ? 'Server took too long to respond. Please check your connection and try again.'
          : 'Mauli Mess server is currently unreachable. Please check your internet connection or try again in a moment.'

      error.userMessage = friendlyMessage
      error.isServerDown = !isOffline
      error.isOffline = isOffline

      window.dispatchEvent(
        new CustomEvent('mauli:network-error', {
          detail: { isOffline, message: friendlyMessage },
        })
      )
    } else if (error.response?.status === 429) {
      error.userMessage = 'Too many requests in a short time. Please wait a few seconds and click Reconnect.'
    } else {
      if (error.response?.status === 401 || error.response?.status === 403) {
        error.isAuthError = true
      }
      error.userMessage =
        error.response?.data?.message || error.message || 'Request failed. Please try again.'
    }

    return Promise.reject(error)
  }
)

export default api
