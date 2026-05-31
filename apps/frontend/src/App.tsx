import { Navigate, Route, Routes } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider, getDashboardPath, useAuth } from '@/lib/auth';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { AuthLayout } from '@/components/layout/AuthLayout';

import LandingPage from '@/pages/public/LandingPage';
import LoginPage from '@/pages/public/LoginPage';
import SignupPage from '@/pages/public/SignupPage';
import OtpVerificationPage from '@/pages/public/OtpVerificationPage';
import ForgotPasswordPage from '@/pages/public/ForgotPasswordPage';
import ResetPasswordPage from '@/pages/public/ResetPasswordPage';

import AdminDashboard from '@/pages/dashboards/AdminDashboard';
import StaffDashboard from '@/pages/dashboards/StaffDashboard';
import TechnicianDashboard from '@/pages/dashboards/TechnicianDashboard';
import CustomerDashboard from '@/pages/dashboards/CustomerDashboard';

import CustomersPage from '@/pages/management/CustomersPage';
import ProductsPage from '@/pages/management/ProductsPage';
import OrdersPage from '@/pages/management/OrdersPage';
import InvoicesPage from '@/pages/management/InvoicesPage';
import AssetsPage from '@/pages/management/AssetsPage';
import NotificationsPage from '@/pages/management/NotificationsPage';
import ReportsPage from '@/pages/management/ReportsPage';
import EscalationsPage from '@/pages/management/EscalationsPage';
import ProfilePage from '@/pages/management/ProfilePage';

import BrowseProductsPage from '@/pages/customer/BrowseProductsPage';
import ProductDetailPage from '@/pages/customer/ProductDetailPage';
import CartPage from '@/pages/customer/CartPage';
import CheckoutPage from '@/pages/customer/CheckoutPage';
import MyOrdersPage from '@/pages/customer/MyOrdersPage';
import MyInvoicesPage from '@/pages/customer/MyInvoicesPage';
import MyExtinguishersPage from '@/pages/customer/MyExtinguishersPage';
import CustomerNotificationsPage from '@/pages/customer/CustomerNotificationsPage';

function RootRedirect() {
  const { isAuthenticated, isLoading, role } = useAuth();
  if (isLoading) return null;
  if (isAuthenticated && role) return <Navigate to={getDashboardPath(role)} replace />;
  return <LandingPage />;
}

function AdminRoutes() {
  return (
    <Routes>
      <Route path="dashboard" element={<AdminDashboard />} />
      <Route path="customers" element={<CustomersPage />} />
      <Route path="products" element={<ProductsPage />} />
      <Route path="orders" element={<OrdersPage />} />
      <Route path="invoices" element={<InvoicesPage />} />
      <Route path="assets" element={<AssetsPage />} />
      <Route path="notifications" element={<NotificationsPage />} />
      <Route path="reports" element={<ReportsPage />} />
      <Route path="escalations" element={<EscalationsPage />} />
      <Route path="profile" element={<ProfilePage />} />
      <Route path="*" element={<Navigate to="/admin/dashboard" replace />} />
    </Routes>
  );
}

function StaffRoutes() {
  return (
    <Routes>
      <Route path="dashboard" element={<StaffDashboard />} />
      <Route path="customers" element={<CustomersPage />} />
      <Route path="products" element={<ProductsPage />} />
      <Route path="orders" element={<OrdersPage />} />
      <Route path="invoices" element={<InvoicesPage />} />
      <Route path="assets" element={<AssetsPage />} />
      <Route path="notifications" element={<NotificationsPage />} />
      <Route path="reports" element={<ReportsPage />} />
      <Route path="profile" element={<ProfilePage />} />
      <Route path="*" element={<Navigate to="/staff/dashboard" replace />} />
    </Routes>
  );
}

function TechnicianRoutes() {
  return (
    <Routes>
      <Route path="dashboard" element={<TechnicianDashboard />} />
      <Route path="profile" element={<ProfilePage />} />
      <Route path="*" element={<Navigate to="/technician/dashboard" replace />} />
    </Routes>
  );
}

function CustomerRoutes() {
  return (
    <Routes>
      <Route path="dashboard" element={<CustomerDashboard />} />
      <Route path="shop" element={<BrowseProductsPage />} />
      <Route path="shop/:id" element={<ProductDetailPage />} />
      <Route path="cart" element={<CartPage />} />
      <Route path="checkout" element={<CheckoutPage />} />
      <Route path="orders" element={<MyOrdersPage />} />
      <Route path="invoices" element={<MyInvoicesPage />} />
      <Route path="extinguishers" element={<MyExtinguishersPage />} />
      <Route path="notifications" element={<CustomerNotificationsPage />} />
      <Route path="profile" element={<ProfilePage />} />
      <Route path="*" element={<Navigate to="/customer/dashboard" replace />} />
    </Routes>
  );
}

export default function App() {
  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;
  const routes = (
    <AuthProvider>
      <Routes>
        <Route path="/" element={<RootRedirect />} />

        <Route element={<AuthLayout />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/signup" element={<SignupPage />} />
          <Route path="/verify-otp" element={<OtpVerificationPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Route>

        <Route element={<ProtectedRoute allowedRoles={['Admin']} />}>
          <Route element={<DashboardLayout />}>
            <Route path="/admin/*" element={<AdminRoutes />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute allowedRoles={['Staff']} />}>
          <Route element={<DashboardLayout />}>
            <Route path="/staff/*" element={<StaffRoutes />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute allowedRoles={['Technician']} />}>
          <Route element={<DashboardLayout />}>
            <Route path="/technician/*" element={<TechnicianRoutes />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute allowedRoles={['Customer']} />}>
          <Route element={<DashboardLayout />}>
            <Route path="/customer/*" element={<CustomerRoutes />} />
          </Route>
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );

  if (!googleClientId) {
    return routes;
  }

  return <GoogleOAuthProvider clientId={googleClientId}>{routes}</GoogleOAuthProvider>;
}
