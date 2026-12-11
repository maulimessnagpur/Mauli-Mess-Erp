import PortalLayout from './PortalLayout'
import useAuth from '../hooks/useAuth'
import useErp from '../hooks/useErp'
import { APP_ICONS } from '../config/icons'

export default function AdminLayout() {
  const { user } = useAuth()
  const { requests, payments, complaints } = useErp()
  const nav = APP_ICONS.adminNav
  const isOwner = user?.role === 'super_admin'

  const pendingReqCount = requests.filter((r) => r.status === 'pending').length
  const pendingPayCount = payments.filter((p) => p.status === 'pending').length
  const openComplaints = complaints.filter((c) => c.status !== 'resolved').length

  const sections = [
    {
      heading: 'Operations',
      items: [
        { to: '/admin', label: 'Dashboard', icon: nav.dashboard, end: true },
        { to: '/admin/meals', label: 'Daily Meal Sheet', icon: nav.meals, badge: pendingReqCount },
        { to: '/admin/delivery', label: 'Nagpur Dispatch', icon: nav.delivery },
      ],
    },
    {
      heading: 'Subscribers',
      items: [
        { to: '/admin/customers', label: 'Customers', icon: nav.customers },
        { to: '/admin/memberships', label: 'Memberships', icon: nav.memberships },
        { to: '/admin/plans', label: 'Plans', icon: nav.plans },
      ],
    },
    {
      heading: 'Finance & Desk',
      items: [
        { to: '/admin/payments', label: 'UPI Verification', icon: nav.payments, badge: pendingPayCount },
        { to: '/admin/reports', label: 'Reports & Support', icon: nav.reports, badge: openComplaints },
        { to: '/admin/settings', label: 'Settings & Staff', icon: nav.settings },
      ],
    },
    ...(isOwner
      ? [
          {
            heading: 'Owner Vault',
            items: [
              { to: '/admin/owner-payments', label: 'UPI QR & Bank Details', icon: nav.ownerPayments },
            ],
          },
        ]
      : []),
  ]

  return (
    <PortalLayout
      title={isOwner ? 'Mauli Mess Owner' : 'Mauli Mess Admin'}
      sections={sections}
      quickAction={{ to: '/admin/meals', label: 'Open Meal Prep Sheet' }}
    />
  )
}
