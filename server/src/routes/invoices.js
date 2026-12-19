const express = require('express');
const prisma = require('../prisma');
const { authenticate, requireRoles, logAudit } = require('../middleware/auth');
const { invoiceSchema, paymentSchema } = require('../utils/validators');
const { calculateInvoice, backCalculateFromTarget, numberToIndianWords, round2 } = require('../utils/gst');

const router = express.Router();

// POST /api/invoices/back-calculate — target grand total => taxable + GST breakup
router.post('/back-calculate', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const { targetTotal, gstRate = 18, customerState } = req.body;
    const setting = await prisma.setting.findUnique({ where: { id: 1 } });
    const shopState = (setting?.state || 'Maharashtra').toLowerCase();
    const isInterState = customerState ? customerState.toLowerCase() !== shopState : false;
    res.json(backCalculateFromTarget({ targetTotal, gstRate, isInterState }));
  } catch (err) {
    next(err);
  }
});

// GET /api/invoices/my — customer views ONLY their own invoices
router.get('/my', authenticate, async (req, res, next) => {
  try {
    if (!req.user.customerId) {
      return res.json({ invoices: [], totalDue: 0 });
    }
    const [invoices, customer] = await Promise.all([
      prisma.invoice.findMany({
        where: { customerId: req.user.customerId },
        include: { items: true, payments: true, customer: true },
        orderBy: { date: 'desc' },
      }),
      prisma.customer.findUnique({ where: { id: req.user.customerId } }),
    ]);

    const setting = await prisma.setting.findUnique({ where: { id: 1 } });
    res.json({
      invoices: invoices.map((inv) => ({
        ...inv,
        items: inv.items.map(({ purchasePrice, ...rest }) => rest), // hide cost!
        amountInWords: numberToIndianWords(inv.grandTotal),
      })),
      totalDue: customer?.totalDue || 0,
      shop: setting,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/invoices — admin/staff list with search & filters
router.get('/', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || '').trim();
    const from = req.query.from ? new Date(req.query.from) : null;
    const to = req.query.to ? new Date(req.query.to) : null;
    if (to) to.setHours(23, 59, 59, 999);

    const invoices = await prisma.invoice.findMany({
      where: {
        ...(status && status !== 'ALL' ? { status } : {}),
        ...(from || to
          ? {
              date: {
                ...(from ? { gte: from } : {}),
                ...(to ? { lte: to } : {}),
              },
            }
          : {}),
        ...(search
          ? {
              OR: [
                { invoiceNo: { contains: search } },
                { customer: { name: { contains: search } } },
                { customer: { phone: { contains: search } } },
              ],
            }
          : {}),
      },
      include: {
        customer: { select: { id: true, name: true, phone: true, state: true, gstin: true } },
        _count: { select: { items: true } },
      },
      orderBy: { date: 'desc' },
      take: 200,
    });

    res.json({ invoices });
  } catch (err) {
    next(err);
  }
});

// GET /api/invoices/:id — get full invoice (role-checked!)
router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: {
        customer: true,
        items: true,
        payments: { orderBy: { date: 'desc' } },
      },
    });
    if (!invoice) return res.status(404).json({ error: 'Invoice not found' });

    // Customer can ONLY see their own invoice!
    if (req.user.role === 'CUSTOMER' && invoice.customerId !== req.user.customerId) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const setting = await prisma.setting.findUnique({ where: { id: 1 } });
    const items =
      req.user.role === 'ADMIN'
        ? invoice.items
        : invoice.items.map(({ purchasePrice, ...rest }) => rest);

    res.json({
      invoice: {
        ...invoice,
        items,
        amountInWords: numberToIndianWords(invoice.grandTotal),
      },
      shop: setting,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/invoices — atomic DB transaction preventing overselling!
router.post('/', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const parsed = invoiceSchema.parse(req.body);
    const convertOrderId = req.body.orderRequestId ? Number(req.body.orderRequestId) : null;

    const createdInvoice = await prisma.$transaction(async (tx) => {
      const setting = await tx.setting.findUnique({ where: { id: 1 } });
      const shopState = (setting?.state || 'Maharashtra').toLowerCase();
      const prefix = setting?.invoicePrefix || 'INV';

      const customer = await tx.customer.findUnique({ where: { id: parsed.customerId } });
      if (!customer) {
        const err = new Error('Customer not found');
        err.statusCode = 404;
        throw err;
      }

      // Check & fetch every product, validate stock inside transaction!
      const mergedItems = [];
      for (const reqItem of parsed.items) {
        const product = await tx.product.findUnique({ where: { id: reqItem.productId } });
        if (!product || !product.isActive) {
          const err = new Error(`Product ID ${reqItem.productId} not found or inactive`);
          err.statusCode = 404;
          throw err;
        }
        if (product.stockQty < reqItem.qty) {
          const err = new Error(
            `Insufficient stock for "${product.name}". Available: ${product.stockQty} ${product.unit}, Requested: ${reqItem.qty}`
          );
          err.statusCode = 409;
          throw err;
        }
        mergedItems.push({
          productId: product.id,
          productName: product.name,
          hsnCode: product.hsnCode,
          unit: product.unit,
          purchasePrice: product.purchasePrice,
          warrantyMonths: product.warrantyMonths,
          qty: reqItem.qty,
          rate: reqItem.rate,
          gstRate: reqItem.gstRate !== undefined ? reqItem.gstRate : product.gstRate,
          previousStock: product.stockQty,
        });
      }

      const isInterState = customer.state.toLowerCase() !== shopState;
      const calc = calculateInvoice({
        items: mergedItems,
        discountType: parsed.discountType,
        discountValue: parsed.discountValue,
        isGstInclusive: parsed.isGstInclusive,
        isInterState,
      });

      // Generate auto sequential invoice number: INV-2026-0001
      const year = new Date().getFullYear();
      const yearPrefix = `${prefix}-${year}-`;
      const lastInv = await tx.invoice.findFirst({
        where: { invoiceNo: { startsWith: yearPrefix } },
        orderBy: { invoiceNo: 'desc' },
      });
      let seq = 1;
      if (lastInv) {
        const parts = lastInv.invoiceNo.split('-');
        const lastNum = parseInt(parts[parts.length - 1], 10);
        if (!isNaN(lastNum)) seq = lastNum + 1;
      }
      const invoiceNo = `${yearPrefix}${String(seq).padStart(4, '0')}`;

      const paidAmount = Math.min(calc.grandTotal, round2(parsed.paidAmount));
      const dueAmount = Math.max(0, round2(calc.grandTotal - paidAmount));
      const status = dueAmount === 0 ? 'PAID' : paidAmount > 0 ? 'PARTIAL' : 'DUE';

      const invoice = await tx.invoice.create({
        data: {
          invoiceNo,
          customerId: customer.id,
          userId: req.user.id,
          date: parsed.date ? new Date(parsed.date) : new Date(),
          subtotal: calc.subtotal,
          discountType: calc.discountType,
          discountValue: calc.discountValue,
          discount: calc.discount,
          taxableAmount: calc.taxableAmount,
          cgst: calc.cgst,
          sgst: calc.sgst,
          igst: calc.igst,
          isGstInclusive: calc.isGstInclusive,
          roundOff: calc.roundOff,
          grandTotal: calc.grandTotal,
          paymentMode: parsed.paymentMode,
          paidAmount,
          dueAmount,
          status,
          notes: parsed.notes || null,
          items: {
            create: calc.items.map((item) => ({
              productId: item.productId,
              productName: item.productName,
              hsnCode: item.hsnCode,
              unit: item.unit,
              qty: item.qty,
              rate: item.rate,
              purchasePrice: item.purchasePrice,
              gstRate: item.gstRate,
              taxableAmount: item.taxableAmount,
              cgst: item.cgst,
              sgst: item.sgst,
              igst: item.igst,
              lineTotal: item.lineTotal,
              warrantyMonths: item.warrantyMonths,
            })),
          },
        },
        include: {
          customer: true,
          items: true,
          payments: true,
        },
      });

      // Atomic stock deduction, totalSold increment & stock movement audit!
      for (const item of calc.items) {
        // Re-check with atomic conditional update to be safe against race conditions
        const fresh = await tx.product.findUnique({ where: { id: item.productId } });
        if (!fresh || fresh.stockQty < item.qty) {
          const err = new Error(`Stock race condition for "${item.productName}". Please retry.`);
          err.statusCode = 409;
          throw err;
        }
        const newQty = round2(fresh.stockQty - item.qty);
        await tx.product.update({
          where: { id: item.productId },
          data: {
            stockQty: newQty,
            totalSold: { increment: item.qty },
          },
        });
        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            type: 'SALE',
            qty: item.qty,
            previousQty: fresh.stockQty,
            newQty,
            referenceId: invoice.invoiceNo,
            notes: `Sold via ${invoice.invoiceNo}`,
            userId: req.user.id,
          },
        });
      }

      // Create initial payment entry if any amount paid
      if (paidAmount > 0) {
        await tx.payment.create({
          data: {
            invoiceId: invoice.id,
            customerId: customer.id,
            userId: req.user.id,
            amount: paidAmount,
            mode: parsed.paymentMode === 'CREDIT' ? 'CASH' : parsed.paymentMode,
            notes: 'Payment received at invoice creation',
          },
        });
      }

      // Update customer due balance
      if (dueAmount > 0) {
        await tx.customer.update({
          where: { id: customer.id },
          data: { totalDue: { increment: dueAmount } },
        });
      }

      // Mark converted order request if converting from customer enquiry
      if (convertOrderId) {
        await tx.orderRequest.update({
          where: { id: convertOrderId },
          data: { status: 'CONVERTED', convertedInvoiceId: invoice.id },
        });
      }

      return invoice;
    });

    await logAudit(req.user.id, 'CREATE_INVOICE', 'Invoice', createdInvoice.invoiceNo, {
      grandTotal: createdInvoice.grandTotal,
      customerId: createdInvoice.customerId,
      dueAmount: createdInvoice.dueAmount,
    });

    res.status(201).json({
      invoice: {
        ...createdInvoice,
        amountInWords: numberToIndianWords(createdInvoice.grandTotal),
      },
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/invoices/:id — edit notes / payment mode only (keeps accounting integrity)
router.put('/:id', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const { notes, paymentMode } = req.body;
    const updated = await prisma.invoice.update({
      where: { id },
      data: {
        ...(notes !== undefined ? { notes: notes ? String(notes).trim() : null } : {}),
        ...(paymentMode && ['CASH', 'UPI', 'CARD', 'CREDIT'].includes(paymentMode) ? { paymentMode } : {}),
      },
      include: { customer: true, items: true, payments: true },
    });
    await logAudit(req.user.id, 'UPDATE_INVOICE', 'Invoice', updated.invoiceNo, { notes, paymentMode });
    res.json({ invoice: updated });
  } catch (err) {
    next(err);
  }
});

// POST /api/invoices/:id/payments — record due payment against credit/partial invoice
router.post('/:id/payments', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const parsed = paymentSchema.parse(req.body);

    const result = await prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({ where: { id } });
      if (!invoice) {
        const err = new Error('Invoice not found');
        err.statusCode = 404;
        throw err;
      }
      if (invoice.status === 'CANCELLED') {
        const err = new Error('Cannot record payment for a cancelled invoice');
        err.statusCode = 400;
        throw err;
      }
      if (parsed.amount > invoice.dueAmount + 0.01) {
        const err = new Error(`Amount exceeds pending due (₹${invoice.dueAmount})`);
        err.statusCode = 400;
        throw err;
      }

      const applied = Math.min(invoice.dueAmount, round2(parsed.amount));
      const newPaid = round2(invoice.paidAmount + applied);
      const newDue = Math.max(0, round2(invoice.grandTotal - newPaid));
      const newStatus = newDue === 0 ? 'PAID' : 'PARTIAL';

      const payment = await tx.payment.create({
        data: {
          invoiceId: invoice.id,
          customerId: invoice.customerId,
          userId: req.user.id,
          amount: applied,
          mode: parsed.mode,
          notes: parsed.notes || 'Due balance payment',
        },
      });

      const updatedInv = await tx.invoice.update({
        where: { id },
        data: { paidAmount: newPaid, dueAmount: newDue, status: newStatus },
        include: { customer: true, items: true, payments: true },
      });

      const customer = await tx.customer.findUnique({ where: { id: invoice.customerId } });
      await tx.customer.update({
        where: { id: invoice.customerId },
        data: { totalDue: Math.max(0, round2((customer?.totalDue || 0) - applied)) },
      });

      return { invoice: updatedInv, payment };
    });

    await logAudit(req.user.id, 'RECORD_PAYMENT', 'Invoice', result.invoice.invoiceNo, {
      amount: parsed.amount,
      mode: parsed.mode,
    });

    res.json(result);
  } catch (err) {
    next(err);
  }
});

// POST /api/invoices/:id/cancel — cancel invoice & restore stock (ADMIN only!)
router.post('/:id/cancel', authenticate, requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const reason = String(req.body.reason || 'Cancelled by admin').trim();

    const cancelled = await prisma.$transaction(async (tx) => {
      const invoice = await tx.invoice.findUnique({
        where: { id },
        include: { items: true },
      });
      if (!invoice) {
        const err = new Error('Invoice not found');
        err.statusCode = 404;
        throw err;
      }
      if (invoice.status === 'CANCELLED') {
        const err = new Error('Invoice is already cancelled');
        err.statusCode = 400;
        throw err;
      }

      // Restore stock & decrement totalSold
      for (const item of invoice.items) {
        const product = await tx.product.findUnique({ where: { id: item.productId } });
        if (product) {
          const newQty = round2(product.stockQty + item.qty);
          await tx.product.update({
            where: { id: item.productId },
            data: {
              stockQty: newQty,
              totalSold: Math.max(0, round2(product.totalSold - item.qty)),
            },
          });
          await tx.stockMovement.create({
            data: {
              productId: item.productId,
              type: 'RETURN',
              qty: item.qty,
              previousQty: product.stockQty,
              newQty,
              referenceId: invoice.invoiceNo,
              notes: `Stock restored on invoice cancellation: ${reason}`,
              userId: req.user.id,
            },
          });
        }
      }

      // Reduce customer totalDue by pending dueAmount
      if (invoice.dueAmount > 0) {
        const customer = await tx.customer.findUnique({ where: { id: invoice.customerId } });
        await tx.customer.update({
          where: { id: invoice.customerId },
          data: { totalDue: Math.max(0, round2((customer?.totalDue || 0) - invoice.dueAmount)) },
        });
      }

      return tx.invoice.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          dueAmount: 0,
          cancelReason: reason,
          cancelledAt: new Date(),
        },
        include: { customer: true, items: true },
      });
    });

    await logAudit(req.user.id, 'CANCEL_INVOICE', 'Invoice', cancelled.invoiceNo, { reason });
    res.json({ invoice: cancelled });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
