import React, { useRef, useState } from 'react';
import { Printer, Download, MessageCircle, X, Zap } from 'lucide-react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { formatINR, formatDateTime } from '../utils/api';
import { amountInWords } from '../utils/gstClient';

export default function PrintableInvoice({ invoice, shop, onClose }) {
  const [layout, setLayout] = useState('a4'); // 'a4' | 'thermal'
  const [downloading, setDownloading] = useState(false);
  const sheetRef = useRef(null);

  if (!invoice) return null;

  const isInterState = (invoice.igst || 0) > 0;
  const words = invoice.amountInWords || amountInWords(invoice.grandTotal);

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPdf = async () => {
    if (!sheetRef.current) return;
    setDownloading(true);
    try {
      const canvas = await html2canvas(sheetRef.current, { scale: 2, backgroundColor: '#ffffff', useCORS: true });
      const imgData = canvas.toDataURL('image/png');
      if (layout === 'thermal') {
        const pdfWidth = 80;
        const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
        const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [pdfWidth, Math.max(pdfHeight, 100)] });
        pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
        pdf.save(`${invoice.invoiceNo}-receipt.pdf`);
      } else {
        const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const pageW = pdf.internal.pageSize.getWidth();
        const imgW = pageW - 12;
        const imgH = (canvas.height * imgW) / canvas.width;
        pdf.addImage(imgData, 'PNG', 6, 6, imgW, Math.min(imgH, 285));
        pdf.save(`${invoice.invoiceNo}.pdf`);
      }
    } catch (e) {
      alert('PDF generation failed: ' + e.message);
    } finally {
      setDownloading(false);
    }
  };

  const handleWhatsApp = () => {
    const phoneRaw = String(invoice.customer?.phone || '').replace(/\D/g, '');
    const waPhone = phoneRaw.length === 10 ? `91${phoneRaw}` : phoneRaw;
    const itemsText = (invoice.items || [])
      .map((i, idx) => `${idx + 1}. ${i.productName} (${i.qty} ${i.unit} x ₹${i.rate}) = ₹${i.lineTotal}`)
      .join('\n');
    const msg =
      `*${(shop?.shopName || 'Electrical Shop').toUpperCase()}*\n` +
      `${shop?.address || ''}\n` +
      `GSTIN: ${shop?.gstin || 'N/A'} | Ph: ${shop?.phone || ''}\n` +
      `------------------------\n` +
      `Invoice No: *${invoice.invoiceNo}*\n` +
      `Date: ${formatDateTime(invoice.date)}\n` +
      `Customer: ${invoice.customer?.name || ''}\n` +
      `------------------------\n` +
      `${itemsText}\n` +
      `------------------------\n` +
      `Taxable: ₹${invoice.taxableAmount}\n` +
      (isInterState
        ? `IGST: ₹${invoice.igst}\n`
        : `CGST: ₹${invoice.cgst} | SGST: ₹${invoice.sgst}\n`) +
      `*Grand Total: ₹${invoice.grandTotal}*\n` +
      `Paid: ₹${invoice.paidAmount} (${invoice.paymentMode})\n` +
      (invoice.dueAmount > 0 ? `*Balance Due: ₹${invoice.dueAmount}*\n` : `Status: PAID IN FULL\n`) +
      `------------------------\nThank you for your business!`;
    window.open(`https://wa.me/${waPhone}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-900/70 backdrop-blur-sm">
      {/* Toolbar (hidden on print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-700 bg-slate-900 px-4 py-3 text-white">
        <div className="flex items-center gap-3">
          <span className="font-bold text-sm">Invoice: {invoice.invoiceNo}</span>
          <div className="flex overflow-hidden rounded-lg border border-slate-600 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setLayout('a4')}
              className={`px-3 py-1.5 ${layout === 'a4' ? 'bg-brand-500 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
            >
              A4 Tax Invoice
            </button>
            <button
              type="button"
              onClick={() => setLayout('thermal')}
              className={`px-3 py-1.5 ${layout === 'thermal' ? 'bg-brand-500 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'}`}
            >
              80mm Thermal
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={handlePrint} className="btn-primary !py-1.5 text-xs">
            <Printer className="h-4 w-4" /> Print
          </button>
          <button type="button" onClick={handleDownloadPdf} disabled={downloading} className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
            <Download className="h-4 w-4" /> {downloading ? 'Generating...' : 'Download PDF'}
          </button>
          <button type="button" onClick={handleWhatsApp} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
            <MessageCircle className="h-4 w-4" /> Share on WhatsApp
          </button>
          <button type="button" onClick={onClose} className="rounded-lg bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700 hover:text-white">
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Sheet Preview */}
      <div className="flex-1 overflow-y-auto bg-slate-200/80 p-4 sm:p-8">
        {layout === 'a4' ? (
          <div
            ref={sheetRef}
            className="print-only-sheet a4-sheet mx-auto max-w-[210mm] rounded-lg border border-slate-300 bg-white p-6 sm:p-8 text-slate-900 shadow-xl"
          >
            {/* Header */}
            <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-4">
              <div className="flex items-start gap-3">
                {shop?.logoUrl ? (
                  <img src={shop.logoUrl} alt="logo" className="h-14 w-14 rounded-xl object-contain border border-slate-200" />
                ) : (
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-500 text-white">
                    <Zap className="h-7 w-7" />
                  </div>
                )}
                <div>
                  <h1 className="text-xl font-extrabold uppercase tracking-tight text-slate-900">
                    {shop?.shopName || 'Maruti Electrical and Repair Center'}
                  </h1>
                  <p className="text-xs font-semibold text-brand-600">{shop?.tagline}</p>
                  <p className="mt-1 max-w-md text-xs text-slate-600">{shop?.address}</p>
                  <p className="text-xs text-slate-700">
                    Ph: <strong>{shop?.phone}</strong> | State: <strong>{shop?.state}</strong>
                  </p>
                  {shop?.gstin && (
                    <p className="text-xs font-semibold text-slate-800">GSTIN: {shop.gstin}</p>
                  )}
                </div>
              </div>
              <div className="text-right">
                <span className="inline-block rounded bg-slate-900 px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-white">
                  Tax Invoice
                </span>
                <p className="mt-2 font-mono text-base font-extrabold text-slate-900">{invoice.invoiceNo}</p>
                <p className="text-xs text-slate-600">Date: {formatDateTime(invoice.date)}</p>
                <p className={`mt-1 text-xs font-bold ${invoice.status === 'CANCELLED' ? 'text-rose-600' : invoice.dueAmount === 0 ? 'text-emerald-700' : 'text-amber-700'}`}>
                  Status: {invoice.status}
                </p>
              </div>
            </div>

            {/* Customer Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-b border-slate-200 py-3 text-xs">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Bill To</p>
                <p className="mt-0.5 text-sm font-bold text-slate-900">{invoice.customer?.name}</p>
                <p className="text-slate-700">Phone: {invoice.customer?.phone}</p>
                {invoice.customer?.address && <p className="text-slate-600">{invoice.customer.address}</p>}
                <p className="text-slate-600">
                  State: <strong>{invoice.customer?.state || shop?.state}</strong>
                  {invoice.customer?.gstin && ` | GSTIN: ${invoice.customer.gstin}`}
                </p>
              </div>
              <div className="sm:text-right">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Supply &amp; Payment</p>
                <p className="mt-0.5 text-slate-700">
                  Supply Type: <strong>{isInterState ? 'Inter-State (IGST)' : 'Intra-State (CGST + SGST)'}</strong>
                </p>
                <p className="text-slate-700">Payment Mode: <strong>{invoice.paymentMode}</strong></p>
                <p className="text-slate-700">
                  Tax Basis: <strong>{invoice.isGstInclusive ? 'GST Inclusive' : 'GST Exclusive'}</strong>
                </p>
                {invoice.notes && <p className="mt-1 italic text-slate-500">Note: {invoice.notes}</p>}
              </div>
            </div>

            {/* Items Table */}
            <table className="my-4 w-full border-collapse text-xs">
              <thead>
                <tr className="border-y border-slate-900 bg-slate-100 text-[10px] font-bold uppercase text-slate-700">
                  <th className="px-2 py-2 text-left">#</th>
                  <th className="px-2 py-2 text-left">Item Description</th>
                  <th className="px-2 py-2 text-center">HSN</th>
                  <th className="px-2 py-2 text-center">Qty</th>
                  <th className="px-2 py-2 text-right">Rate</th>
                  <th className="px-2 py-2 text-right">Taxable</th>
                  <th className="px-2 py-2 text-center">GST%</th>
                  {isInterState ? (
                    <th className="px-2 py-2 text-right">IGST</th>
                  ) : (
                    <>
                      <th className="px-2 py-2 text-right">CGST</th>
                      <th className="px-2 py-2 text-right">SGST</th>
                    </>
                  )}
                  <th className="px-2 py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {(invoice.items || []).map((item, idx) => (
                  <tr key={item.id || idx}>
                    <td className="px-2 py-2 text-slate-500">{idx + 1}</td>
                    <td className="px-2 py-2 font-medium text-slate-900">
                      {item.productName}
                      {item.warrantyMonths > 0 && (
                        <span className="ml-1.5 text-[10px] text-slate-500">({item.warrantyMonths}m warranty)</span>
                      )}
                    </td>
                    <td className="px-2 py-2 text-center font-mono text-[11px]">{item.hsnCode}</td>
                    <td className="px-2 py-2 text-center">
                      {item.qty} {item.unit}
                    </td>
                    <td className="px-2 py-2 text-right">{formatINR(item.rate)}</td>
                    <td className="px-2 py-2 text-right">{formatINR(item.taxableAmount)}</td>
                    <td className="px-2 py-2 text-center">{item.gstRate}%</td>
                    {isInterState ? (
                      <td className="px-2 py-2 text-right">{formatINR(item.igst)}</td>
                    ) : (
                      <>
                        <td className="px-2 py-2 text-right">{formatINR(item.cgst)}</td>
                        <td className="px-2 py-2 text-right">{formatINR(item.sgst)}</td>
                      </>
                    )}
                    <td className="px-2 py-2 text-right font-bold">{formatINR(item.lineTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            {/* Totals & Words */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 border-t-2 border-slate-900 pt-3 text-xs">
              <div className="sm:col-span-7 space-y-3">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-2.5">
                  <p className="text-[10px] font-bold uppercase text-slate-500">Amount in Words</p>
                  <p className="mt-0.5 font-semibold text-slate-900">{words}</p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-500">Terms &amp; Conditions</p>
                  <p className="mt-0.5 whitespace-pre-line text-[10px] leading-relaxed text-slate-600">
                    {shop?.terms}
                  </p>
                </div>
              </div>
              <div className="sm:col-span-5 space-y-1 text-right">
                <div className="flex justify-between"><span className="text-slate-500">Subtotal:</span><span>{formatINR(invoice.subtotal)}</span></div>
                {invoice.discount > 0 && (
                  <div className="flex justify-between text-emerald-700"><span>Discount:</span><span>-{formatINR(invoice.discount)}</span></div>
                )}
                <div className="flex justify-between"><span className="text-slate-500">Taxable Value:</span><span>{formatINR(invoice.taxableAmount)}</span></div>
                {isInterState ? (
                  <div className="flex justify-between"><span className="text-slate-500">IGST:</span><span>{formatINR(invoice.igst)}</span></div>
                ) : (
                  <>
                    <div className="flex justify-between"><span className="text-slate-500">CGST:</span><span>{formatINR(invoice.cgst)}</span></div>
                    <div className="flex justify-between"><span className="text-slate-500">SGST:</span><span>{formatINR(invoice.sgst)}</span></div>
                  </>
                )}
                {invoice.roundOff !== 0 && (
                  <div className="flex justify-between"><span className="text-slate-500">Round Off:</span><span>{invoice.roundOff > 0 ? '+' : ''}{formatINR(invoice.roundOff)}</span></div>
                )}
                <div className="flex justify-between border-y-2 border-slate-900 py-2 text-sm font-extrabold">
                  <span>Grand Total:</span>
                  <span>{formatINR(invoice.grandTotal)}</span>
                </div>
                <div className="flex justify-between"><span className="text-slate-600">Paid:</span><span className="font-bold">{formatINR(invoice.paidAmount)}</span></div>
                <div className={`flex justify-between font-bold ${invoice.dueAmount > 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                  <span>Balance Due:</span>
                  <span>{formatINR(invoice.dueAmount)}</span>
                </div>
              </div>
            </div>

            {/* Footer Signatures */}
            <div className="mt-10 flex items-end justify-between border-t border-slate-200 pt-4 text-xs">
              <div className="text-[10px] text-slate-500">
                This is a computer-generated GST tax invoice.
              </div>
              <div className="w-48 text-center">
                <div className="h-10" />
                <div className="border-t border-slate-400 pt-1 font-bold text-slate-800">
                  For {shop?.shopName}
                </div>
                <div className="text-[10px] text-slate-500">Authorized Signatory</div>
              </div>
            </div>
          </div>
        ) : (
          /* 80mm Thermal Receipt Layout */
          <div
            ref={sheetRef}
            className="print-only-sheet thermal-sheet mx-auto w-[80mm] bg-white p-4 font-mono text-[11px] text-black shadow-xl"
          >
            <div className="border-b border-dashed border-black pb-2 text-center">
              <div className="text-sm font-bold uppercase">{shop?.shopName}</div>
              <div className="text-[10px]">{shop?.address}</div>
              <div>Ph: {shop?.phone}</div>
              {shop?.gstin && <div>GSTIN: {shop.gstin}</div>}
            </div>
            <div className="border-b border-dashed border-black py-1.5 text-[10px]">
              <div><strong>Bill:</strong> {invoice.invoiceNo}</div>
              <div><strong>Date:</strong> {formatDateTime(invoice.date)}</div>
              <div><strong>Cust:</strong> {invoice.customer?.name} ({invoice.customer?.phone})</div>
            </div>
            <table className="w-full border-b border-dashed border-black py-1 text-[10px]">
              <thead>
                <tr className="border-b border-black">
                  <th className="py-1 text-left">Item</th>
                  <th className="py-1 text-center">Qty</th>
                  <th className="py-1 text-right">Amt</th>
                </tr>
              </thead>
              <tbody>
                {(invoice.items || []).map((item, idx) => (
                  <tr key={item.id || idx}>
                    <td className="py-1 pr-1">{item.productName} <span className="text-[9px]">({item.gstRate}%)</span></td>
                    <td className="py-1 text-center">{item.qty}</td>
                    <td className="py-1 text-right">{item.lineTotal.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="space-y-0.5 border-b border-dashed border-black py-1.5 text-[10px]">
              <div className="flex justify-between"><span>Subtotal:</span><span>{invoice.subtotal.toFixed(2)}</span></div>
              {invoice.discount > 0 && <div className="flex justify-between"><span>Discount:</span><span>-{invoice.discount.toFixed(2)}</span></div>}
              <div className="flex justify-between"><span>Taxable:</span><span>{invoice.taxableAmount.toFixed(2)}</span></div>
              {isInterState ? (
                <div className="flex justify-between"><span>IGST:</span><span>{invoice.igst.toFixed(2)}</span></div>
              ) : (
                <>
                  <div className="flex justify-between"><span>CGST:</span><span>{invoice.cgst.toFixed(2)}</span></div>
                  <div className="flex justify-between"><span>SGST:</span><span>{invoice.sgst.toFixed(2)}</span></div>
                </>
              )}
              <div className="flex justify-between border-t border-black pt-1 text-xs font-bold">
                <span>TOTAL:</span><span>Rs.{invoice.grandTotal.toFixed(2)}</span>
              </div>
              <div className="flex justify-between"><span>Paid ({invoice.paymentMode}):</span><span>{invoice.paidAmount.toFixed(2)}</span></div>
              {invoice.dueAmount > 0 && <div className="flex justify-between font-bold"><span>DUE:</span><span>{invoice.dueAmount.toFixed(2)}</span></div>}
            </div>
            <div className="pt-2 text-center text-[10px]">
              <div>Thank You! Visit Again</div>
              <div>*** E. &amp; O.E. ***</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
