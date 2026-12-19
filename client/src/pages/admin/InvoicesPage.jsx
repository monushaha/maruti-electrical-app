import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, Eye, Wallet, Ban, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { formatINR, formatDate, getErrorMessage } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { InvoiceStatusBadge } from '../../components/StatusBadge';
import PrintableInvoice from '../../components/PrintableInvoice';
import Modal from '../../components/Modal';

export default function InvoicesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';

  const [invoices, setInvoices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const [viewing, setViewing] = useState(null); // { invoice, shop }
  const [payModal, setPayModal] = useState(null);
  const [payForm, setPayForm] = useState({ amount: '', mode: 'UPI', notes: '' });
  const [cancelModal, setCancelModal] = useState(null);
  const [cancelReason, setCancelReason] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/invoices', {
        params: { search, status, from: from || undefined, to: to || undefined },
      });
      setInvoices(data.invoices);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, status, from, to]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const openInvoice = async (id) => {
    try {
      const { data } = await api.get(`/invoices/${id}`);
      setViewing(data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/invoices/${payModal.id}/payments`, {
        amount: Number(payForm.amount),
        mode: payForm.mode,
        notes: payForm.notes || undefined,
      });
      toast.success('Payment recorded!');
      setPayModal(null);
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleCancel = async (e) => {
    e.preventDefault();
    try {
      await api.post(`/invoices/${cancelModal.id}/cancel`, { reason: cancelReason || 'Cancelled by admin' });
      toast.success(`Invoice ${cancelModal.invoiceNo} cancelled & stock restored`);
      setCancelModal(null);
      setCancelReason('');
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Invoices</h1>
          <p className="text-xs text-slate-500">View, reprint, collect pending dues, or cancel invoices</p>
        </div>
        <Link to="/admin/billing" className="btn-primary text-xs"><Plus className="h-4 w-4" /> New Invoice</Link>
      </div>

      {/* Filters */}
      <div className="card grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 p-4 text-xs">
        <div className="relative lg:col-span-2">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input className="input-field pl-9" placeholder="Search invoice no., customer name or phone..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input-field" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="ALL">All Statuses</option>
          <option value="PAID">Paid</option>
          <option value="PARTIAL">Partial</option>
          <option value="DUE">Due (Credit)</option>
          <option value="CANCELLED">Cancelled</option>
        </select>
        <input type="date" className="input-field" value={from} onChange={(e) => setFrom(e.target.value)} />
        <input type="date" className="input-field" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Invoice No.</th>
                <th className="px-3 py-3">Date</th>
                <th className="px-3 py-3">Customer</th>
                <th className="px-3 py-3 text-right">Total</th>
                <th className="px-3 py-3 text-right">Paid</th>
                <th className="px-3 py-3 text-right">Due</th>
                <th className="px-3 py-3">Mode</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={9} className="py-10 text-center text-slate-400">Loading invoices...</td></tr>
              ) : invoices.length === 0 ? (
                <tr><td colSpan={9} className="py-10 text-center text-slate-400">No invoices found.</td></tr>
              ) : (
                invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono font-bold text-slate-900">{inv.invoiceNo}</td>
                    <td className="px-3 py-3 text-slate-500 whitespace-nowrap">{formatDate(inv.date)}</td>
                    <td className="px-3 py-3">
                      <div className="font-semibold text-slate-800">{inv.customer?.name}</div>
                      <div className="text-[11px] text-slate-400">{inv.customer?.phone}</div>
                    </td>
                    <td className="px-3 py-3 text-right font-bold text-slate-900">{formatINR(inv.grandTotal)}</td>
                    <td className="px-3 py-3 text-right text-emerald-700 font-semibold">{formatINR(inv.paidAmount)}</td>
                    <td className="px-3 py-3 text-right font-bold text-rose-600">{inv.dueAmount > 0 ? formatINR(inv.dueAmount) : '-'}</td>
                    <td className="px-3 py-3 font-medium text-slate-600">{inv.paymentMode}</td>
                    <td className="px-3 py-3"><InvoiceStatusBadge status={inv.status} /></td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button type="button" onClick={() => openInvoice(inv.id)} title="View / Print / PDF / WhatsApp" className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-100">
                          <Eye className="h-4 w-4" />
                        </button>
                        {inv.dueAmount > 0 && inv.status !== 'CANCELLED' && (
                          <button
                            type="button"
                            onClick={() => { setPayModal(inv); setPayForm({ amount: String(inv.dueAmount), mode: 'UPI', notes: '' }); }}
                            title="Record Due Payment"
                            className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
                          >
                            <Wallet className="h-4 w-4" />
                          </button>
                        )}
                        {isAdmin && inv.status !== 'CANCELLED' && (
                          <button
                            type="button"
                            onClick={() => setCancelModal(inv)}
                            title="Cancel Invoice & Restore Stock"
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Ban className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Printable Invoice View */}
      {viewing && (
        <PrintableInvoice invoice={viewing.invoice} shop={viewing.shop} onClose={() => setViewing(null)} />
      )}

      {/* Record Due Payment Modal */}
      <Modal
        open={!!payModal}
        onClose={() => setPayModal(null)}
        title="Record Due Payment"
        subtitle={payModal ? `${payModal.invoiceNo} · Pending Due: ${formatINR(payModal.dueAmount)}` : ''}
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleRecordPayment} className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Amount Received (₹) *</label>
            <input type="number" step="0.01" min="0.01" max={payModal?.dueAmount} className="input-field font-bold" value={payForm.amount} onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })} required />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Payment Mode</label>
            <select className="input-field" value={payForm.mode} onChange={(e) => setPayForm({ ...payForm, mode: e.target.value })}>
              <option value="UPI">UPI</option>
              <option value="CASH">Cash</option>
              <option value="CARD">Card</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Reference / Notes</label>
            <input className="input-field" value={payForm.notes} onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })} placeholder="UPI ref / remarks" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPayModal(null)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Payment</button>
          </div>
        </form>
      </Modal>

      {/* Cancel Invoice Modal (ADMIN) */}
      <Modal
        open={!!cancelModal}
        onClose={() => setCancelModal(null)}
        title="Cancel Invoice & Restore Stock"
        subtitle={cancelModal ? `${cancelModal.invoiceNo} · ${formatINR(cancelModal.grandTotal)}` : ''}
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleCancel} className="space-y-3 text-xs">
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-amber-800">
            Cancelling will automatically <strong>restore item stock</strong>, decrement total sold, log a RETURN stock movement, and remove pending dues.
          </p>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Reason for cancellation *</label>
            <input className="input-field" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} required placeholder="e.g. Wrong item billed / Customer returned" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setCancelModal(null)} className="btn-secondary">Keep Invoice</button>
            <button type="submit" className="rounded-lg bg-rose-600 px-4 py-2 font-semibold text-white hover:bg-rose-700">Confirm Cancel</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
