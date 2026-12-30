import { Route, Routes } from 'react-router-dom';
import { AdminAuthProvider } from '@/contexts/AdminAuthContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { AdminLayout } from '@/layouts/AdminLayout';
import { ProtectedAdminRoute } from '@/routes/ProtectedAdminRoute';
import { AdminLoginPage } from '@/pages/admin/AdminLoginPage';
import { AdminResetPasswordPage } from '@/pages/admin/AdminResetPasswordPage';
import { AdminDashboardPage } from '@/pages/admin/AdminDashboardPage';
import { ProductsPage } from '@/pages/admin/ProductsPage';
import { BrandsPage } from '@/pages/admin/BrandsPage';
import { CategoriesPage } from '@/pages/admin/CategoriesPage';
import { PricingPage } from '@/pages/admin/PricingPage';
import { SuppliersPage } from '@/pages/admin/SuppliersPage';
import { InventoryPage } from '@/pages/admin/InventoryPage';
import { TaxesPage } from '@/pages/admin/TaxesPage';
import { CouponsPage } from '@/pages/admin/CouponsPage';
import { OrdersPage } from '@/pages/admin/OrdersPage';
import { PaymentsPage } from '@/pages/admin/PaymentsPage';
import { CustomersPage } from '@/pages/admin/CustomersPage';
import { BannersPage } from '@/pages/admin/BannersPage';
import { SettingsPage } from '@/pages/admin/SettingsPage';
import { NotificationsPage } from '@/pages/admin/NotificationsPage';
import { ActivityLogsPage } from '@/pages/admin/ActivityLogsPage';
import { RolesPermissionsPage } from '@/pages/admin/RolesPermissionsPage';
import { AdminUsersPage } from '@/pages/admin/AdminUsersPage';

export function AdminRoutes() {
  return (
    <ToastProvider>
      <AdminAuthProvider>
        <Routes>
          <Route path="login" element={<AdminLoginPage />} />
          <Route path="reset-password" element={<AdminResetPasswordPage />} />
          <Route
            element={
              <ProtectedAdminRoute>
                <AdminLayout />
              </ProtectedAdminRoute>
            }
          >
            <Route
              index
              element={
                <ProtectedAdminRoute resource="dashboard">
                  <AdminDashboardPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="products"
              element={
                <ProtectedAdminRoute resource="products">
                  <ProductsPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="brands"
              element={
                <ProtectedAdminRoute resource="brands">
                  <BrandsPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="categories"
              element={
                <ProtectedAdminRoute resource="categories">
                  <CategoriesPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="pricing"
              element={
                <ProtectedAdminRoute resource="pricing">
                  <PricingPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="suppliers"
              element={
                <ProtectedAdminRoute resource="suppliers">
                  <SuppliersPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="inventory"
              element={
                <ProtectedAdminRoute resource="inventory">
                  <InventoryPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="taxes"
              element={
                <ProtectedAdminRoute resource="taxes">
                  <TaxesPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="coupons"
              element={
                <ProtectedAdminRoute resource="coupons">
                  <CouponsPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="orders"
              element={
                <ProtectedAdminRoute resource="orders">
                  <OrdersPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="payments"
              element={
                <ProtectedAdminRoute resource="payments">
                  <PaymentsPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="customers"
              element={
                <ProtectedAdminRoute resource="customers">
                  <CustomersPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="banners"
              element={
                <ProtectedAdminRoute resource="banners">
                  <BannersPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="settings"
              element={
                <ProtectedAdminRoute resource="settings">
                  <SettingsPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="notifications"
              element={
                <ProtectedAdminRoute resource="notifications">
                  <NotificationsPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="activity-logs"
              element={
                <ProtectedAdminRoute resource="activity_logs">
                  <ActivityLogsPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="roles"
              element={
                <ProtectedAdminRoute resource="admins">
                  <RolesPermissionsPage />
                </ProtectedAdminRoute>
              }
            />
            <Route
              path="users"
              element={
                <ProtectedAdminRoute resource="admins">
                  <AdminUsersPage />
                </ProtectedAdminRoute>
              }
            />
          </Route>
        </Routes>
      </AdminAuthProvider>
    </ToastProvider>
  );
}
