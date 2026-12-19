import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, PackagePlus, Edit3, Trash2, History, ArrowUpDown } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { formatINR, formatDateTime, getErrorMessage } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { StockBadge } from '../../components/StatusBadge';
import Modal from '../../components/Modal';

const EMPTY_PRODUCT = {
  name: '', sku: '', categoryId: '', brand: 'Generic', unit: 'pcs',
  purchasePrice: '', sellingPrice: '', gstRate: 18, hsnCode: '8536',
  stockQty: '', minStockAlert: 5, warrantyMonths: 0,
};

export default function ProductsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const [searchParams] = useSearchParams();

  const [tab, setTab] = useState('products'); // 'products' | 'movements'
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [movements, setMovements] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [statusFilter, setStatusFilter] = useState(searchParams.get('status') || 'ALL');
  const [sortBy, setSortBy] = useState('name');
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);

  // Add/Edit Product Modal
  const [editModal, setEditModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_PRODUCT);
  const [saving, setSaving] = useState(false);

  // Add Stock Modal
  const [stockModal, setStockModal] = useState(null); // product obj
  const [stockForm, setStockForm] = useState({ type: 'PURCHASE', qty: '', referenceId: '', notes: '', purchasePrice: '' });

  // Quick Add Category Modal
  const [catName, setCatName] = useState('');
  const [catModal, setCatModal] = useState(false);

  const loadCategories = useCallback(async () => {
    const { data } = await api.get('/products/categories');
    setCategories(data.categories);
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/products', {
        params: { search, categoryId: categoryId || undefined, status: statusFilter, sortBy, sortDir, page, limit: 15 },
      });
      setProducts(data.products);
      setPagination(data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, categoryId, statusFilter, sortBy, sortDir, page]);

  const loadMovements = useCallback(async () => {
    try {
      const { data } = await api.get('/products/stock-movements', { params: { limit: 100 } });
      setMovements(data.movements);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  }, []);

  useEffect(() => { loadCategories(); }, [loadCategories]);
  useEffect(() => { if (tab === 'products') loadProducts(); else loadMovements(); }, [tab, loadProducts, loadMovements]);

  const toggleSort = (field) => {
    if (sortBy === field) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else { setSortBy(field); setSortDir('asc'); }
  };

  const openAdd = () => {
    setEditingId(null);
    setForm({ ...EMPTY_PRODUCT, categoryId: categories[0]?.id || '' });
    setEditModal(true);
  };

  const openEdit = (p) => {
    setEditingId(p.id);
    setForm({
      name: p.name, sku: p.sku, categoryId: p.categoryId, brand: p.brand, unit: p.unit,
      purchasePrice: p.purchasePrice ?? '', sellingPrice: p.sellingPrice, gstRate: p.gstRate,
      hsnCode: p.hsnCode, stockQty: p.stockQty, minStockAlert: p.minStockAlert, warrantyMonths: p.warrantyMonths || 0,
    });
    setEditModal(true);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...form,
        categoryId: Number(form.categoryId),
        purchasePrice: Number(form.purchasePrice) || 0,
        sellingPrice: Number(form.sellingPrice),
        gstRate: Number(form.gstRate),
        stockQty: Number(form.stockQty) || 0,
        minStockAlert: Number(form.minStockAlert) || 0,
        warrantyMonths: Number(form.warrantyMonths) || 0,
        sku: form.sku || undefined,
      };
      if (editingId) {
        await api.put(`/products/${editingId}`, payload);
        toast.success('Product updated');
      } else {
        await api.post('/products', payload);
        toast.success('Product added to catalog');
      }
      setEditModal(false);
      loadProducts();
      loadCategories();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Deactivate "${p.name}"? (Soft delete — keeps past invoices intact)`)) return;
    try {
      await api.delete(`/products/${p.id}`);
      toast.success('Product soft-deleted');
      loadProducts();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleAddStock = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/products/${stockModal.id}/stock`, {
        type: stockForm.type,
        qty: Number(stockForm.qty),
        referenceId: stockForm.referenceId || undefined,
        notes: stockForm.notes || undefined,
        ...(stockForm.purchasePrice ? { purchasePrice: Number(stockForm.purchasePrice) } : {}),
      });
      toast.success(`Stock updated for ${stockModal.name}`);
      setStockModal(null);
      setStockForm({ type: 'PURCHASE', qty: '', referenceId: '', notes: '', purchasePrice: '' });
      loadProducts();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    try {
      await api.post('/products/categories', { name: catName });
      toast.success('Category added');
      setCatName('');
      setCatModal(false);
      loadCategories();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Products &amp; Inventory</h1>
          <p className="text-xs text-slate-500">{pagination.total} active electrical items tracked with full stock audit</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setCatModal(true)} className="btn-secondary text-xs">+ Category</button>
          <button type="button" onClick={openAdd} className="btn-primary text-xs"><Plus className="h-4 w-4" /> Add Product</button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setTab('products')}
          className={`border-b-2 px-4 py-2 text-sm font-semibold ${tab === 'products' ? 'border-brand-500 text-brand-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          Inventory Catalog
        </button>
        <button
          type="button"
          onClick={() => setTab('movements')}
          className={`flex items-center gap-1.5 border-b-2 px-4 py-2 text-sm font-semibold ${tab === 'movements' ? 'border-brand-500 text-brand-600' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
        >
          <History className="h-4 w-4" /> Stock Movement Log
        </button>
      </div>

      {tab === 'products' ? (
        <>
          {/* Filters */}
          <div className="card grid grid-cols-1 sm:grid-cols-4 gap-3 p-4">
            <div className="relative sm:col-span-2">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                className="input-field pl-9"
                placeholder="Search by item name, SKU, brand, HSN..."
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            <select className="input-field" value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}>
              <option value="">All Categories</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name} ({c._count?.products || 0})</option>)}
            </select>
            <select className="input-field" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
              <option value="ALL">All Status</option>
              <option value="IN_STOCK">In Stock</option>
              <option value="LOW_STOCK">Low Stock</option>
              <option value="OUT_OF_STOCK">Out of Stock</option>
            </select>
          </div>

          {/* Inventory Table */}
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-600">
                  <tr>
                    <th className="px-4 py-3 cursor-pointer" onClick={() => toggleSort('name')}>
                      <span className="inline-flex items-center gap-1">Item Name <ArrowUpDown className="h-3 w-3" /></span>
                    </th>
                    <th className="px-3 py-3">Category</th>
                    {isAdmin && <th className="px-3 py-3 text-right">Purchase</th>}
                    <th className="px-3 py-3 text-right cursor-pointer" onClick={() => toggleSort('sellingPrice')}>
                      <span className="inline-flex items-center gap-1">Price <ArrowUpDown className="h-3 w-3" /></span>
                    </th>
                    <th className="px-3 py-3 text-center">GST / HSN</th>
                    <th className="px-3 py-3 text-center cursor-pointer" onClick={() => toggleSort('stockQty')}>
                      <span className="inline-flex items-center gap-1">Remaining <ArrowUpDown className="h-3 w-3" /></span>
                    </th>
                    <th className="px-3 py-3 text-center cursor-pointer" onClick={() => toggleSort('totalSold')}>
                      <span className="inline-flex items-center gap-1">Total Sold <ArrowUpDown className="h-3 w-3" /></span>
                    </th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {loading ? (
                    <tr><td colSpan={9} className="py-10 text-center text-slate-400">Loading products...</td></tr>
                  ) : products.length === 0 ? (
                    <tr><td colSpan={9} className="py-10 text-center text-slate-400">No products match your filter.</td></tr>
                  ) : (
                    products.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-900">{p.name}</div>
                          <div className="text-[11px] text-slate-400">{p.sku} · {p.brand} · Unit: {p.unit}</div>
                        </td>
                        <td className="px-3 py-3 text-slate-600">{p.category?.name}</td>
                        {isAdmin && <td className="px-3 py-3 text-right text-slate-500">{formatINR(p.purchasePrice)}</td>}
                        <td className="px-3 py-3 text-right font-bold text-slate-900">{formatINR(p.sellingPrice)}</td>
                        <td className="px-3 py-3 text-center text-slate-600">{p.gstRate}% · <span className="font-mono">{p.hsnCode}</span></td>
                        <td className="px-3 py-3 text-center font-extrabold text-slate-900">{p.stockQty} <span className="font-normal text-slate-400">{p.unit}</span></td>
                        <td className="px-3 py-3 text-center font-semibold text-indigo-700">{p.totalSold} <span className="font-normal text-slate-400">{p.unit}</span></td>
                        <td className="px-3 py-3"><StockBadge status={p.status} /></td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => { setStockModal(p); setStockForm({ type: 'PURCHASE', qty: '', referenceId: '', notes: '', purchasePrice: p.purchasePrice ?? '' }); }}
                              title="Add Stock / Purchase Entry"
                              className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
                            >
                              <PackagePlus className="h-4 w-4" />
                            </button>
                            <button type="button" onClick={() => openEdit(p)} title="Edit" className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900">
                              <Edit3 className="h-4 w-4" />
                            </button>
                            {isAdmin && (
                              <button type="button" onClick={() => handleDelete(p)} title="Soft Delete" className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                                <Trash2 className="h-4 w-4" />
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

            {/* Pagination */}
            <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3 text-xs text-slate-500">
              <span>Page {pagination.page} of {pagination.totalPages} ({pagination.total} items)</span>
              <div className="flex gap-2">
                <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn-secondary !py-1 text-xs">Prev</button>
                <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)} className="btn-secondary !py-1 text-xs">Next</button>
              </div>
            </div>
          </div>
        </>
      ) : (
        /* Stock Movement Audit Log */
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase text-slate-600">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-3 py-3">Product</th>
                  <th className="px-3 py-3">Type</th>
                  <th className="px-3 py-3 text-center">Qty</th>
                  <th className="px-3 py-3 text-center">Before → After</th>
                  <th className="px-3 py-3">Reference</th>
                  <th className="px-4 py-3">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">{formatDateTime(m.date)}</td>
                    <td className="px-3 py-2.5 font-semibold text-slate-800">{m.product?.name} <span className="text-slate-400 font-normal">({m.product?.sku})</span></td>
                    <td className="px-3 py-2.5">
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                        m.type === 'SALE' ? 'bg-blue-50 text-blue-700' :
                        m.type === 'PURCHASE' ? 'bg-emerald-50 text-emerald-700' :
                        m.type === 'RETURN' ? 'bg-purple-50 text-purple-700' : 'bg-amber-50 text-amber-700'
                      }`}>{m.type}</span>
                    </td>
                    <td className="px-3 py-2.5 text-center font-bold">{m.qty} {m.product?.unit}</td>
                    <td className="px-3 py-2.5 text-center text-slate-500">{m.previousQty} → <strong>{m.newQty}</strong></td>
                    <td className="px-3 py-2.5 font-mono text-[11px]">{m.referenceId || '-'}</td>
                    <td className="px-4 py-2.5 text-slate-500">{m.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Product Modal */}
      <Modal
        open={editModal}
        onClose={() => setEditModal(false)}
        title={editingId ? 'Edit Product' : 'Add New Product'}
        maxWidth="max-w-xl"
      >
        <form id="product-form" onSubmit={handleSaveProduct} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs">
          <div className="sm:col-span-2">
            <label className="mb-1 block font-semibold text-slate-700">Product Name *</label>
            <input className="input-field" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">SKU / Code (auto if blank)</label>
            <input className="input-field" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Category *</label>
            <select className="input-field" value={form.categoryId} onChange={(e) => setForm({ ...form, categoryId: e.target.value })} required>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Brand</label>
            <input className="input-field" value={form.brand} onChange={(e) => setForm({ ...form, brand: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Unit</label>
            <select className="input-field" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}>
              <option value="pcs">pcs</option>
              <option value="meter">meter</option>
              <option value="box">box</option>
              <option value="coil">coil</option>
              <option value="set">set</option>
            </select>
          </div>
          {isAdmin && (
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Purchase Price (₹)</label>
              <input type="number" step="0.01" min="0" className="input-field" value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} />
            </div>
          )}
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Selling Price (₹) *</label>
            <input type="number" step="0.01" min="0" className="input-field" value={form.sellingPrice} onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })} required />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">GST Rate (%)</label>
            <select className="input-field" value={form.gstRate} onChange={(e) => setForm({ ...form, gstRate: Number(e.target.value) })}>
              {[0, 5, 12, 18, 28].map((r) => <option key={r} value={r}>{r}%</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">HSN Code</label>
            <input className="input-field" value={form.hsnCode} onChange={(e) => setForm({ ...form, hsnCode: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">{editingId ? 'Current Stock Qty' : 'Opening Stock Qty'}</label>
            <input type="number" step="0.01" min="0" className="input-field" value={form.stockQty} onChange={(e) => setForm({ ...form, stockQty: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Low Stock Alert Level</label>
            <input type="number" step="0.01" min="0" className="input-field" value={form.minStockAlert} onChange={(e) => setForm({ ...form, minStockAlert: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Warranty (Months)</label>
            <input type="number" min="0" className="input-field" value={form.warrantyMonths} onChange={(e) => setForm({ ...form, warrantyMonths: e.target.value })} />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setEditModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Product'}</button>
          </div>
        </form>
      </Modal>

      {/* Add Stock Modal */}
      <Modal
        open={!!stockModal}
        onClose={() => setStockModal(null)}
        title="Add Stock / Stock Adjustment"
        subtitle={stockModal ? `${stockModal.name} (Current: ${stockModal.stockQty} ${stockModal.unit})` : ''}
      >
        <form onSubmit={handleAddStock} className="space-y-3.5 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Movement Type</label>
            <select className="input-field" value={stockForm.type} onChange={(e) => setStockForm({ ...stockForm, type: e.target.value })}>
              <option value="PURCHASE">PURCHASE (Adds stock)</option>
              <option value="RETURN">RETURN (Adds returned stock)</option>
              <option value="ADJUSTMENT">ADJUSTMENT (+ or - delta)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">
              Quantity ({stockModal?.unit}) {stockForm.type === 'ADJUSTMENT' ? '(use - for deduction)' : ''} *
            </label>
            <input type="number" step="0.01" className="input-field" value={stockForm.qty} onChange={(e) => setStockForm({ ...stockForm, qty: e.target.value })} required />
          </div>
          {isAdmin && stockForm.type === 'PURCHASE' && (
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Updated Purchase Price (₹, optional)</label>
              <input type="number" step="0.01" min="0" className="input-field" value={stockForm.purchasePrice} onChange={(e) => setStockForm({ ...stockForm, purchasePrice: e.target.value })} />
            </div>
          )}
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Reference Bill / PO No.</label>
            <input className="input-field" value={stockForm.referenceId} onChange={(e) => setStockForm({ ...stockForm, referenceId: e.target.value })} placeholder="e.g. SUPP-INV-442" />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Notes</label>
            <input className="input-field" value={stockForm.notes} onChange={(e) => setStockForm({ ...stockForm, notes: e.target.value })} placeholder="Supplier name or reason" />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setStockModal(null)} className="btn-secondary">Cancel</button>
            <button type="submit" disabled={saving} className="btn-primary">{saving ? 'Updating...' : 'Update Stock'}</button>
          </div>
        </form>
      </Modal>

      {/* Add Category Modal */}
      <Modal open={catModal} onClose={() => setCatModal(false)} title="Add Product Category" maxWidth="max-w-sm">
        <form onSubmit={handleAddCategory} className="space-y-3 text-xs">
          <input className="input-field" value={catName} onChange={(e) => setCatName(e.target.value)} placeholder="e.g. Earthing & Lightning" required />
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setCatModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Add Category</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
