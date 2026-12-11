import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1',
  timeout: 12000,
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
  (error) => {
    if (error.response?.status === 401 && !window.location.pathname.startsWith('/login')) {
      window.location.href = '/login'
      return Promise.reject(error)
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
    } else {
      error.userMessage =
        error.response?.data?.message || error.message || 'Request failed. Please try again.'
    }

    return Promise.reject(error)
  }
)

export default api
