import { Route, Routes } from 'react-router-dom'
import PageStub from '../components/PageStub'
import PublicLayout from '../layouts/PublicLayout'
import AdminLayout from '../layouts/AdminLayout'
import CustomerLayout from '../layouts/CustomerLayout'
import DeliveryLayout from '../layouts/DeliveryLayout'
import AuthDebug from '../pages/AuthDebug'
import Home from '../pages/public/Home'
import Plans from '../pages/public/Plans'
import Menu from '../pages/public/Menu'
import Areas from '../pages/public/Areas'
import About from '../pages/public/About'
import Contact from '../pages/public/Contact'
import FAQ from '../pages/public/FAQ'
import Terms from '../pages/public/Terms'
import Login from '../pages/auth/Login'
import Register from '../pages/auth/Register'
import SsoCallback from '../pages/auth/SsoCallback'
import CustomerHome from '../pages/customer/CustomerHome'
import CustomerMembership from '../pages/customer/CustomerMembership'
import CustomerRequests from '../pages/customer/CustomerRequests'
import CustomerPay from '../pages/customer/CustomerPay'
import CustomerFeedback from '../pages/customer/CustomerFeedback'
import CustomerProfile from '../pages/customer/CustomerProfile'
import MyDeliveries from '../pages/delivery/MyDeliveries'
import AdminDashboard from '../pages/admin/AdminDashboard'
import AdminCustomers from '../pages/admin/AdminCustomers'
import AdminMemberships from '../pages/admin/AdminMemberships'
import AdminPlans from '../pages/admin/AdminPlans'
import AdminMeals from '../pages/admin/AdminMeals'
import AdminDelivery from '../pages/admin/AdminDelivery'
import AdminPayments from '../pages/admin/AdminPayments'
import AdminReports from '../pages/admin/AdminReports'
import AdminSettings from '../pages/admin/AdminSettings'
import OwnerPaymentSettings from '../pages/admin/OwnerPaymentSettings'
import ProtectedRoute from './ProtectedRoute'
import RoleRoute from './RoleRoute'

export default function AppRoutes() {
  return (
    <Routes>
      {/* Public: no login needed */}
      <Route element={<PublicLayout />}>
        <Route index element={<Home />} />
        <Route path="plans" element={<Plans />} />
        <Route path="menu" element={<Menu />} />
        <Route path="areas" element={<Areas />} />
        <Route path="about" element={<About />} />
        <Route path="contact" element={<Contact />} />
        <Route path="faq" element={<FAQ />} />
        <Route path="terms" element={<Terms />} />
        <Route path="login/*" element={<Login />} />
        <Route path="register/*" element={<Register />} />
        <Route path="sso-callback" element={<SsoCallback />} />
      </Route>

      {/* Customer portal */}
      <Route
        path="account"
        element={
          <ProtectedRoute fallback="/login">
            <CustomerLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<CustomerHome />} />
        <Route path="membership" element={<CustomerMembership />} />
        <Route path="requests" element={<CustomerRequests />} />
        <Route path="pay" element={<CustomerPay />} />
        <Route path="feedback" element={<CustomerFeedback />} />
        <Route path="profile" element={<CustomerProfile />} />
      </Route>

      {/* Delivery staff */}
      <Route
        path="delivery"
        element={
          <RoleRoute allowedRoles={['delivery', 'super_admin', 'admin']}>
            <DeliveryLayout />
          </RoleRoute>
        }
      >
        <Route index element={<MyDeliveries />} />
      </Route>

      {/* Admin & manager */}
      <Route
        path="admin"
        element={
          <RoleRoute allowedRoles={['super_admin', 'admin', 'manager']}>
            <AdminLayout />
          </RoleRoute>
        }
      >
        <Route index element={<AdminDashboard />} />
        <Route path="customers" element={<AdminCustomers />} />
        <Route path="memberships" element={<AdminMemberships />} />
        <Route path="plans" element={<AdminPlans />} />
        <Route path="meals" element={<AdminMeals />} />
        <Route path="delivery" element={<AdminDelivery />} />
        <Route path="payments" element={<AdminPayments />} />
        <Route path="reports" element={<AdminReports />} />
        <Route path="settings" element={<AdminSettings />} />
        <Route
          path="owner-payments"
          element={
            <RoleRoute allowedRoles={['super_admin']}>
              <OwnerPaymentSettings />
            </RoleRoute>
          }
        />
      </Route>

      <Route path="auth-debug" element={<AuthDebug />} />
      <Route path="*" element={<PageStub title="Page not found" />} />
    </Routes>
  )
}
