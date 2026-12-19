const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export function calculateInvoiceLive({
  items,
  discountType = 'flat',
  discountValue = 0,
  isGstInclusive = false,
  isInterState = false,
}) {
  const rawLines = items.map((item) => {
    const qty = Math.max(0, Number(item.qty) || 0);
    const rate = Math.max(0, Number(item.rate) || 0);
    const gstRate = Number(item.gstRate ?? 18);
    const grossLine = round2(qty * rate);
    return { ...item, qty, rate, gstRate, grossLine };
  });

  const subtotal = round2(rawLines.reduce((s, l) => s + l.grossLine, 0));
  const dVal = Math.max(0, Number(discountValue) || 0);
  const discount =
    discountType === 'percent'
      ? round2((subtotal * Math.min(100, dVal)) / 100)
      : Math.min(subtotal, round2(dVal));

  let taxableAmount = 0;
  let cgst = 0;
  let sgst = 0;
  let igst = 0;

  const lines = rawLines.map((line) => {
    const discShare = subtotal > 0 ? (line.grossLine / subtotal) * discount : 0;
    const afterDiscount = Math.max(0, line.grossLine - discShare);
    let taxable;
    let taxAmt;
    let lineTotal;
    if (isGstInclusive) {
      taxable = round2(afterDiscount / (1 + line.gstRate / 100));
      taxAmt = round2(afterDiscount - taxable);
      lineTotal = round2(afterDiscount);
    } else {
      taxable = round2(afterDiscount);
      taxAmt = round2(taxable * (line.gstRate / 100));
      lineTotal = round2(taxable + taxAmt);
    }
    const lineCgst = isInterState ? 0 : round2(taxAmt / 2);
    const lineSgst = isInterState ? 0 : round2(taxAmt - lineCgst);
    const lineIgst = isInterState ? taxAmt : 0;

    taxableAmount += taxable;
    cgst += lineCgst;
    sgst += lineSgst;
    igst += lineIgst;

    return { ...line, taxableAmount: taxable, cgst: lineCgst, sgst: lineSgst, igst: lineIgst, lineTotal };
  });

  taxableAmount = round2(taxableAmount);
  cgst = round2(cgst);
  sgst = round2(sgst);
  igst = round2(igst);
  const exactGrand = round2(taxableAmount + cgst + sgst + igst);
  const grandTotal = Math.round(exactGrand);
  const roundOff = round2(grandTotal - exactGrand);

  return { lines, subtotal, discount, taxableAmount, cgst, sgst, igst, exactGrand, roundOff, grandTotal };
}

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const two = (n) => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]}${n % 10 ? ' ' + ONES[n % 10] : ''}`);
const three = (n) => (n < 100 ? two(n) : `${ONES[Math.floor(n / 100)]} Hundred${n % 100 ? ' ' + two(n % 100) : ''}`);

export function amountInWords(amount) {
  const num = Math.abs(Number(amount) || 0);
  const rupees = Math.floor(num);
  const paise = Math.round((num - rupees) * 100);
  if (!rupees && !paise) return 'Zero Rupees Only';
  let n = rupees;
  const parts = [];
  const cr = Math.floor(n / 10000000); n %= 10000000;
  const lk = Math.floor(n / 100000); n %= 100000;
  const th = Math.floor(n / 1000); n %= 1000;
  if (cr) parts.push(`${three(cr)} Crore`);
  if (lk) parts.push(`${two(lk)} Lakh`);
  if (th) parts.push(`${two(th)} Thousand`);
  if (n) parts.push(three(n));
  return `Rupees ${parts.join(' ') || 'Zero'}${paise ? ` and ${two(paise)} Paise` : ''} Only`;
}
