/**
 * Utility functions common across the application
 */

// Format mobile number with country code placeholder
export function formatMobile(mobile) {
  if (!mobile) return ''
  // Remove non-digit characters
  const cleaned = mobile.toString().replace(/\D/g, '')
  return cleaned
}

// Format currency for display
export function formatCurrency(amount) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount || 0)
}

// Format date for display
export function formatDate(date) {
  if (!date) return 'N/A'
  return new Date(date).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
}

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function formatReadableDate(isoStr) {
  if (!isoStr || !/^\d{4}-\d{2}-\d{2}$/.test(isoStr)) return 'Select date'
  const [y, m, d] = isoStr.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  const dayName = dt.toLocaleDateString('en-IN', { weekday: 'short' })
  return `${dayName}, ${String(d).padStart(2, '0')} ${SHORT_MONTHS[m - 1]} ${y}`
}

// Format date and time
export function formatDateTime(date) {
  if (!date) return 'N/A'
  return new Date(date).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// Generate unique ID (simplified version)
export function generateId() {
  return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
}

// Validate password strength
export function validatePassword(password) {
  const errors = []

  if (password.length < 8) {
    errors.push('Password must be at least 8 characters long')
  }

  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain at least one uppercase letter')
  }

  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain at least one lowercase letter')
  }

  if (!/[0-9]/.test(password)) {
    errors.push('Password must contain at least one number')
  }

  return {
    isValid: errors.length === 0,
    errors,
  }
}

// Check if value is empty or whitespace only
export function isEmptyString(value) {
  return typeof value === 'string' && value.trim().length === 0
}

// Truncate text if it exceeds character limit
export function truncate(str, length) {
  if (str.length <= length) return str
  return str.substring(0, length).trim() + '...'
}
