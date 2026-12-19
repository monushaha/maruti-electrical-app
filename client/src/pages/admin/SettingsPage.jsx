import React, { useEffect, useState } from 'react';
import { Save, Database, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { INDIAN_STATES, getErrorMessage, TOKEN_KEY } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import Modal from '../../components/Modal';

export default function SettingsPage() {
  const { setShopSettings } = useAuth();
  const [form, setForm] = useState(null);
  const [staff, setStaff] = useState([]);
  const [saving, setSaving] = useState(false);

  const [staffModal, setStaffModal] = useState(false);
  const [staffForm, setStaffForm] = useState({ name: '', phone: '', email: '', password: '', role: 'STAFF' });

  useEffect(() => {
    api.get('/settings').then((r) => setForm(r.data.settings)).catch((e) => toast.error(getErrorMessage(e)));
    api.get('/auth/staff').then((r) => setStaff(r.data.staff)).catch(() => {});
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put('/settings', form);
      setForm(data.settings);
      setShopSettings(data.settings);
      toast.success('Shop settings updated!');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAddStaff = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/auth/staff', staffForm);
      setStaff((prev) => [...prev, data.staff]);
      setStaffModal(false);
      setStaffForm({ name: '', phone: '', email: '', password: '', role: 'STAFF' });
      toast.success('Staff account created!');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const toggleStaff = async (s) => {
    try {
      const { data } = await api.patch(`/auth/staff/${s.id}`, { isActive: !s.isActive });
      setStaff((prev) => prev.map((x) => (x.id === s.id ? data.staff : x)));
      toast.success(`Updated ${s.name}`);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleBackupDownload = async () => {
    try {
      const token = localStorage.getItem(TOKEN_KEY);
      const res = await fetch('/api/reports/backup', { headers: { Authorization: `Bearer ${token}` } });
      if (!res.ok) throw new Error('Backup failed');
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `maruti-electrical-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success('Database backup downloaded!');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (!form) return <div className="p-10 text-center text-sm text-slate-400">Loading settings...</div>;

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Shop Settings &amp; Backup</h1>
          <p className="text-xs text-slate-500">Configure GST invoicing details, staff logins, and download database backups</p>
        </div>
        <button type="button" onClick={handleBackupDownload} className="btn-dark text-xs">
          <Database className="h-4 w-4 text-emerald-400" /> Download DB Backup (JSON)
        </button>
      </div>

      <form onSubmit={handleSave} className="card space-y-4 p-6 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Shop Name</label>
            <input className="input-field" value={form.shopName || ''} onChange={(e) => setForm({ ...form, shopName: e.target.value })} required />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Tagline</label>
            <input className="input-field" value={form.tagline || ''} onChange={(e) => setForm({ ...form, tagline: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Phone</label>
            <input className="input-field" value={form.phone || ''} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Email</label>
            <input className="input-field" value={form.email || ''} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block font-semibold text-slate-700">Shop Address</label>
            <input className="input-field" value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Home State (for CGST/SGST vs IGST)</label>
            <select className="input-field" value={form.state || 'Maharashtra'} onChange={(e) => setForm({ ...form, state: e.target.value })}>
              {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Shop GSTIN</label>
            <input className="input-field uppercase" value={form.gstin || ''} onChange={(e) => setForm({ ...form, gstin: e.target.value.toUpperCase() })} />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Invoice Prefix</label>
            <input className="input-field uppercase" value={form.invoicePrefix || 'INV'} onChange={(e) => setForm({ ...form, invoicePrefix: e.target.value.toUpperCase() })} />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Default GST Rate (%)</label>
            <select className="input-field" value={form.defaultGst ?? 18} onChange={(e) => setForm({ ...form, defaultGst: Number(e.target.value) })}>
              {[0, 5, 12, 18, 28].map((r) => <option key={r} value={r}>{r}%</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Default Low-Stock Threshold</label>
            <input type="number" className="input-field" value={form.lowStockThreshold ?? 5} onChange={(e) => setForm({ ...form, lowStockThreshold: Number(e.target.value) })} />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">UPI ID</label>
            <input className="input-field" value={form.upiId || ''} onChange={(e) => setForm({ ...form, upiId: e.target.value })} />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block font-semibold text-slate-700">Logo Image URL (optional)</label>
            <input className="input-field" value={form.logoUrl || ''} onChange={(e) => setForm({ ...form, logoUrl: e.target.value })} placeholder="https://..." />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block font-semibold text-slate-700">Invoice Terms &amp; Conditions</label>
            <textarea rows={4} className="input-field" value={form.terms || ''} onChange={(e) => setForm({ ...form, terms: e.target.value })} />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="btn-primary">
            <Save className="h-4 w-4" /> {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Staff Accounts */}
      <div className="card p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-slate-900">Staff &amp; Admin Accounts</h2>
            <p className="text-xs text-slate-500">Staff cannot delete/cancel invoices, view profit reports, or change settings</p>
          </div>
          <button type="button" onClick={() => setStaffModal(true)} className="btn-primary text-xs">
            <UserPlus className="h-4 w-4" /> Add Staff
          </button>
        </div>

        <div className="divide-y divide-slate-100 text-xs">
          {staff.map((s) => (
            <div key={s.id} className="flex items-center justify-between py-3">
              <div>
                <div className="font-bold text-slate-900">{s.name} <span className="ml-1.5 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">{s.role}</span></div>
                <div className="text-slate-500">{s.phone} {s.email ? `· ${s.email}` : ''}</div>
              </div>
              <button
                type="button"
                onClick={() => toggleStaff(s)}
                className={`rounded-full px-3 py-1 text-[11px] font-bold ${s.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}`}
              >
                {s.isActive ? 'Active' : 'Disabled'}
              </button>
            </div>
          ))}
        </div>
      </div>

      <Modal open={staffModal} onClose={() => setStaffModal(false)} title="Create Staff Account" maxWidth="max-w-sm">
        <form onSubmit={handleAddStaff} className="space-y-3 text-xs">
          <input className="input-field" placeholder="Full Name *" value={staffForm.name} onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })} required />
          <input className="input-field" placeholder="10-digit Phone *" value={staffForm.phone} onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })} required />
          <input className="input-field" type="email" placeholder="Email (optional)" value={staffForm.email} onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })} />
          <input className="input-field" type="password" placeholder="Password (min 6 chars) *" minLength={6} value={staffForm.password} onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })} required />
          <select className="input-field" value={staffForm.role} onChange={(e) => setStaffForm({ ...staffForm, role: e.target.value })}>
            <option value="STAFF">STAFF (Billing &amp; Inventory only)</option>
            <option value="ADMIN">ADMIN (Full Access)</option>
          </select>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setStaffModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Create Account</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
