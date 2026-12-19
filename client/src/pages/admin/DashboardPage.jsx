import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  IndianRupee, CalendarDays, Package, AlertTriangle, Wallet, ShoppingBag,
  Plus, ArrowRight, TrendingUp,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import api, { formatINR0, getErrorMessage } from '../../utils/api';
import toast from 'react-hot-toast';

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/reports/dashboard')
      .then((res) => setData(res.data))
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200" />)}
        </div>
        <div className="h-72 animate-pulse rounded-2xl bg-slate-200" />
      </div>
    );
  }

  if (!data) return null;
  const { kpis, lowStockProducts, topSelling, salesChart } = data;

  const cards = [
    { label: "Today's Sales", value: formatINR0(kpis.todaySales), sub: `${kpis.todayBills} bills today`, icon: IndianRupee, color: 'bg-emerald-50 text-emerald-700' },
    { label: 'Monthly Sales', value: formatINR0(kpis.monthlySales), sub: `${kpis.monthlyBills} bills this month`, icon: CalendarDays, color: 'bg-blue-50 text-blue-700' },
    { label: 'Total Active Items', value: kpis.totalItems, sub: `${kpis.outOfStockCount} out of stock`, icon: Package, color: 'bg-purple-50 text-purple-700' },
    { label: 'Low Stock Alerts', value: kpis.lowStockCount, sub: 'Items at/below alert', icon: AlertTriangle, color: 'bg-amber-50 text-amber-700' },
    { label: 'Pending Dues (Udhaar)', value: formatINR0(kpis.pendingDues), sub: 'Across credit customers', icon: Wallet, color: 'bg-rose-50 text-rose-700' },
    { label: 'Pending Order Requests', value: kpis.pendingOrders, sub: 'From customer portal', icon: ShoppingBag, color: 'bg-cyan-50 text-cyan-700' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Shop Dashboard</h1>
          <p className="text-xs text-slate-500">Live summary from PostgreSQL/SQLite database</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/admin/products" className="btn-secondary text-xs">
            <Package className="h-4 w-4" /> Manage Inventory
          </Link>
          <Link to="/admin/billing" className="btn-primary text-xs">
            <Plus className="h-4 w-4" /> Create New Bill
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <div key={c.label} className="card flex items-start justify-between p-5">
              <div>
                <p className="text-xs font-semibold text-slate-500">{c.label}</p>
                <p className="mt-1 text-2xl font-extrabold text-slate-900">{c.value}</p>
                <p className="mt-1 text-[11px] text-slate-400">{c.sub}</p>
              </div>
              <div className={`rounded-xl p-2.5 ${c.color}`}>
                <Icon className="h-5 w-5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Sales Chart */}
      <div className="card p-5">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <TrendingUp className="h-4 w-4 text-brand-500" /> Last 14 Days Sales
            </h2>
            <p className="text-xs text-slate-500">Daily invoice totals (excluding cancelled bills)</p>
          </div>
          <Link to="/admin/reports" className="text-xs font-semibold text-brand-600 hover:underline flex items-center gap-1">
            Full Reports <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={salesChart}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
              <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#64748b' }} />
              <YAxis tick={{ fontSize: 11, fill: '#64748b' }} tickFormatter={(v) => `₹${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`} />
              <Tooltip
                formatter={(val) => [formatINR0(val), 'Sales']}
                contentStyle={{ borderRadius: 12, border: '1px solid #e2e8f0', fontSize: 12 }}
              />
              <Bar dataKey="sales" fill="#f97316" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Bottom 2-col Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Low Stock Alerts */}
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <AlertTriangle className="h-4 w-4 text-amber-500" /> Low / Out-of-Stock Alerts
            </h2>
            <Link to="/admin/products?status=LOW_STOCK" className="text-xs font-semibold text-brand-600 hover:underline">
              View All
            </Link>
          </div>
          {lowStockProducts.length === 0 ? (
            <p className="p-6 text-center text-xs text-slate-500">All products are well stocked!</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {lowStockProducts.map((p) => (
                <div key={p.id} className="flex items-center justify-between px-5 py-3 text-xs">
                  <div className="min-w-0 pr-3">
                    <div className="truncate font-semibold text-slate-800">{p.name}</div>
                    <div className="text-slate-400">{p.sku} · {p.category}</div>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className={`inline-block rounded-full px-2.5 py-0.5 font-bold ${p.stockQty <= 0 ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-700'}`}>
                      {p.stockQty} {p.unit}
                    </span>
                    <div className="mt-0.5 text-[10px] text-slate-400">Min: {p.minStockAlert}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Top Selling Items */}
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
            <h2 className="text-sm font-bold text-slate-900">Top-Selling Products</h2>
            <Link to="/admin/products" className="text-xs font-semibold text-brand-600 hover:underline">Inventory</Link>
          </div>
          <div className="divide-y divide-slate-100">
            {topSelling.map((p) => (
              <div key={p.id} className="flex items-center justify-between px-5 py-3 text-xs">
                <div className="min-w-0 pr-3">
                  <div className="truncate font-semibold text-slate-800">{p.name}</div>
                  <div className="text-slate-400">{p.sku} · Rem: {p.stockQty} {p.unit}</div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="font-bold text-slate-900">{p.totalSold} {p.unit} sold</div>
                  <div className="text-[11px] text-emerald-600">{formatINR0(p.revenue)}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
