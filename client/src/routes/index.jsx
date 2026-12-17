import { Suspense, lazy } from 'react'
import { Route, Routes } from 'react-router-dom'
import LoadingScreen from '../components/LoadingScreen'
import PageStub from '../components/PageStub'
import PublicLayout from '../layouts/PublicLayout'
import AdminLayout from '../layouts/AdminLayout'
import CustomerLayout from '../layouts/CustomerLayout'
import DeliveryLayout from '../layouts/DeliveryLayout'
import Home from '../pages/public/Home'
import ProtectedRoute from './ProtectedRoute'
import RoleRoute from './RoleRoute'

const Plans = lazy(() => import('../pages/public/Plans'))
const Menu = lazy(() => import('../pages/public/Menu'))
const Areas = lazy(() => import('../pages/public/Areas'))
const About = lazy(() => import('../pages/public/About'))
const Contact = lazy(() => import('../pages/public/Contact'))
const FAQ = lazy(() => import('../pages/public/FAQ'))
const Terms = lazy(() => import('../pages/public/Terms'))
const Login = lazy(() => import('../pages/auth/Login'))
const Register = lazy(() => import('../pages/auth/Register'))
const AuthDebug = lazy(() => import('../pages/AuthDebug'))

const CustomerHome = lazy(() => import('../pages/customer/CustomerHome'))
const CustomerMembership = lazy(() => import('../pages/customer/CustomerMembership'))
const CustomerRequests = lazy(() => import('../pages/customer/CustomerRequests'))
const CustomerPay = lazy(() => import('../pages/customer/CustomerPay'))
const CustomerFeedback = lazy(() => import('../pages/customer/CustomerFeedback'))
const CustomerProfile = lazy(() => import('../pages/customer/CustomerProfile'))

const MyDeliveries = lazy(() => import('../pages/delivery/MyDeliveries'))

const AdminDashboard = lazy(() => import('../pages/admin/AdminDashboard'))
const AdminCustomers = lazy(() => import('../pages/admin/AdminCustomers'))
const AdminMemberships = lazy(() => import('../pages/admin/AdminMemberships'))
const AdminPlans = lazy(() => import('../pages/admin/AdminPlans'))
const AdminMeals = lazy(() => import('../pages/admin/AdminMeals'))
const AdminDelivery = lazy(() => import('../pages/admin/AdminDelivery'))
const AdminPayments = lazy(() => import('../pages/admin/AdminPayments'))
const AdminReports = lazy(() => import('../pages/admin/AdminReports'))
const AdminSettings = lazy(() => import('../pages/admin/AdminSettings'))
const OwnerPaymentSettings = lazy(() => import('../pages/admin/OwnerPaymentSettings'))

export default function AppRoutes() {
  return (
    <Suspense fallback={<LoadingScreen message="Loading page..." />}>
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
    </Suspense>
  )
}
