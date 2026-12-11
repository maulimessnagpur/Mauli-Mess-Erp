import PortalLayout from './PortalLayout'
import useAuth from '../hooks/useAuth'
import useErp from '../hooks/useErp'
import { APP_ICONS } from '../config/icons'

export default function CustomerLayout() {
  const { user } = useAuth()
  const { requests, getCustomerForUser } = useErp()
  const nav = APP_ICONS.customerNav

  const customer = getCustomerForUser(user)
  const pendingReqs = requests.filter(
    (r) => r.customerId === customer?.id && r.status === 'pending'
  ).length

  const sections = [
    {
      heading: 'My Tiffin',
      items: [
        { to: '/account', label: 'Home', icon: nav.home, end: true },
        { to: '/account/membership', label: 'My Membership', icon: nav.membership },
        { to: '/account/requests', label: 'Skip, Pause or Extra', icon: nav.requests, badge: pendingReqs },
      ],
    },
    {
      heading: 'Billing & Profile',
      items: [
        { to: '/account/pay', label: 'UPI Payment & Ledger', icon: nav.pay },
        { to: '/account/feedback', label: 'Feedback & Support', icon: nav.feedback },
        { to: '/account/profile', label: 'Nagpur Profile & Map', icon: nav.profile },
      ],
    },
  ]

  return (
    <PortalLayout
      title="Mauli Mess"
      sections={sections}
      quickAction={{ to: '/account/requests', label: 'Skip / Extra Tiffin' }}
    />
  )
}
