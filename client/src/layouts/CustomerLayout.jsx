import { CalendarCheck, CreditCard, Home, MapPin, MessageSquare, Repeat } from 'lucide-react'
import PortalLayout from './PortalLayout'
import useAuth from '../hooks/useAuth'
import useErp from '../hooks/useErp'

export default function CustomerLayout() {
    const { user } = useAuth()
    const { requests, getCustomerForUser } = useErp()

    const customer = getCustomerForUser(user)
    const pendingReqs = requests.filter(
        (r) => r.customerId === customer?.id && r.status === 'pending'
    ).length

    const sections = [
        {
            heading: 'My Tiffin',
            items: [
                { to: '/account', label: 'Home', icon: Home, end: true },
                { to: '/account/membership', label: 'My Membership', icon: CalendarCheck },
                { to: '/account/requests', label: 'Skip, Pause or Extra', icon: Repeat, badge: pendingReqs },
            ],
        },
        {
            heading: 'Billing & Profile',
            items: [
                { to: '/account/pay', label: 'UPI Payment & Ledger', icon: CreditCard },
                { to: '/account/feedback', label: 'Feedback & Support', icon: MessageSquare },
                { to: '/account/profile', label: 'Nagpur Profile & Map', icon: MapPin },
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
