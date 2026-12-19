import React from 'react';

export function StockBadge({ status, qty, unit }) {
  const styles = {
    IN_STOCK: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    LOW_STOCK: 'bg-amber-50 text-amber-700 border-amber-200',
    OUT_OF_STOCK: 'bg-rose-50 text-rose-700 border-rose-200',
  };
  const labels = {
    IN_STOCK: 'In stock',
    LOW_STOCK: 'Low stock',
    OUT_OF_STOCK: 'Out of stock',
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status] || styles.IN_STOCK}`}>
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          status === 'IN_STOCK' ? 'bg-emerald-500' : status === 'LOW_STOCK' ? 'bg-amber-500' : 'bg-rose-500'
        }`}
      />
      {labels[status] || status}
      {qty !== undefined ? ` (${qty}${unit ? ` ${unit}` : ''})` : ''}
    </span>
  );
}

export function InvoiceStatusBadge({ status }) {
  const styles = {
    PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    PARTIAL: 'bg-amber-50 text-amber-700 border-amber-200',
    DUE: 'bg-rose-50 text-rose-700 border-rose-200',
    CANCELLED: 'bg-slate-100 text-slate-500 border-slate-300 line-through',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status] || styles.DUE}`}>
      {status}
    </span>
  );
}

export function OrderStatusBadge({ status }) {
  const styles = {
    PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
    CONVERTED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status] || styles.PENDING}`}>
      {status}
    </span>
  );
}
