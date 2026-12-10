import api from './axios'

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

const STORAGE_USERS_KEY = 'mauli_erp_users_v1'

const DEFAULT_MOCK_USERS = [
  { id: '1', name: 'Rajesh Deshpande (Owner)', mobile: '9000000001', email: 'owner@maulimess.in', password: 'Test@123', role: 'super_admin' },
  { id: '2', name: 'Sneha Kulkarni (Admin)', mobile: '9000000002', email: 'admin@maulimess.in', password: 'Test@123', role: 'admin' },
  { id: '3', name: 'Amol Joshi (Manager)', mobile: '9000000003', email: 'manager@maulimess.in', password: 'Test@123', role: 'manager' },
  { id: '4', name: 'Ramesh Kawale (Rider)', mobile: '9000000004', email: 'rider@maulimess.in', password: 'Test@123', role: 'delivery' },
  { id: '5', name: 'Aarav Deshmukh', mobile: '9000000005', email: 'aarav@nagpurmail.in', password: 'Test@123', role: 'customer' },
]

function loadMockUsers() {
  try {
    const raw = localStorage.getItem(STORAGE_USERS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.length > 0) return parsed
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_MOCK_USERS
}

function saveMockUsers(users) {
  try {
    localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(users))
  } catch {
    // ignore storage errors
  }
}

const wait = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms))

const publicUser = (u) => ({
  id: u.id,
  name: u.name,
  mobile: u.mobile,
  email: u.email,
  role: u.role,
})

export async function login(mobile, password) {
  if (USE_MOCK) {
    await wait()
    const users = loadMockUsers()
    const user = users.find((u) => u.mobile === mobile && u.password === password)
    if (!user) throw new Error('Incorrect mobile number or password')
    return { accessToken: `mock-${user.id}`, user: publicUser(user) }
  }
  const res = await api.post('/auth/login', { mobile, password })
  return res.data.data
}

export async function registerUser({ name, mobile, password, email = '' }) {
  if (USE_MOCK) {
    await wait()
    const users = loadMockUsers()
    if (users.some((u) => u.mobile === mobile)) {
      throw new Error('An account with this mobile number already exists')
    }
    const newUser = {
      id: String(Date.now()),
      name: name.trim(),
      mobile: mobile.trim(),
      email: email.trim(),
      password,
      role: 'customer',
    }
    saveMockUsers([...users, newUser])
    return { accessToken: `mock-${newUser.id}`, user: publicUser(newUser) }
  }
  const res = await api.post('/auth/register', { name, mobile, password, email })
  return res.data.data
}

export async function getMe() {
  if (USE_MOCK) {
    await wait(120)
    const token = localStorage.getItem('accessToken') || ''
    const users = loadMockUsers()
    const user = users.find((u) => `mock-${u.id}` === token)
    if (!user) throw new Error('Not signed in')
    return publicUser(user)
  }
  const res = await api.get('/auth/me')
  return res.data.data
}
