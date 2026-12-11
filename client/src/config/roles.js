export const ROLES = {
    SUPER_ADMIN: 'super_admin',
    ADMIN: 'admin',
    MANAGER: 'manager',
    DELIVERY: 'delivery',
    CUSTOMER: 'customer',
}

// Where each role lands after login
export const ROLE_HOME = {
    super_admin: '/admin',
    admin: '/admin',
    manager: '/admin',
    delivery: '/delivery',
    customer: '/account',
}

// Who may do what. This mirrors Harsh's server/src/config/permissions.js.
export const PERMISSIONS = {
    'admin.manage': ['super_admin'],
    'staff.manage': ['super_admin', 'admin'],
    'settings.manage': ['super_admin'],
    'upi.manage': ['super_admin'],
    'qr.manage': ['super_admin'],
    'bank.manage': ['super_admin'],
    'price.manage': ['super_admin', 'admin'],
    'customer.manage': ['super_admin', 'admin', 'manager'],
    'customer.delete': ['super_admin'],
    'membership.manage': ['super_admin', 'admin', 'manager'],
    'membership.adjust': ['super_admin', 'admin'],
    'request.decide': ['super_admin', 'admin', 'manager'],
    'delivery.manage': ['super_admin', 'admin', 'manager'],
    'payment.verify': ['super_admin', 'admin'],
    'payment.record': ['super_admin', 'admin', 'manager'],
    'report.view': ['super_admin', 'admin'],
    'audit.view': ['super_admin'],
}
