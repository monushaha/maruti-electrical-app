import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { ReceiptText, XCircle, ShoppingBag } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { formatINR, formatDateTime, getErrorMessage } from '../../utils/api';
import { OrderStatusBadge } from '../../components/StatusBadge';

export default function OrdersPage() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState('ALL');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/orders', { params: { status } });
      setOrders(data.orders);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => { load(); }, [load]);

  const handleReject = async (order) => {
    if (!window.confirm(`Reject order request ${order.requestNo}?`)) return;
    try {
      await api.patch(`/orders/${order.id}/status`, { status: 'REJECTED' });
      toast.success('Order request rejected');
      load();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">Customer Order Requests</h1>
          <p className="text-xs text-slate-500">Enquiries placed from the Customer Portal — convert directly to GST invoices</p>
        </div>
        <select className="input-field !w-44 text-xs" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="ALL">All Requests</option>
          <option value="PENDING">Pending</option>
          <option value="CONVERTED">Converted</option>
          <option value="REJECTED">Rejected</option>
        </select>
      </div>

      {loading ? (
        <div className="card p-10 text-center text-sm text-slate-400">Loading order requests...</div>
      ) : orders.length === 0 ? (
        <div className="card p-12 text-center text-slate-400">
          <ShoppingBag className="mx-auto mb-2 h-10 w-10 text-slate-300" />
          <p className="text-sm font-semibold">No order requests found</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {orders.map((order) => {
            const estTotal = order.items.reduce((s, i) => s + i.qty * i.rate, 0);
            return (
              <div key={order.id} className="card p-5 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="font-mono text-sm font-bold text-slate-900">{order.requestNo}</span>
                    <div className="text-[11px] text-slate-400">{formatDateTime(order.createdAt)}</div>
                  </div>
                  <OrderStatusBadge status={order.status} />
                </div>

                <div className="rounded-xl bg-slate-50 p-3 text-xs">
                  <div className="font-bold text-slate-800">{order.customer?.name} · {order.customer?.phone}</div>
                  {order.address && <div className="text-slate-600 mt-0.5">{order.address}</div>}
                  {order.notes && <div className="mt-1 italic text-slate-500">"{order.notes}"</div>}
                </div>

                <div className="divide-y divide-slate-100 text-xs">
                  {order.items.map((item) => (
                    <div key={item.id} className="flex justify-between py-1.5">
                      <span>
                        <strong>{item.product?.name}</strong> × {item.qty} {item.product?.unit}
                        <span className="ml-2 text-[10px] text-slate-400">(Stock: {item.product?.stockQty})</span>
                      </span>
                      <span className="font-semibold">{formatINR(item.qty * item.rate)}</span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-3">
                  <div className="text-xs text-slate-500">
                    Est. Subtotal: <strong className="text-sm text-slate-900">{formatINR(estTotal)}</strong>
                  </div>
                  {order.status === 'PENDING' && (
                    <div className="flex gap-2">
                      <button type="button" onClick={() => handleReject(order)} className="btn-secondary !py-1.5 text-xs text-rose-600">
                        <XCircle className="h-3.5 w-3.5" /> Reject
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/admin/billing?orderId=${order.id}`)}
                        className="btn-primary !py-1.5 text-xs"
                      >
                        <ReceiptText className="h-3.5 w-3.5" /> Convert to Invoice
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
