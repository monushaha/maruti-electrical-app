import React, { useEffect, useState } from 'react';
import { Eye, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { formatINR, formatDate, getErrorMessage } from '../../utils/api';
import { InvoiceStatusBadge } from '../../components/StatusBadge';
import PrintableInvoice from '../../components/PrintableInvoice';

export default function MyInvoicesPage() {
  const [tab, setTab] = useState('invoices');
  const [invoices, setInvoices] = useState([]);
  const [totalDue, setTotalDue] = useState(0);
  const [shop, setShop] = useState(null);
  const [warranties, setWarranties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewing, setViewing] = useState(null);

  useEffect(() => {
    Promise.all([api.get('/invoices/my'), api.get('/customers/my-history')])
      .then(([invRes, histRes]) => {
        setInvoices(invRes.data.invoices);
        setTotalDue(invRes.data.totalDue);
        setShop(invRes.data.shop);
        setWarranties(histRes.data.warranties || []);
      })
      .catch((err) => toast.error(getErrorMessage(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-10 text-center text-sm text-slate-400">Loading your invoices...</div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">My Invoices &amp; Warranty</h1>
          <p className="text-xs text-slate-500">Download or print your GST invoices and track item warranties</p>
        </div>
        <div className={`rounded-2xl border px-4 py-2 text-right text-xs ${totalDue > 0 ? 'border-rose-200 bg-rose-50 text-rose-700' : 'border-emerald-200 bg-emerald-50 text-emerald-700'}`}>
          <div className="font-semibold">Pending Balance Due</div>
          <div className="text-lg font-extrabold">{formatINR(totalDue)}</div>
        </div>
      </div>

      <div className="flex gap-2 border-b border-slate-200">
        <button type="button" onClick={() => setTab('invoices')} className={`border-b-2 px-4 py-2 text-sm font-semibold ${tab === 'invoices' ? 'border-brand-500 text-brand-600' : 'border-transparent text-slate-500'}`}>
          Invoices ({invoices.length})
        </button>
        <button type="button" onClick={() => setTab('warranty')} className={`flex items-center gap-1.5 border-b-2 px-4 py-2 text-sm font-semibold ${tab === 'warranty' ? 'border-brand-500 text-brand-600' : 'border-transparent text-slate-500'}`}>
          <ShieldCheck className="h-4 w-4" /> Warranty &amp; Purchase History
        </button>
      </div>

      {tab === 'invoices' ? (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Invoice No.</th>
                <th className="px-3 py-3">Date</th>
                <th className="px-3 py-3 text-right">Total</th>
                <th className="px-3 py-3 text-right">Paid</th>
                <th className="px-3 py-3 text-right">Due</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-4 py-3 text-right">Download / Print</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {invoices.length === 0 ? (
                <tr><td colSpan={7} className="py-10 text-center text-slate-400">No invoices yet.</td></tr>
              ) : invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="px-4 py-3 font-mono font-bold text-slate-900">{inv.invoiceNo}</td>
                  <td className="px-3 py-3 text-slate-500">{formatDate(inv.date)}</td>
                  <td className="px-3 py-3 text-right font-bold">{formatINR(inv.grandTotal)}</td>
                  <td className="px-3 py-3 text-right text-emerald-700">{formatINR(inv.paidAmount)}</td>
                  <td className="px-3 py-3 text-right font-bold text-rose-600">{inv.dueAmount > 0 ? formatINR(inv.dueAmount) : '-'}</td>
                  <td className="px-3 py-3"><InvoiceStatusBadge status={inv.status} /></td>
                  <td className="px-4 py-3 text-right">
                    <button type="button" onClick={() => setViewing(inv)} className="btn-secondary !px-3 !py-1.5 text-xs">
                      <Eye className="h-3.5 w-3.5" /> View / Print
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Item Purchased</th>
                <th className="px-3 py-3">Invoice</th>
                <th className="px-3 py-3">Purchase Date</th>
                <th className="px-3 py-3 text-center">Qty</th>
                <th className="px-4 py-3">Warranty Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {warranties.length === 0 ? (
                <tr><td colSpan={5} className="py-10 text-center text-slate-400">No items purchased yet.</td></tr>
              ) : warranties.map((w, idx) => (
                <tr key={idx}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{w.productName}</td>
                  <td className="px-3 py-3 font-mono text-slate-600">{w.invoiceNo}</td>
                  <td className="px-3 py-3 text-slate-500">{formatDate(w.purchaseDate)}</td>
                  <td className="px-3 py-3 text-center">{w.qty}</td>
                  <td className="px-4 py-3">
                    {w.warrantyMonths > 0 ? (
                      <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${w.isUnderWarranty ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                        <ShieldCheck className="h-3 w-3" />
                        {w.isUnderWarranty ? `Valid till ${formatDate(w.warrantyExpiry)}` : `Expired (${formatDate(w.warrantyExpiry)})`}
                      </span>
                    ) : (
                      <span className="text-slate-400">No warranty</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {viewing && <PrintableInvoice invoice={viewing} shop={shop} onClose={() => setViewing(null)} />}
    </div>
  );
}
