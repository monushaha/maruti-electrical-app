import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard, Package, ReceiptText, FileText, Users, BarChart3,
  Settings, ShoppingBag, LogOut, Menu, X, Zap, ExternalLink,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const navItems = [
  { to: '/admin', icon: LayoutDashboard, label: 'Dashboard', end: true },
  { to: '/admin/billing', icon: ReceiptText, label: 'Billing / Invoice' },
  { to: '/admin/products', icon: Package, label: 'Products & Inventory' },
  { to: '/admin/invoices', icon: FileText, label: 'Invoices' },
  { to: '/admin/orders', icon: ShoppingBag, label: 'Order Requests' },
  { to: '/admin/customers', icon: Users, label: 'Customers & Dues' },
  { to: '/admin/reports', icon: BarChart3, label: 'Reports & GST' },
  { to: '/admin/settings', icon: Settings, label: 'Settings', adminOnly: true },
];

export default function AdminLayout() {
  const { user, logout, shopSettings } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const links = navItems.filter((item) => !item.adminOnly || user?.role === 'ADMIN');

  const SidebarContent = () => (
    <div className="flex h-full flex-col bg-slate-900 text-slate-300">
      <div className="flex items-center gap-3 border-b border-slate-800 px-5 py-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white shadow-lg shadow-brand-500/20">
          <Zap className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="truncate text-sm font-extrabold text-white">{shopSettings?.shopName || 'Electrical Shop'}</div>
          <div className="text-[11px] font-medium text-amber-400">Admin Portal · {user?.role}</div>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {links.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setSidebarOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition ${
                  isActive
                    ? 'bg-brand-500 text-white shadow-md shadow-brand-500/20'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-slate-800 p-3 space-y-2">
        <Link
          to="/customer"
          className="flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-slate-400 hover:bg-slate-800 hover:text-white"
        >
          <ExternalLink className="h-3.5 w-3.5" /> View Customer Portal
        </Link>
        <div className="flex items-center justify-between rounded-xl bg-slate-800/80 px-3 py-2">
          <div className="min-w-0">
            <div className="truncate text-xs font-bold text-white">{user?.name}</div>
            <div className="truncate text-[10px] text-slate-400">{user?.phone}</div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title="Logout"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-700 hover:text-rose-400"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-100">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden w-64 shrink-0 lg:fixed lg:inset-y-0 lg:block">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/60" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[80vw]">
            <SidebarContent />
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              className="absolute right-2 top-3 rounded-lg bg-slate-800 p-1.5 text-slate-300"
            >
              <X className="h-4 w-4" />
            </button>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="no-print sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur lg:hidden">
          <div className="flex items-center gap-2.5">
            <button type="button" onClick={() => setSidebarOpen(true)} className="rounded-lg p-1.5 text-slate-700 hover:bg-slate-100">
              <Menu className="h-5 w-5" />
            </button>
            <span className="truncate text-sm font-extrabold text-slate-900">{shopSettings?.shopName}</span>
          </div>
          <Link to="/admin/billing" className="btn-primary !px-3 !py-1.5 text-xs">
            + New Bill
          </Link>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
