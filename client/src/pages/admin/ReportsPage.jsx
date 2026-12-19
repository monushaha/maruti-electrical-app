import React, { useEffect, useState, useCallback } from 'react';
import { Download } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { formatINR, formatDateTime, exportToCSV, getErrorMessage } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { StockBadge } from '../../components/StatusBadge';

export default function ReportsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const today = new Date().toISOString().slice(0, 10);
  const monthStart = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10);

  const [tab, setTab] = useState('sales');
  const [mode, setMode] = useState('daily');
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(today);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      if (tab === 'sales') {
        const res = await api.get('/reports/sales', { params: { mode, from, to } });
        setData(res.data);
      } else if (tab === 'gst') {
        const res = await api.get('/reports/gst', { params: { from, to } });
        setData(res.data);
      } else if (tab === 'stock') {
        const res = await api.get('/reports/stock');
        setData(res.data);
      } else if (tab === 'profit') {
        const res = await api.get('/reports/profit', { params: { from, to } });
        setData(res.data);
      } else if (tab === 'audit') {
        const res = await api.get('/reports/audit-logs');
        setData(res.data);
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [tab, mode, from, to]);

  useEffect(() => { load(); }, [load]);

  const handleExport = () => {
    if (!data) return;
    if (tab === 'sales') {
      exportToCSV(`sales-${mode}-${from}-to-${to}.csv`, ['Period', 'Invoices', 'Taxable', 'GST', 'Discount', 'Sales', 'Collected', 'Due'],
        (data.rows || []).map((r) => [r.period, r.invoices, r.taxable, r.gst, r.discount, r.sales, r.collected, r.due]));
    } else if (tab === 'gst') {
      exportToCSV(`gst-hsn-summary-${from}-to-${to}.csv`, ['HSN', 'GST %', 'Qty', 'Taxable', 'CGST', 'SGST', 'IGST', 'Total'],
        (data.byHsn || []).map((r) => [r.hsnCode, r.gstRate, r.qty, r.taxable, r.cgst, r.sgst, r.igst, r.total]));
    } else if (tab === 'stock') {
      exportToCSV(`stock-report-${today}.csv`, ['SKU', 'Name', 'Category', 'Qty', 'Unit', 'Sold', 'Selling Price', 'Retail Value', 'Status'],
        (data.rows || []).map((r) => [r.sku, r.name, r.category, r.stockQty, r.unit, r.totalSold, r.sellingPrice, r.stockValueRetail, r.status]));
    } else if (tab === 'profit') {
      exportToCSV(`profit-report-${from}-to-${to}.csv`, ['SKU', 'Name', 'Category', 'Qty Sold', 'Revenue', 'Cost', 'Profit'],
        (data.rows || []).map((r) => [r.sku, r.name, r.category, r.qtySold, r.revenue, r.cost, r.profit]));
    }
    toast.success('CSV exported!');
  };

  const tabs = [
    { id: 'sales', label: 'Sales Report' },
    { id: 'gst', label: 'GST Summary (Filing)' },
    { id: 'stock', label: 'Stock Report' },
    ...(isAdmin ? [{ id: 'profit', label: 'Profit Report' }, { id: 'audit', label: 'Audit Log' }] : []),
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Reports &amp; GST Filing</h1>
          <p className="text-xs text-slate-500">Exportable CSV reports powered by live invoice &amp; inventory data</p>
        </div>
        {tab !== 'audit' && (
          <button type="button" onClick={handleExport} className="btn-secondary text-xs">
            <Download className="h-4 w-4" /> Export CSV / Excel
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1 border-b border-slate-200">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => { setTab(t.id); setData(null); }}
            className={`border-b-2 px-4 py-2 text-xs sm:text-sm font-semibold ${tab === t.id ? 'border-brand-500 text-brand-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Date Range Filters */}
      {(tab === 'sales' || tab === 'gst' || tab === 'profit') && (
        <div className="card flex flex-wrap items-center gap-3 p-4 text-xs">
          {tab === 'sales' && (
            <select className="input-field !w-36" value={mode} onChange={(e) => setMode(e.target.value)}>
              <option value="daily">Daily</option>
              <option value="monthly">Monthly</option>
            </select>
          )}
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-500">From</span>
            <input type="date" className="input-field !w-40" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-500">To</span>
            <input type="date" className="input-field !w-40" value={to} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
      )}

      {loading && <div className="card p-10 text-center text-sm text-slate-400">Loading report...</div>}

      {/* Sales Table */}
      {!loading && tab === 'sales' && data?.rows && (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Period</th>
                <th className="px-3 py-3 text-center">Bills</th>
                <th className="px-3 py-3 text-right">Taxable</th>
                <th className="px-3 py-3 text-right">GST</th>
                <th className="px-3 py-3 text-right">Discount</th>
                <th className="px-3 py-3 text-right">Grand Total</th>
                <th className="px-3 py-3 text-right">Collected</th>
                <th className="px-4 py-3 text-right">Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.rows.length === 0 ? (
                <tr><td colSpan={8} className="py-8 text-center text-slate-400">No sales in selected period.</td></tr>
              ) : data.rows.map((r) => (
                <tr key={r.period}>
                  <td className="px-4 py-2.5 font-mono font-semibold">{r.period}</td>
                  <td className="px-3 py-2.5 text-center">{r.invoices}</td>
                  <td className="px-3 py-2.5 text-right">{formatINR(r.taxable)}</td>
                  <td className="px-3 py-2.5 text-right">{formatINR(r.gst)}</td>
                  <td className="px-3 py-2.5 text-right text-emerald-700">{formatINR(r.discount)}</td>
                  <td className="px-3 py-2.5 text-right font-bold">{formatINR(r.sales)}</td>
                  <td className="px-3 py-2.5 text-right text-emerald-700">{formatINR(r.collected)}</td>
                  <td className="px-4 py-2.5 text-right text-rose-600 font-semibold">{formatINR(r.due)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* GST Summary */}
      {!loading && tab === 'gst' && data?.totals && (
        <div className="space-y-5">
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            {[
              ['Taxable Value', data.totals.taxable],
              ['CGST', data.totals.cgst],
              ['SGST', data.totals.sgst],
              ['IGST', data.totals.igst],
              ['Total GST Liability', data.totals.totalGst],
            ].map(([label, val]) => (
              <div key={label} className="card p-4">
                <div className="text-slate-500">{label}</div>
                <div className="mt-1 text-lg font-extrabold text-slate-900">{formatINR(val)}</div>
              </div>
            ))}
          </div>

          <div className="card overflow-x-auto">
            <div className="border-b border-slate-100 px-4 py-3 text-sm font-bold">Rate-wise GST Breakup</div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">GST Rate</th>
                  <th className="px-3 py-2.5 text-right">Taxable</th>
                  <th className="px-3 py-2.5 text-right">CGST</th>
                  <th className="px-3 py-2.5 text-right">SGST</th>
                  <th className="px-3 py-2.5 text-right">IGST</th>
                  <th className="px-4 py-2.5 text-right">Gross Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data.byRate || []).map((r) => (
                  <tr key={r.gstRate}>
                    <td className="px-4 py-2.5 font-bold">{r.gstRate}%</td>
                    <td className="px-3 py-2.5 text-right">{formatINR(r.taxable)}</td>
                    <td className="px-3 py-2.5 text-right">{formatINR(r.cgst)}</td>
                    <td className="px-3 py-2.5 text-right">{formatINR(r.sgst)}</td>
                    <td className="px-3 py-2.5 text-right">{formatINR(r.igst)}</td>
                    <td className="px-4 py-2.5 text-right font-bold">{formatINR(r.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card overflow-x-auto">
            <div className="border-b border-slate-100 px-4 py-3 text-sm font-bold">HSN-wise Summary (GSTR-1 Table 12)</div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">HSN Code</th>
                  <th className="px-3 py-2.5 text-center">Rate</th>
                  <th className="px-3 py-2.5 text-center">Qty</th>
                  <th className="px-3 py-2.5 text-right">Taxable</th>
                  <th className="px-3 py-2.5 text-right">CGST</th>
                  <th className="px-3 py-2.5 text-right">SGST</th>
                  <th className="px-3 py-2.5 text-right">IGST</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data.byHsn || []).map((r) => (
                  <tr key={`${r.hsnCode}_${r.gstRate}`}>
                    <td className="px-4 py-2.5 font-mono font-bold">{r.hsnCode}</td>
                    <td className="px-3 py-2.5 text-center">{r.gstRate}%</td>
                    <td className="px-3 py-2.5 text-center">{r.qty}</td>
                    <td className="px-3 py-2.5 text-right">{formatINR(r.taxable)}</td>
                    <td className="px-3 py-2.5 text-right">{formatINR(r.cgst)}</td>
                    <td className="px-3 py-2.5 text-right">{formatINR(r.sgst)}</td>
                    <td className="px-3 py-2.5 text-right">{formatINR(r.igst)}</td>
                    <td className="px-4 py-2.5 text-right font-bold">{formatINR(r.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Stock Report */}
      {!loading && tab === 'stock' && data?.totals && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div className="card p-4"><div className="text-slate-500">Total Active SKUs</div><div className="mt-1 text-xl font-extrabold">{data.totals.totalItems}</div></div>
            {isAdmin && <div className="card p-4"><div className="text-slate-500">Inventory Cost Value</div><div className="mt-1 text-xl font-extrabold text-slate-900">{formatINR(data.totals.stockValueCost)}</div></div>}
            <div className="card p-4"><div className="text-slate-500">Inventory Retail Value</div><div className="mt-1 text-xl font-extrabold text-emerald-700">{formatINR(data.totals.stockValueRetail)}</div></div>
          </div>
          <div className="card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">SKU / Item</th>
                  <th className="px-3 py-2.5">Category</th>
                  <th className="px-3 py-2.5 text-center">Remaining</th>
                  <th className="px-3 py-2.5 text-center">Sold</th>
                  {isAdmin && <th className="px-3 py-2.5 text-right">Cost Value</th>}
                  <th className="px-3 py-2.5 text-right">Retail Value</th>
                  <th className="px-4 py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data.rows || []).map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2.5"><div className="font-semibold">{r.name}</div><div className="text-[10px] text-slate-400">{r.sku}</div></td>
                    <td className="px-3 py-2.5 text-slate-600">{r.category}</td>
                    <td className="px-3 py-2.5 text-center font-bold">{r.stockQty} {r.unit}</td>
                    <td className="px-3 py-2.5 text-center">{r.totalSold}</td>
                    {isAdmin && <td className="px-3 py-2.5 text-right">{formatINR(r.stockValueCost)}</td>}
                    <td className="px-3 py-2.5 text-right font-semibold">{formatINR(r.stockValueRetail)}</td>
                    <td className="px-4 py-2.5"><StockBadge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Profit Report (ADMIN only) */}
      {!loading && tab === 'profit' && isAdmin && data?.totals && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="card p-4"><div className="text-slate-500">Taxable Revenue</div><div className="mt-1 text-lg font-extrabold">{formatINR(data.totals.totalRevenue)}</div></div>
            <div className="card p-4"><div className="text-slate-500">Purchase Cost</div><div className="mt-1 text-lg font-extrabold text-slate-700">{formatINR(data.totals.totalCost)}</div></div>
            <div className="card p-4"><div className="text-slate-500">Gross Profit</div><div className="mt-1 text-lg font-extrabold text-emerald-700">{formatINR(data.totals.totalProfit)}</div></div>
            <div className="card p-4"><div className="text-slate-500">Profit Margin</div><div className="mt-1 text-lg font-extrabold text-brand-600">{data.totals.marginPercent}%</div></div>
          </div>
          <div className="card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Product</th>
                  <th className="px-3 py-2.5 text-center">Qty Sold</th>
                  <th className="px-3 py-2.5 text-right">Revenue</th>
                  <th className="px-3 py-2.5 text-right">Cost</th>
                  <th className="px-4 py-2.5 text-right">Profit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(data.rows || []).map((r) => (
                  <tr key={r.productId}>
                    <td className="px-4 py-2.5 font-semibold">{r.name} <span className="text-slate-400 font-normal">({r.sku})</span></td>
                    <td className="px-3 py-2.5 text-center">{r.qtySold}</td>
                    <td className="px-3 py-2.5 text-right">{formatINR(r.revenue)}</td>
                    <td className="px-3 py-2.5 text-right text-slate-500">{formatINR(r.cost)}</td>
                    <td className={`px-4 py-2.5 text-right font-bold ${r.profit >= 0 ? 'text-emerald-700' : 'text-rose-600'}`}>{formatINR(r.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Audit Log (ADMIN only) */}
      {!loading && tab === 'audit' && isAdmin && data?.logs && (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-2.5">Time</th>
                <th className="px-3 py-2.5">User</th>
                <th className="px-3 py-2.5">Action</th>
                <th className="px-3 py-2.5">Entity</th>
                <th className="px-4 py-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.logs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2 whitespace-nowrap text-slate-500">{formatDateTime(l.createdAt)}</td>
                  <td className="px-3 py-2 font-semibold">{l.user?.name || 'System'} <span className="text-[10px] text-slate-400">({l.user?.role || '-'})</span></td>
                  <td className="px-3 py-2 font-mono text-[11px] font-bold text-slate-700">{l.action}</td>
                  <td className="px-3 py-2 text-slate-600">{l.entity} #{l.entityId}</td>
                  <td className="px-4 py-2 font-mono text-[10px] text-slate-500">{l.details || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
