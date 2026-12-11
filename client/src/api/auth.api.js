import api from './axios'

export async function getMe() {
  const res = await api.get('/auth/me')
  return res.data.data
}

export async function syncOnboarding(payload) {
  const res = await api.post('/auth/sync', payload)
  return res.data.data
}
