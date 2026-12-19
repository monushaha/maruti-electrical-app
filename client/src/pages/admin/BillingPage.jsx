import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Search, UserPlus, Plus, Trash2, Calculator, AlertCircle, CheckCircle2, Sparkles,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { formatINR, INDIAN_STATES, getErrorMessage } from '../../utils/api';
import { calculateInvoiceLive } from '../../utils/gstClient';
import { useAuth } from '../../context/AuthContext';
import Modal from '../../components/Modal';
import PrintableInvoice from '../../components/PrintableInvoice';

export default function BillingPage() {
  const { shopSettings } = useAuth();
  const [searchParams] = useSearchParams();
  const convertOrderId = searchParams.get('orderId');

  // Data from DB
  const [customers, setCustomers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [productOptions, setProductOptions] = useState([]);

  // Customer selection
  const [custQuery, setCustQuery] = useState('');
  const [custOpen, setCustOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [newCustModal, setNewCustModal] = useState(false);
  const [newCustForm, setNewCustForm] = useState({ name: '', phone: '', address: '', state: shopSettings?.state || 'Maharashtra', gstin: '' });

  // Product searchable dropdown
  const [prodQuery, setProdQuery] = useState('');
  const [prodOpen, setProdOpen] = useState(false);
  const prodSearchRef = useRef(null);
  const [quickItemModal, setQuickItemModal] = useState(false);
  const [quickItemForm, setQuickItemForm] = useState({
    name: '', categoryId: '', unit: 'pcs', purchasePrice: '', sellingPrice: '', gstRate: 18, hsnCode: '8536', stockQty: 10, minStockAlert: 5,
  });

  // Invoice Draft
  const [lines, setLines] = useState([]);
  const [discountType, setDiscountType] = useState('flat');
  const [discountValue, setDiscountValue] = useState(0);
  const [isGstInclusive, setIsGstInclusive] = useState(false);
  const [paymentMode, setPaymentMode] = useState('UPI');
  const [paidAmount, setPaidAmount] = useState('');
  const [paidTouched, setPaidTouched] = useState(false);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  // Target total back-calculator
  const [calcOpen, setCalcOpen] = useState(false);
  const [targetTotal, setTargetTotal] = useState('');
  const [targetGstRate, setTargetGstRate] = useState(18);
  const [backCalcResult, setBackCalcResult] = useState(null);

  // Completed Invoice Print View
  const [printedInvoice, setPrintedInvoice] = useState(null);

  const loadCustomers = useCallback(async (q = '') => {
    const { data } = await api.get('/customers', { params: { search: q } });
    setCustomers(data.customers);
    return data.customers;
  }, []);

  const loadProductOptions = useCallback(async (q = '') => {
    const { data } = await api.get('/products/search-billing', { params: { q } });
    setProductOptions(data.products);
  }, []);

  useEffect(() => {
    loadCustomers().then((list) => {
      if (!convertOrderId) {
        const walkIn = list.find((c) => c.phone === '9999999999') || list[0];
        if (walkIn) setSelectedCustomer(walkIn);
      }
    });
    api.get('/products/categories').then((r) => setCategories(r.data.categories));
    loadProductOptions('');
  }, [loadCustomers, loadProductOptions, convertOrderId]);

  // If converting an order request from customer portal
  useEffect(() => {
    if (!convertOrderId) return;
    api.get('/orders').then(({ data }) => {
      const order = data.orders.find((o) => String(o.id) === String(convertOrderId));
      if (order) {
        setSelectedCustomer(order.customer);
        setLines(
          order.items.map((i) => ({
            productId: i.product.id,
            name: i.product.name,
            sku: i.product.sku,
            unit: i.product.unit,
            hsnCode: i.product.hsnCode,
            availableStock: i.product.stockQty,
            qty: i.qty,
            rate: i.rate,
            gstRate: i.product.gstRate,
          }))
        );
        setNotes(`Converted from Order Request ${order.requestNo}`);
        toast.success(`Loaded order ${order.requestNo}`);
      }
    }).catch(() => {});
  }, [convertOrderId]);

  // Debounced search for product dropdown
  useEffect(() => {
    const t = setTimeout(() => loadProductOptions(prodQuery), 180);
    return () => clearTimeout(t);
  }, [prodQuery, loadProductOptions]);

  // Debounced search for customer dropdown
  useEffect(() => {
    const t = setTimeout(() => loadCustomers(custQuery), 180);
    return () => clearTimeout(t);
  }, [custQuery, loadCustomers]);

  const isInterState =
    selectedCustomer && shopSettings?.state
      ? selectedCustomer.state?.toLowerCase() !== shopSettings.state.toLowerCase()
      : false;

  const calc = calculateInvoiceLive({
    items: lines,
    discountType,
    discountValue,
    isGstInclusive,
    isInterState,
  });

  // Auto-sync paidAmount to grandTotal until admin manually edits paid amount or chooses CREDIT
  const effectivePaid =
    paymentMode === 'CREDIT' ? (paidTouched ? Number(paidAmount) || 0 : 0) : paidTouched ? Number(paidAmount) || 0 : calc.grandTotal;
  const dueAmount = Math.max(0, Math.round((calc.grandTotal - effectivePaid) * 100) / 100);

  const addProductLine = (p) => {
    if (p.stockQty <= 0) {
      toast.error(`"${p.name}" is out of stock (0 available). Add stock first or adjust inventory.`);
      return;
    }
    setLines((prev) => {
      const idx = prev.findIndex((l) => l.productId === p.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], qty: next[idx].qty + 1 };
        return next;
      }
      return [
        ...prev,
        {
          productId: p.id,
          name: p.name,
          sku: p.sku,
          unit: p.unit,
          hsnCode: p.hsnCode,
          availableStock: p.stockQty,
          qty: 1,
          rate: p.sellingPrice,
          gstRate: p.gstRate,
        },
      ];
    });
    setProdQuery('');
    setProdOpen(false);
    toast.success(`Added ${p.name}`);
  };

  const updateLine = (idx, field, value) => {
    setLines((prev) => prev.map((l, i) => (i === idx ? { ...l, [field]: value } : l)));
  };

  const removeLine = (idx) => setLines((prev) => prev.filter((_, i) => i !== idx));

  // Inline "+ Add new customer"
  const handleCreateCustomer = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/customers', newCustForm);
      setSelectedCustomer(data.customer);
      setNewCustModal(false);
      setCustOpen(false);
      setNewCustForm({ name: '', phone: '', address: '', state: shopSettings?.state || 'Maharashtra', gstin: '' });
      toast.success(`Customer "${data.customer.name}" saved!`);
      loadCustomers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  // Inline "+ Add new item" directly from billing dropdown!
  const openQuickAddProduct = () => {
    setQuickItemForm({
      name: prodQuery.trim(),
      categoryId: categories[0]?.id || '',
      unit: 'pcs',
      purchasePrice: '',
      sellingPrice: '',
      gstRate: shopSettings?.defaultGst ?? 18,
      hsnCode: '8536',
      stockQty: 10,
      minStockAlert: 5,
    });
    setProdOpen(false);
    setQuickItemModal(true);
  };

  const handleQuickAddProduct = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/products', {
        ...quickItemForm,
        categoryId: Number(quickItemForm.categoryId),
        purchasePrice: Number(quickItemForm.purchasePrice) || 0,
        sellingPrice: Number(quickItemForm.sellingPrice),
        gstRate: Number(quickItemForm.gstRate),
        stockQty: Number(quickItemForm.stockQty) || 0,
        minStockAlert: Number(quickItemForm.minStockAlert) || 0,
      });
      toast.success(`"${data.product.name}" saved to catalog & added to bill!`);
      setQuickItemModal(false);
      addProductLine(data.product);
      loadProductOptions('');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleBackCalculate = async () => {
    try {
      const { data } = await api.post('/invoices/back-calculate', {
        targetTotal: Number(targetTotal),
        gstRate: Number(targetGstRate),
        customerState: selectedCustomer?.state || shopSettings?.state,
      });
      setBackCalcResult(data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleSaveInvoice = async () => {
    if (!selectedCustomer) return toast.error('Please select or add a customer');
    if (lines.length === 0) return toast.error('Please add at least one item');

    const oversold = lines.find((l) => Number(l.qty) > Number(l.availableStock));
    if (oversold) {
      return toast.error(`Quantity exceeds available stock for "${oversold.name}" (Available: ${oversold.availableStock} ${oversold.unit})`);
    }
    const invalidLine = lines.find((l) => Number(l.qty) <= 0 || Number(l.rate) < 0);
    if (invalidLine) return toast.error('Check item quantities (>0) and rates (>=0)');

    setSaving(true);
    try {
      const { data } = await api.post('/invoices', {
        customerId: selectedCustomer.id,
        items: lines.map((l) => ({
          productId: l.productId,
          qty: Number(l.qty),
          rate: Number(l.rate),
          gstRate: Number(l.gstRate),
        })),
        discountType,
        discountValue: Number(discountValue) || 0,
        isGstInclusive,
        paymentMode,
        paidAmount: effectivePaid,
        notes: notes || null,
        ...(convertOrderId ? { orderRequestId: Number(convertOrderId) } : {}),
      });

      toast.success(`Invoice ${data.invoice.invoiceNo} saved! Stock updated.`);
      setPrintedInvoice(data.invoice);
      // Reset draft
      setLines([]);
      setDiscountValue(0);
      setPaidAmount('');
      setPaidTouched(false);
      setNotes('');
      loadProductOptions('');
      loadCustomers();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">GST Billing / New Invoice</h1>
          <p className="text-xs text-slate-500">
            Shop State: <strong>{shopSettings?.state}</strong> · Press <kbd className="rounded border border-slate-300 bg-white px-1.5 py-0.5 text-[10px]">Enter</kbd> in qty/rate to jump to next item
          </p>
        </div>
        <button type="button" onClick={() => setCalcOpen(true)} className="btn-secondary text-xs">
          <Calculator className="h-4 w-4 text-brand-600" /> Target Total Calculator
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left 8 Cols */}
        <div className="xl:col-span-8 space-y-5">
          {/* Customer Selection */}
          <div className="card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">1. Customer Details</h2>
              <button
                type="button"
                onClick={() => setNewCustModal(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-3 py-1.5 text-xs font-bold text-brand-700 hover:bg-brand-100"
              >
                <UserPlus className="h-3.5 w-3.5" /> + Add New Customer
              </button>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                className="input-field pl-9"
                placeholder="Search customer by name or phone..."
                value={custQuery}
                onFocus={() => setCustOpen(true)}
                onChange={(e) => { setCustQuery(e.target.value); setCustOpen(true); }}
              />
              {custOpen && (
                <div className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-xl">
                  {customers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => { setSelectedCustomer(c); setCustOpen(false); setCustQuery(''); }}
                      className="flex w-full items-center justify-between border-b border-slate-50 px-4 py-2.5 text-left text-xs hover:bg-amber-50"
                    >
                      <div>
                        <div className="font-bold text-slate-900">{c.name}</div>
                        <div className="text-slate-500">{c.phone} · {c.state}{c.gstin ? ` · GSTIN: ${c.gstin}` : ''}</div>
                      </div>
                      {c.totalDue > 0 && (
                        <span className="rounded-full bg-rose-50 px-2 py-0.5 text-[10px] font-bold text-rose-700">Due: ₹{c.totalDue}</span>
                      )}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => { setCustOpen(false); setNewCustModal(true); }}
                    className="flex w-full items-center gap-2 bg-slate-50 px-4 py-2.5 text-xs font-bold text-brand-600 hover:bg-brand-50"
                  >
                    <UserPlus className="h-4 w-4" /> + Add new customer "{custQuery}"
                  </button>
                </div>
              )}
            </div>

            {selectedCustomer && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs">
                <div>
                  <div className="font-bold text-slate-900 text-sm">{selectedCustomer.name}</div>
                  <div className="text-slate-600">
                    📞 {selectedCustomer.phone} · {selectedCustomer.address || 'No address'} · <strong>{selectedCustomer.state}</strong>
                    {selectedCustomer.gstin && ` · GSTIN: ${selectedCustomer.gstin}`}
                  </div>
                </div>
                <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${isInterState ? 'bg-purple-100 text-purple-800' : 'bg-emerald-100 text-emerald-800'}`}>
                  {isInterState ? 'Inter-State → IGST' : 'Same State → CGST + SGST'}
                </span>
              </div>
            )}
          </div>

          {/* Searchable Product Dropdown */}
          <div className="card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">2. Add Items to Bill</h2>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={isGstInclusive}
                  onChange={(e) => setIsGstInclusive(e.target.checked)}
                  className="rounded border-slate-300 text-brand-500 focus:ring-brand-500"
                />
                Rates are GST Inclusive
              </label>
            </div>

            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                ref={prodSearchRef}
                className="input-field pl-9 font-medium"
                placeholder="Search products by name, SKU, or brand (click to pick or add new)..."
                value={prodQuery}
                onFocus={() => setProdOpen(true)}
                onChange={(e) => { setProdQuery(e.target.value); setProdOpen(true); }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setProdOpen(false);
                }}
              />

              {prodOpen && (
                <div className="absolute z-30 mt-1 max-h-72 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-2xl">
                  {/* ALWAYS show "+ Add new item" prominently inside dropdown! */}
                  <button
                    type="button"
                    onClick={openQuickAddProduct}
                    className="sticky top-0 flex w-full items-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-left text-xs font-bold text-brand-700 hover:bg-amber-100"
                  >
                    <Sparkles className="h-4 w-4" />
                    + Add new item {prodQuery.trim() ? `"${prodQuery.trim()}"` : ''} to catalog &amp; bill
                  </button>

                  {productOptions.length === 0 ? (
                    <div className="px-4 py-4 text-center text-xs text-slate-500">
                      No matching product found. Click <strong>+ Add new item</strong> above to create it!
                    </div>
                  ) : (
                    productOptions.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => addProductLine(p)}
                        className={`flex w-full items-center justify-between border-b border-slate-50 px-4 py-2.5 text-left text-xs transition hover:bg-slate-50 ${
                          p.stockQty <= 0 ? 'opacity-60' : ''
                        }`}
                      >
                        <div className="min-w-0 pr-3">
                          <div className="truncate font-bold text-slate-900">{p.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {p.sku} · {p.categoryName} · GST {p.gstRate}% · HSN {p.hsnCode}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="font-bold text-slate-900">{formatINR(p.sellingPrice)}/{p.unit}</div>
                          <div className={`text-[10px] font-bold ${p.stockQty <= 0 ? 'text-rose-600' : p.stockQty <= p.minStockAlert ? 'text-amber-600' : 'text-emerald-600'}`}>
                            Stock: {p.stockQty} {p.unit}
                          </div>
                        </div>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Line Items Table */}
            <div className="overflow-x-auto pt-2">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-600">
                  <tr>
                    <th className="px-3 py-2">Item</th>
                    <th className="px-2 py-2 text-center w-24">Qty</th>
                    <th className="px-2 py-2 text-right w-28">Rate (₹)</th>
                    <th className="px-2 py-2 text-center w-20">GST%</th>
                    <th className="px-2 py-2 text-right w-24">Taxable</th>
                    <th className="px-2 py-2 text-right w-24">Total</th>
                    <th className="px-2 py-2 w-10" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {calc.lines.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-400">
                        Search and select items above, or click <strong>+ Add new item</strong> to create a product on the fly.
                      </td>
                    </tr>
                  ) : (
                    calc.lines.map((line, idx) => {
                      const overStock = Number(line.qty) > Number(line.availableStock);
                      return (
                        <tr key={line.productId} className={overStock ? 'bg-rose-50/70' : ''}>
                          <td className="px-3 py-2.5">
                            <div className="font-semibold text-slate-900">{line.name}</div>
                            <div className="text-[10px] text-slate-500">
                              Avail: <strong>{line.availableStock} {line.unit}</strong> · HSN {line.hsnCode}
                              {overStock && (
                                <span className="ml-2 inline-flex items-center gap-0.5 font-bold text-rose-600">
                                  <AlertCircle className="h-3 w-3" /> Exceeds stock!
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="px-2 py-2.5">
                            <input
                              type="number"
                              step="0.01"
                              min="0.01"
                              className={`input-field !px-2 !py-1 text-center text-xs font-bold ${overStock ? 'border-rose-500 text-rose-700' : ''}`}
                              value={line.qty}
                              onChange={(e) => updateLine(idx, 'qty', e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  prodSearchRef.current?.focus();
                                  setProdOpen(true);
                                }
                              }}
                            />
                          </td>
                          <td className="px-2 py-2.5">
                            <input
                              type="number"
                              step="0.01"
                              min="0"
                              title="Override rate for this bill only"
                              className="input-field !px-2 !py-1 text-right text-xs font-semibold"
                              value={line.rate}
                              onChange={(e) => updateLine(idx, 'rate', e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  prodSearchRef.current?.focus();
                                  setProdOpen(true);
                                }
                              }}
                            />
                          </td>
                          <td className="px-2 py-2.5 text-center font-semibold text-slate-700">{line.gstRate}%</td>
                          <td className="px-2 py-2.5 text-right text-slate-600">{formatINR(line.taxableAmount)}</td>
                          <td className="px-2 py-2.5 text-right font-bold text-slate-900">{formatINR(line.lineTotal)}</td>
                          <td className="px-2 py-2.5 text-center">
                            <button type="button" onClick={() => removeLine(idx)} className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-600">Invoice Notes / Warranty Remarks</label>
              <input className="input-field" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional remarks printed on invoice..." />
            </div>
          </div>
        </div>

        {/* Right 4 Cols: Live GST Summary & Payment */}
        <div className="xl:col-span-4 space-y-5">
          <div className="card p-5 space-y-4">
            <h2 className="border-b border-slate-100 pb-2 text-xs font-bold uppercase tracking-wider text-slate-600">
              3. GST Summary &amp; Payment
            </h2>

            {/* Discount Control */}
            <div className="flex items-center gap-2 text-xs">
              <span className="font-semibold text-slate-600 shrink-0">Discount:</span>
              <select className="input-field !w-24 !py-1.5 text-xs" value={discountType} onChange={(e) => setDiscountType(e.target.value)}>
                <option value="flat">Flat ₹</option>
                <option value="percent">% Off</option>
              </select>
              <input
                type="number"
                min="0"
                step="0.01"
                className="input-field !py-1.5 text-right text-xs font-bold"
                value={discountValue}
                onChange={(e) => setDiscountValue(e.target.value)}
              />
            </div>

            <div className="space-y-1.5 border-y border-slate-100 py-3 text-xs">
              <div className="flex justify-between text-slate-600"><span>Subtotal</span><span className="font-semibold">{formatINR(calc.subtotal)}</span></div>
              {calc.discount > 0 && <div className="flex justify-between text-emerald-700"><span>Discount</span><span>-{formatINR(calc.discount)}</span></div>}
              <div className="flex justify-between text-slate-600"><span>Taxable Value</span><span className="font-semibold">{formatINR(calc.taxableAmount)}</span></div>
              {isInterState ? (
                <div className="flex justify-between text-slate-600"><span>IGST</span><span>{formatINR(calc.igst)}</span></div>
              ) : (
                <>
                  <div className="flex justify-between text-slate-600"><span>CGST</span><span>{formatINR(calc.cgst)}</span></div>
                  <div className="flex justify-between text-slate-600"><span>SGST</span><span>{formatINR(calc.sgst)}</span></div>
                </>
              )}
              {calc.roundOff !== 0 && (
                <div className="flex justify-between text-slate-500"><span>Round Off</span><span>{calc.roundOff > 0 ? '+' : ''}{formatINR(calc.roundOff)}</span></div>
              )}
            </div>

            <div className="flex items-baseline justify-between">
              <span className="text-sm font-extrabold text-slate-900">Grand Total</span>
              <span className="text-3xl font-black text-slate-900">{formatINR(calc.grandTotal)}</span>
            </div>

            {/* Payment Controls */}
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Payment Mode</label>
                <select
                  className="input-field font-semibold"
                  value={paymentMode}
                  onChange={(e) => {
                    setPaymentMode(e.target.value);
                    if (e.target.value === 'CREDIT') { setPaidAmount('0'); setPaidTouched(true); }
                    else setPaidTouched(false);
                  }}
                >
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="CARD">Card</option>
                  <option value="CREDIT">Credit / Udhaar</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Paid Amount (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  className="input-field text-right font-bold"
                  value={effectivePaid}
                  onChange={(e) => { setPaidAmount(e.target.value); setPaidTouched(true); }}
                />
              </div>
            </div>

            <div className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-bold ${dueAmount > 0 ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
              <span>Balance Due (Udhaar)</span>
              <span className="text-sm">{formatINR(dueAmount)}</span>
            </div>

            <button
              type="button"
              onClick={handleSaveInvoice}
              disabled={saving || lines.length === 0}
              className="btn-primary w-full py-3 text-sm"
            >
              <CheckCircle2 className="h-4 w-4" />
              {saving ? 'Saving Invoice...' : 'Save & Print Invoice'}
            </button>
          </div>
        </div>
      </div>

      {/* Add New Customer Modal */}
      <Modal open={newCustModal} onClose={() => setNewCustModal(false)} title="Add New Customer">
        <form onSubmit={handleCreateCustomer} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Customer Name *</label>
              <input className="input-field" value={newCustForm.name} onChange={(e) => setNewCustForm({ ...newCustForm, name: e.target.value })} required />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Phone (10 digits) *</label>
              <input className="input-field" value={newCustForm.phone} onChange={(e) => setNewCustForm({ ...newCustForm, phone: e.target.value })} required />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Address</label>
            <input className="input-field" value={newCustForm.address} onChange={(e) => setNewCustForm({ ...newCustForm, address: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">State (determines CGST/SGST vs IGST)</label>
              <select className="input-field" value={newCustForm.state} onChange={(e) => setNewCustForm({ ...newCustForm, state: e.target.value })}>
                {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">GSTIN (optional)</label>
              <input className="input-field uppercase" value={newCustForm.gstin} onChange={(e) => setNewCustForm({ ...newCustForm, gstin: e.target.value.toUpperCase() })} placeholder="27AABCM1234F1Z5" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setNewCustModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary">Save &amp; Select Customer</button>
          </div>
        </form>
      </Modal>

      {/* Quick "+ Add New Item" Modal right from Billing Dropdown */}
      <Modal
        open={quickItemModal}
        onClose={() => setQuickItemModal(false)}
        title="Quick Add New Item to Catalog & Bill"
        subtitle="Item is saved permanently in the database and added to this bill immediately."
      >
        <form onSubmit={handleQuickAddProduct} className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="sm:col-span-2">
            <label className="mb-1 block font-semibold text-slate-700">Item Name *</label>
            <input className="input-field" value={quickItemForm.name} onChange={(e) => setQuickItemForm({ ...quickItemForm, name: e.target.value })} required />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Category *</label>
            <select className="input-field" value={quickItemForm.categoryId} onChange={(e) => setQuickItemForm({ ...quickItemForm, categoryId: e.target.value })} required>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Unit</label>
            <select className="input-field" value={quickItemForm.unit} onChange={(e) => setQuickItemForm({ ...quickItemForm, unit: e.target.value })}>
              <option value="pcs">pcs</option>
              <option value="meter">meter</option>
              <option value="box">box</option>
              <option value="coil">coil</option>
              <option value="set">set</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Selling Price (₹) *</label>
            <input type="number" step="0.01" min="0" className="input-field" value={quickItemForm.sellingPrice} onChange={(e) => setQuickItemForm({ ...quickItemForm, sellingPrice: e.target.value })} required />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">GST %</label>
            <select className="input-field" value={quickItemForm.gstRate} onChange={(e) => setQuickItemForm({ ...quickItemForm, gstRate: Number(e.target.value) })}>
              {[0, 5, 12, 18, 28].map((r) => <option key={r} value={r}>{r}%</option>)}
            </select>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">HSN Code</label>
            <input className="input-field" value={quickItemForm.hsnCode} onChange={(e) => setQuickItemForm({ ...quickItemForm, hsnCode: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Opening Stock Qty *</label>
            <input type="number" step="0.01" min="1" className="input-field" value={quickItemForm.stockQty} onChange={(e) => setQuickItemForm({ ...quickItemForm, stockQty: e.target.value })} required />
          </div>
          <div className="sm:col-span-2 flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setQuickItemModal(false)} className="btn-secondary">Cancel</button>
            <button type="submit" className="btn-primary"><Plus className="h-4 w-4" /> Save &amp; Add to Bill</button>
          </div>
        </form>
      </Modal>

      {/* Target Total Back-Calculator Modal */}
      <Modal open={calcOpen} onClose={() => setCalcOpen(false)} title="Target Total GST Back-Calculator" subtitle="Enter a desired final bill amount to see taxable value + GST breakup" maxWidth="max-w-sm">
        <div className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Target Grand Total (₹)</label>
            <input type="number" className="input-field font-bold" value={targetTotal} onChange={(e) => setTargetTotal(e.target.value)} placeholder="e.g. 5000" />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">GST Rate (%)</label>
            <select className="input-field" value={targetGstRate} onChange={(e) => setTargetGstRate(Number(e.target.value))}>
              {[0, 5, 12, 18, 28].map((r) => <option key={r} value={r}>{r}%</option>)}
            </select>
          </div>
          <button type="button" onClick={handleBackCalculate} className="btn-primary w-full">Calculate Breakup</button>
          {backCalcResult && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1">
              <div className="flex justify-between"><span>Taxable Value:</span><strong>{formatINR(backCalcResult.taxableValue)}</strong></div>
              {isInterState ? (
                <div className="flex justify-between"><span>IGST ({backCalcResult.gstRate}%):</span><strong>{formatINR(backCalcResult.igst)}</strong></div>
              ) : (
                <>
                  <div className="flex justify-between"><span>CGST ({backCalcResult.gstRate / 2}%):</span><strong>{formatINR(backCalcResult.cgst)}</strong></div>
                  <div className="flex justify-between"><span>SGST ({backCalcResult.gstRate / 2}%):</span><strong>{formatINR(backCalcResult.sgst)}</strong></div>
                </>
              )}
              <div className="flex justify-between border-t border-slate-200 pt-1 text-sm font-extrabold">
                <span>Total:</span><span>{formatINR(backCalcResult.targetTotal)}</span>
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* Printable Invoice Overlay */}
      {printedInvoice && (
        <PrintableInvoice invoice={printedInvoice} shop={shopSettings} onClose={() => setPrintedInvoice(null)} />
      )}
    </div>
  );
}
