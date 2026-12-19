const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

/**
 * Calculate invoice totals and per-item GST breakup.
 * Supports:
 * - Price exclusive OR inclusive of GST
 * - Per-item GST rates (0/5/12/18/28)
 * - Same state => CGST + SGST; different state => IGST
 * - Flat or percentage discount distributed proportionally
 */
function calculateInvoice({
  items,
  discountType = 'flat',
  discountValue = 0,
  isGstInclusive = false,
  isInterState = false,
}) {
  // Step 1: raw line totals
  const rawLines = items.map((item) => {
    const qty = Number(item.qty);
    const rate = Number(item.rate);
    const gstRate = Number(item.gstRate ?? 18);
    const grossLine = round2(qty * rate);
    return { ...item, qty, rate, gstRate, grossLine };
  });

  const rawSubtotal = round2(rawLines.reduce((s, l) => s + l.grossLine, 0));

  // Step 2: calculate discount amount
  let discount = 0;
  const dVal = Math.max(0, Number(discountValue) || 0);
  if (discountType === 'percent') {
    const pct = Math.min(100, dVal);
    discount = round2((rawSubtotal * pct) / 100);
  } else {
    discount = Math.min(rawSubtotal, round2(dVal));
  }

  let totalTaxable = 0;
  let totalCgst = 0;
  let totalSgst = 0;
  let totalIgst = 0;

  const calculatedItems = rawLines.map((line) => {
    const discountShare = rawSubtotal > 0 ? (line.grossLine / rawSubtotal) * discount : 0;
    const afterDiscount = Math.max(0, line.grossLine - discountShare);

    let taxableAmount;
    let taxAmount;
    let lineTotal;

    if (isGstInclusive) {
      taxableAmount = round2(afterDiscount / (1 + line.gstRate / 100));
      taxAmount = round2(afterDiscount - taxableAmount);
      lineTotal = round2(afterDiscount);
    } else {
      taxableAmount = round2(afterDiscount);
      taxAmount = round2(taxableAmount * (line.gstRate / 100));
      lineTotal = round2(taxableAmount + taxAmount);
    }

    const cgst = isInterState ? 0 : round2(taxAmount / 2);
    const sgst = isInterState ? 0 : round2(taxAmount - cgst);
    const igst = isInterState ? taxAmount : 0;

    totalTaxable += taxableAmount;
    totalCgst += cgst;
    totalSgst += sgst;
    totalIgst += igst;

    return {
      ...line,
      taxableAmount,
      cgst,
      sgst,
      igst,
      lineTotal,
    };
  });

  totalTaxable = round2(totalTaxable);
  totalCgst = round2(totalCgst);
  totalSgst = round2(totalSgst);
  totalIgst = round2(totalIgst);

  const exactGrand = round2(totalTaxable + totalCgst + totalSgst + totalIgst);
  const grandTotal = Math.round(exactGrand);
  const roundOff = round2(grandTotal - exactGrand);

  return {
    items: calculatedItems,
    subtotal: rawSubtotal,
    discountType,
    discountValue: dVal,
    discount,
    taxableAmount: totalTaxable,
    cgst: totalCgst,
    sgst: totalSgst,
    igst: totalIgst,
    isGstInclusive: Boolean(isGstInclusive),
    exactGrand,
    roundOff,
    grandTotal,
  };
}

/**
 * Back-calculate GST breakup from a target grand total.
 */
function backCalculateFromTarget({ targetTotal, gstRate = 18, isInterState = false }) {
  const total = Math.max(0, Number(targetTotal) || 0);
  const rate = Math.max(0, Number(gstRate) || 0);
  const taxableValue = round2(total / (1 + rate / 100));
  const totalGst = round2(total - taxableValue);
  const cgst = isInterState ? 0 : round2(totalGst / 2);
  const sgst = isInterState ? 0 : round2(totalGst - cgst);
  const igst = isInterState ? totalGst : 0;

  return {
    targetTotal: round2(total),
    gstRate: rate,
    taxableValue,
    totalGst,
    cgst,
    sgst,
    igst,
  };
}

const ONES = [
  '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen',
];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function twoDigits(n) {
  if (n < 20) return ONES[n];
  return `${TENS[Math.floor(n / 10)]}${n % 10 ? ' ' + ONES[n % 10] : ''}`;
}

function threeDigits(n) {
  if (n < 100) return twoDigits(n);
  return `${ONES[Math.floor(n / 100)]} Hundred${n % 100 ? ' ' + twoDigits(n % 100) : ''}`;
}

function numberToIndianWords(amount) {
  const num = Math.abs(Number(amount) || 0);
  const rupees = Math.floor(num);
  const paise = Math.round((num - rupees) * 100);

  if (rupees === 0 && paise === 0) return 'Zero Rupees Only';

  let n = rupees;
  const parts = [];
  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  const lakh = Math.floor(n / 100000);
  n %= 100000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  const rest = n;

  if (crore) parts.push(`${threeDigits(crore)} Crore`);
  if (lakh) parts.push(`${twoDigits(lakh)} Lakh`);
  if (thousand) parts.push(`${twoDigits(thousand)} Thousand`);
  if (rest) parts.push(threeDigits(rest));

  let result = `Rupees ${parts.join(' ') || 'Zero'}`;
  if (paise > 0) result += ` and ${twoDigits(paise)} Paise`;
  return `${result} Only`;
}

module.exports = {
  round2,
  calculateInvoice,
  backCalculateFromTarget,
  numberToIndianWords,
};
