import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';

import AdminLayout from './components/AdminLayout';
import CustomerLayout from './components/CustomerLayout';

import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/admin/DashboardPage';
import ProductsPage from './pages/admin/ProductsPage';
import BillingPage from './pages/admin/BillingPage';
import InvoicesPage from './pages/admin/InvoicesPage';
import OrdersPage from './pages/admin/OrdersPage';
import CustomersPage from './pages/admin/CustomersPage';
import ReportsPage from './pages/admin/ReportsPage';
import SettingsPage from './pages/admin/SettingsPage';

import CatalogPage from './pages/customer/CatalogPage';
import CartPage from './pages/customer/CartPage';
import MyInvoicesPage from './pages/customer/MyInvoicesPage';
import ProfilePage from './pages/customer/ProfilePage';

function RequireAuth({ roles, children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">Loading...</div>;
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={user.role === 'CUSTOMER' ? '/customer' : '/admin'} replace />;
  }
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <CartProvider>
        <BrowserRouter>
          <Toaster position="top-right" toastOptions={{ duration: 3500 }} />
          <Routes>
            <Route path="/login" element={<LoginPage />} />

            {/* Admin / Staff Portal */}
            <Route
              path="/admin"
              element={
                <RequireAuth roles={['ADMIN', 'STAFF']}>
                  <AdminLayout />
                </RequireAuth>
              }
            >
              <Route index element={<DashboardPage />} />
              <Route path="billing" element={<BillingPage />} />
              <Route path="products" element={<ProductsPage />} />
              <Route path="invoices" element={<InvoicesPage />} />
              <Route path="orders" element={<OrdersPage />} />
              <Route path="customers" element={<CustomersPage />} />
              <Route path="reports" element={<ReportsPage />} />
              <Route
                path="settings"
                element={
                  <RequireAuth roles={['ADMIN']}>
                    <SettingsPage />
                  </RequireAuth>
                }
              />
            </Route>

            {/* Customer Portal (Catalog is public; invoices/profile require login) */}
            <Route path="/customer" element={<CustomerLayout />}>
              <Route index element={<CatalogPage />} />
              <Route path="cart" element={<CartPage />} />
              <Route
                path="invoices"
                element={
                  <RequireAuth roles={['CUSTOMER']}>
                    <MyInvoicesPage />
                  </RequireAuth>
                }
              />
              <Route
                path="profile"
                element={
                  <RequireAuth roles={['CUSTOMER']}>
                    <ProfilePage />
                  </RequireAuth>
                }
              />
            </Route>

            <Route path="/" element={<Navigate to="/customer" replace />} />
            <Route path="*" element={<Navigate to="/customer" replace />} />
          </Routes>
        </BrowserRouter>
      </CartProvider>
    </AuthProvider>
  );
}
