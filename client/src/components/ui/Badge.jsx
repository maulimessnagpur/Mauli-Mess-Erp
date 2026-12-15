const colors = {
  gray: 'bg-gray-100 text-gray-700',
  green: 'bg-green-100 text-green-800',
  yellow: 'bg-yellow-100 text-yellow-800',
  red: 'bg-red-100 text-red-800',
  blue: 'bg-blue-100 text-blue-800',
}

// One place that decides which color each status gets
const statusColors = {
  // customers and memberships
  active: 'green',
  inactive: 'gray',
  registered: 'blue',
  expired: 'red',
  paused: 'yellow',
  cancelled: 'gray',
  pending_payment: 'yellow',
  payment_under_verification: 'blue',
  // payments
  pending: 'yellow',
  verified: 'green',
  rejected: 'red',
  // deliveries
  out_for_delivery: 'blue',
  delivered: 'green',
  not_delivered: 'red',
  // meals & requests
  confirmed: 'green',
  likely_attending: 'blue',
  high_skip_risk: 'red',
  skipped: 'yellow',
  extra: 'blue',
  approved: 'green',
  modified: 'blue',
  // complaints
  open: 'red',
  in_progress: 'yellow',
  resolved: 'green',
  expiring_soon: 'yellow',
}

export default function Badge({ status, color, children, className = '' }) {
  const finalColor = color || statusColors[status] || 'gray'
  const statusLabels = {
    likely_attending: 'Likely to Eat',
    high_skip_risk: 'May Skip',
  }
  const text = children || statusLabels[status] || (status ? status.replace(/_/g, ' ') : '')

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${colors[finalColor]} ${className}`}
    >
      {text}
    </span>
  )
}
