import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trash2, Send, ShoppingCart } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { formatINR, formatDateTime, getErrorMessage } from '../../utils/api';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { OrderStatusBadge } from '../../components/StatusBadge';

export default function CartPage() {
  const { user } = useAuth();
  const { items, updateQty, removeItem, clearCart, estimateTotal } = useCart();
  const navigate = useNavigate();

  const [address, setAddress] = useState(user?.customer?.address || '');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [myOrders, setMyOrders] = useState([]);

  useEffect(() => {
    if (user?.customer?.address && !address) setAddress(user.customer.address);
    if (user?.role === 'CUSTOMER') {
      api.get('/orders/my').then((r) => setMyOrders(r.data.orders)).catch(() => {});
    }
  }, [user]);

  const handleRequestOrder = async () => {
    if (!user) {
      toast.error('Please login first to place an order request');
      navigate('/login');
      return;
    }
    if (user.role !== 'CUSTOMER') {
      toast.error('Order requests are placed from a customer account');
      return;
    }
    if (items.length === 0) return;

    setBusy(true);
    try {
      const { data } = await api.post('/orders', {
        items: items.map((i) => ({ productId: i.product.id, qty: i.qty })),
        address: address || undefined,
        notes: notes || undefined,
      });
      toast.success(`Order request ${data.order.requestNo} sent to shop!`);
      clearCart();
      setNotes('');
      const refreshed = await api.get('/orders/my');
      setMyOrders(refreshed.data.orders);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold text-slate-900">Enquiry Cart &amp; Order Requests</h1>

      {items.length === 0 ? (
        <div className="card p-10 text-center space-y-3">
          <ShoppingCart className="mx-auto h-10 w-10 text-slate-300" />
          <p className="text-sm font-semibold text-slate-500">Your enquiry cart is empty.</p>
          <Link to="/customer" className="btn-primary text-xs">Browse Products</Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="card lg:col-span-8 divide-y divide-slate-100">
            {items.map(({ product, qty }) => (
              <div key={product.id} className="flex flex-wrap items-center justify-between gap-3 p-4 text-xs">
                <div className="min-w-0 flex-1">
                  <div className="font-bold text-slate-900">{product.name}</div>
                  <div className="text-slate-500">{formatINR(product.sellingPrice)} / {product.unit} · GST {product.gstRate}%</div>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="1"
                    step="1"
                    className="input-field !w-20 text-center font-bold"
                    value={qty}
                    onChange={(e) => updateQty(product.id, Number(e.target.value))}
                  />
                  <span className="w-24 text-right font-bold text-slate-900">{formatINR(product.sellingPrice * qty)}</span>
                  <button type="button" onClick={() => removeItem(product.id)} className="rounded p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="card lg:col-span-4 p-5 space-y-3 text-xs">
            <h2 className="text-sm font-bold text-slate-900">Submit Order Request</h2>
            <div className="flex justify-between border-y border-slate-100 py-2">
              <span className="text-slate-500">Estimated Total (excl. GST)</span>
              <span className="font-extrabold text-slate-900 text-base">{formatINR(estimateTotal)}</span>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Delivery / Pickup Address</label>
              <textarea rows={2} className="input-field" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Your address in Panvel / Taloja" />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Notes (optional)</label>
              <input className="input-field" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Preferred time, quantity note..." />
            </div>
            <button type="button" onClick={handleRequestOrder} disabled={busy} className="btn-primary w-full py-2.5">
              <Send className="h-4 w-4" /> {busy ? 'Sending...' : 'Request Order'}
            </button>
            <p className="text-[11px] text-slate-400">No online payment needed now. The shop admin will review and generate your GST bill.</p>
          </div>
        </div>
      )}

      {/* Past Order Requests */}
      {user?.role === 'CUSTOMER' && myOrders.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-lg font-bold text-slate-900">My Past Order Requests</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myOrders.map((o) => (
              <div key={o.id} className="card p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-slate-900">{o.requestNo}</span>
                  <OrderStatusBadge status={o.status} />
                </div>
                <div className="text-[11px] text-slate-400">{formatDateTime(o.createdAt)}</div>
                <div className="divide-y divide-slate-100">
                  {o.items.map((i) => (
                    <div key={i.id} className="flex justify-between py-1">
                      <span>{i.product?.name} × {i.qty}</span>
                      <span className="font-semibold">{formatINR(i.qty * i.rate)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
