import React, { useEffect, useState, useCallback } from 'react';
import { Search, ShoppingCart, ShieldCheck, Package } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { formatINR, getErrorMessage } from '../../utils/api';
import { useCart } from '../../context/CartContext';

export default function CatalogPage() {
  const { addItem } = useCart();
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [sort, setSort] = useState('popular');
  const [page, setPage] = useState(1);

  useEffect(() => {
    api.get('/products/categories').then((r) => setCategories(r.data.categories)).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/products/catalog', {
        params: { search, categoryId: categoryId || undefined, sort, page, limit: 12 },
      });
      setProducts(data.products);
      setPagination(data.pagination);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [search, categoryId, sort, page]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const handleAdd = (p) => {
    addItem(p, 1);
    toast.success(`Added "${p.name}" to enquiry cart`);
  };

  return (
    <div className="space-y-6">
      {/* Hero Banner */}
      <div className="rounded-3xl bg-gradient-to-r from-slate-900 via-slate-800 to-amber-900 p-6 sm:p-8 text-white shadow-lg">
        <div className="max-w-2xl space-y-2">
          <span className="inline-block rounded-full bg-amber-400/20 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
            Genuine Electrical Store · Panvel &amp; Taloja
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
            Browse Wires, MCBs, Switches, LED Lighting, Fans &amp; Appliances
          </h1>
          <p className="text-xs sm:text-sm text-slate-300">
            Add items to your enquiry cart and request an order — our shop team will confirm availability and generate a GST invoice for you.
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="card grid grid-cols-1 sm:grid-cols-4 gap-3 p-4 text-xs">
        <div className="relative sm:col-span-2">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            className="input-field pl-9"
            placeholder="Search Polycab wire, Legrand MCB, ceiling fan, LED..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          />
        </div>
        <select className="input-field" value={categoryId} onChange={(e) => { setCategoryId(e.target.value); setPage(1); }}>
          <option value="">All Categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select className="input-field" value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="popular">Popular First</option>
          <option value="name_asc">Name (A–Z)</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
        </select>
      </div>

      {/* Product Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => <div key={i} className="h-48 animate-pulse rounded-2xl bg-slate-200" />)}
        </div>
      ) : products.length === 0 ? (
        <div className="card p-12 text-center text-slate-400">
          <Package className="mx-auto mb-2 h-10 w-10 text-slate-300" />
          <p className="text-sm font-semibold">No products found matching your search.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {products.map((p) => (
            <div key={p.id} className="card flex flex-col justify-between p-5 transition hover:border-brand-300 hover:shadow-md">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-600">
                    {p.category?.name}
                  </span>
                  <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    p.inStock ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
                  }`}>
                    <span className={`h-1.5 w-1.5 rounded-full ${p.inStock ? 'bg-emerald-500' : 'bg-rose-500'}`} />
                    {p.inStock ? 'In stock' : 'Out of stock'}
                  </span>
                </div>

                <div>
                  <div className="text-[11px] font-bold text-brand-600">{p.brand}</div>
                  <h3 className="text-sm font-extrabold text-slate-900 leading-snug">{p.name}</h3>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                  <span>GST: {p.gstRate}%</span>
                  <span>·</span>
                  <span>Unit: {p.unit}</span>
                  {p.warrantyMonths > 0 && (
                    <span className="inline-flex items-center gap-0.5 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                      <ShieldCheck className="h-3 w-3" /> {p.warrantyMonths}m warranty
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                <div>
                  <div className="text-[10px] uppercase text-slate-400">Price / {p.unit}</div>
                  <div className="text-xl font-black text-slate-900">{formatINR(p.sellingPrice)}</div>
                </div>
                <button
                  type="button"
                  disabled={!p.inStock}
                  onClick={() => handleAdd(p)}
                  className="btn-primary !px-3.5 !py-2 text-xs"
                >
                  <ShoppingCart className="h-3.5 w-3.5" /> {p.inStock ? 'Add' : 'Unavailable'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-center gap-3 text-xs">
          <button type="button" disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="btn-secondary">Prev</button>
          <span className="font-semibold text-slate-600">Page {pagination.page} of {pagination.totalPages}</span>
          <button type="button" disabled={page >= pagination.totalPages} onClick={() => setPage((p) => p + 1)} className="btn-secondary">Next</button>
        </div>
      )}
    </div>
  );
}
