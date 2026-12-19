import React from 'react';
import { NavLink, Outlet, Link, useNavigate } from 'react-router-dom';
import { Zap, ShoppingCart, FileText, User, Package, LogOut, LogIn, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';

export default function CustomerLayout() {
  const { user, logout, shopSettings } = useAuth();
  const { count } = useCart();
  const navigate = useNavigate();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="no-print sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4">
          <Link to="/customer" className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white shadow">
              <Zap className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm sm:text-base font-extrabold text-slate-900">
                {shopSettings?.shopName || 'Maruti Electrical'}
              </div>
              <div className="hidden sm:block truncate text-[11px] text-slate-500">{shopSettings?.phone} · Customer Portal</div>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-1 text-sm font-semibold">
            <NavLink
              to="/customer"
              end
              className={({ isActive }) => `flex items-center gap-1.5 rounded-lg px-3 py-2 ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'}`}
            >
              <Package className="h-4 w-4" /> Catalog
            </NavLink>
            {user && (
              <>
                <NavLink
                  to="/customer/invoices"
                  className={({ isActive }) => `flex items-center gap-1.5 rounded-lg px-3 py-2 ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                  <FileText className="h-4 w-4" /> My Invoices &amp; Warranty
                </NavLink>
                <NavLink
                  to="/customer/profile"
                  className={({ isActive }) => `flex items-center gap-1.5 rounded-lg px-3 py-2 ${isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100'}`}
                >
                  <User className="h-4 w-4" /> Profile
                </NavLink>
              </>
            )}
          </nav>

          <div className="flex items-center gap-2">
            <Link
              to="/customer/cart"
              className="relative inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              <ShoppingCart className="h-4 w-4 text-brand-600" />
              <span className="hidden sm:inline">Enquiry Cart</span>
              {count > 0 && (
                <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-white">
                  {count}
                </span>
              )}
            </Link>

            {user ? (
              <div className="flex items-center gap-1.5">
                {(user.role === 'ADMIN' || user.role === 'STAFF') && (
                  <Link to="/admin" className="btn-dark !px-3 !py-2 text-xs">
                    <ShieldCheck className="h-3.5 w-3.5 text-amber-400" /> Admin
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => { logout(); navigate('/customer'); }}
                  className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-rose-50 hover:text-rose-600"
                  title="Logout"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Link to="/login" className="btn-primary !px-3 !py-2 text-xs">
                <LogIn className="h-3.5 w-3.5" /> Login
              </Link>
            )}
          </div>
        </div>

        {/* Mobile Bottom Nav */}
        {user && (
          <div className="flex justify-around border-t border-slate-100 bg-white py-1.5 text-[11px] font-semibold md:hidden">
            <NavLink to="/customer" end className={({ isActive }) => isActive ? 'text-brand-600' : 'text-slate-500'}>Catalog</NavLink>
            <NavLink to="/customer/invoices" className={({ isActive }) => isActive ? 'text-brand-600' : 'text-slate-500'}>Invoices</NavLink>
            <NavLink to="/customer/cart" className={({ isActive }) => isActive ? 'text-brand-600' : 'text-slate-500'}>Cart ({count})</NavLink>
            <NavLink to="/customer/profile" className={({ isActive }) => isActive ? 'text-brand-600' : 'text-slate-500'}>Profile</NavLink>
          </div>
        )}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6">
        <Outlet />
      </main>

      <footer className="no-print border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
        {shopSettings?.shopName} · {shopSettings?.address} · Ph: {shopSettings?.phone}
      </footer>
    </div>
  );
}
