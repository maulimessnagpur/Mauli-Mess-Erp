import {
  BarChart3,
  CalendarCheck,
  CreditCard,
  LayoutDashboard,
  Settings,
  Truck,
  Users,
  Utensils,
} from 'lucide-react'
import PortalLayout from './PortalLayout'
import useErp from '../hooks/useErp'

export default function AdminLayout() {
  const { requests, payments, complaints } = useErp()

  const pendingReqCount = requests.filter((r) => r.status === 'pending').length
  const pendingPayCount = payments.filter((p) => p.status === 'pending').length
  const openComplaints = complaints.filter((c) => c.status !== 'resolved').length

  const sections = [
    {
      heading: 'Operations',
      items: [
        { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
        { to: '/admin/meals', label: 'Daily Meal Sheet', icon: Utensils, badge: pendingReqCount },
        { to: '/admin/delivery', label: 'Nagpur Dispatch', icon: Truck },
      ],
    },
    {
      heading: 'Subscribers',
      items: [
        { to: '/admin/customers', label: 'Customers', icon: Users },
        { to: '/admin/memberships', label: 'Memberships & Plans', icon: CalendarCheck },
      ],
    },
    {
      heading: 'Finance & Desk',
      items: [
        { to: '/admin/payments', label: 'UPI Verification', icon: CreditCard, badge: pendingPayCount },
        { to: '/admin/reports', label: 'Reports & Support', icon: BarChart3, badge: openComplaints },
        { to: '/admin/settings', label: 'Settings & Staff', icon: Settings },
      ],
    },
  ]

  return (
    <PortalLayout
      title="Mauli Mess Admin"
      sections={sections}
      quickAction={{ to: '/admin/meals', label: 'Open Meal Prep Sheet' }}
    />
  )
}
