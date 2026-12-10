import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
})

let tokenGetter = null

export function setAuthTokenGetter(getter) {
  tokenGetter = getter
}

// Attach Clerk JWT or local accessToken on every request
api.interceptors.request.use(async (config) => {
  let token = null
  if (typeof tokenGetter === 'function') {
    try {
      token = await tokenGetter()
    } catch {
      token = null
    }
  }
  if (!token) {
    token = localStorage.getItem('accessToken')
  }
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('accessToken')
      if (!window.location.pathname.startsWith('/login')) {
        window.location.href = '/login'
      }
    }
    return Promise.reject(error)
  }
)

export default api
