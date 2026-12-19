import React, { useEffect, useState, useCallback } from 'react';
import { Search, UserPlus, Eye } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { formatINR, formatDate, INDIAN_STATES, getErrorMessage } from '../../utils/api';
import { InvoiceStatusBadge } from '../../components/StatusBadge';
import Modal from '../../components/Modal';

export default function CustomersPage() {
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [onlyDue, setOnlyDue] = useState(false);

  const [detail, setDetail] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', state: 'Maharashtra', gstin: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/customers', { params: { search, onlyDue } });
      setCustomers(data.customers);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, onlyDue]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const openDetail = async (id) => {
    try {
      const { data } = await api.get(`/customers/${id}`);
      setDetail(data.customer);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await api.post('/customers', form);
      toast.success('Customer saved');
      setAddOpen(false);
      setForm({ name: '', phone: '', email: '', address: '', state: 'Maharashtra', gstin: '' });
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const totalPending = customers.reduce((s, c) => s + (c.totalDue || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Customers &amp; Dues</h1>
          <p className="text-xs text-slate-500">
            Total Outstanding Credit (Udhaar): <strong className="text-rose-600">{formatINR(totalPending)}</strong>
          </p>
        </div>
        <button type="button" onClick={() => setAddOpen(true)} className="btn-primary text-xs">
          <UserPlus className="h-4 w-4" /> Add Customer
        </button>
      </div>

      <div className="card flex flex-wrap items-center gap-3 p-4 text-xs">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input className="input-field pl-9" placeholder="Search name, phone or GSTIN..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <label className="inline-flex cursor-pointer items-center gap-2 font-semibold text-slate-700">
          <input type="checkbox" checked={onlyDue} onChange={(e) => setOnlyDue(e.target.checked)} className="rounded text-brand-500" />
          Show only pending dues
        </label>
      </div>

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-600">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-3 py-3">Phone</th>
                <th className="px-3 py-3">State / GSTIN</th>
                <th className="px-3 py-3 text-center">Invoices</th>
                <th className="px-3 py-3 text-right">Pending Due</th>
                <th className="px-4 py-3 text-right">History</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="py-10 text-center text-slate-400">Loading customers...</td></tr>
              ) : customers.length === 0 ? (
                <tr><td colSpan={6} className="py-10 text-center text-slate-400">No customers found.</td></tr>
              ) : (
                customers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3">
                      <div className="font-bold text-slate-900">{c.name}</div>
                      <div className="text-[11px] text-slate-400">{c.address || '-'}</div>
                    </td>
                    <td className="px-3 py-3 font-mono">{c.phone}</td>
                    <td className="px-3 py-3">
                      <div>{c.state}</div>
                      {c.gstin && <div className="font-mono text-[10px] text-slate-500">{c.gstin}</div>}
                    </td>
                    <td className="px-3 py-3 text-center font-semibold">{c._count?.invoices || 0}</td>
                    <td className={`px-3 py-3 text-right font-bold ${c.totalDue > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {c.totalDue > 0 ? formatINR(c.totalDue) : '₹0'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button type="button" onClick={() => openDetail(c.id)} className="btn-secondary !px-3 !py-1 text-xs">
                        <Eye className="h-3.5 w-3.5" /> View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Purchase History Modal */}
      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail?.name || 'Customer History'}
        subtitle={detail ? `${detail.phone} · ${detail.state}${detail.gstin ? ` · GSTIN: ${detail.gstin}` : ''}` : ''}
        maxWidth="max-w-2xl"
      >
        {detail && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-slate-50 p-3 border border-slate-200">
                <div className="text-slate-500">Total Purchased</div>
                <div className="text-lg font-extrabold text-slate-900">{formatINR(detail.totalSpent)}</div>
              </div>
              <div className="rounded-xl bg-rose-50 p-3 border border-rose-200">
                <div className="text-rose-600">Outstanding Due</div>
                <div className="text-lg font-extrabold text-rose-700">{formatINR(detail.totalDue)}</div>
              </div>
            </div>

            <div>
              <h4 className="mb-2 font-bold text-slate-800">Purchase History ({detail.invoices?.length || 0} invoices)</h4>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-[10px] font-bold uppercase text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Invoice</th>
                      <th className="px-3 py-2">Date</th>
                      <th className="px-3 py-2 text-right">Total</th>
                      <th className="px-3 py-2 text-right">Due</th>
                      <th className="px-3 py-2">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(detail.invoices || []).map((inv) => (
                      <tr key={inv.id}>
                        <td className="px-3 py-2 font-mono font-semibold">{inv.invoiceNo}</td>
                        <td className="px-3 py-2 text-slate-500">{formatDate(inv.date)}</td>
                        <td className="px-3 py-2 text-right font-bold">{formatINR(inv.grandTotal)}</td>
                        <td className="px-3 py-2 text-right text-rose-600 font-semibold">{inv.dueAmount > 0 ? formatINR(inv.dueAmount) : '-'}</td>
                        <td className="px-3 py-2"><InvoiceStatusBadge status={inv.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Customer Modal */}
      <Modal open={addOpen} onClose={() => setAddOpen(false)} title="Add Customer">
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold">Full Name *</label>
              <input className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div>
              <label className="mb-1 block font-semibold">Phone (10 digits) *</label>
              <input className="input-field" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-semibold">Email</label>
            <input type="email" className="input-field" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-semibold">Address</label>
            <input className="input-field" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold">State</label>
              <select className="input-field" value={form.state} onChange={(e) => setForm({ ...form, state: e.target.value })}>
                {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold">GSTIN (optional)</label>
              <input className="input-field uppercase" value={form.gstin} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setAddOpen(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save Customer</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
