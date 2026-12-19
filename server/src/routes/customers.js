const express = require('express');
const prisma = require('../prisma');
const { authenticate, requireRoles, logAudit } = require('../middleware/auth');
const { customerSchema } = require('../utils/validators');

const router = express.Router();

// GET /api/customers — list / search customers with summary
router.get('/', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const onlyDue = req.query.onlyDue === 'true';

    const customers = await prisma.customer.findMany({
      where: {
        ...(onlyDue ? { totalDue: { gt: 0 } } : {}),
        ...(search
          ? {
              OR: [
                { name: { contains: search } },
                { phone: { contains: search } },
                { gstin: { contains: search } },
              ],
            }
          : {}),
      },
      include: {
        _count: { select: { invoices: true } },
      },
      orderBy: [{ totalDue: 'desc' }, { name: 'asc' }],
    });

    res.json({ customers });
  } catch (err) {
    next(err);
  }
});

// GET /api/customers/my-history — customer views own warranty & purchase history
router.get('/my-history', authenticate, async (req, res, next) => {
  try {
    if (!req.user.customerId) {
      return res.status(400).json({ error: 'No customer profile linked to this account' });
    }
    const customer = await prisma.customer.findUnique({
      where: { id: req.user.customerId },
      include: {
        invoices: {
          where: { status: { not: 'CANCELLED' } },
          orderBy: { date: 'desc' },
          include: {
            items: true,
          },
        },
      },
    });

    // Build item-level warranty list
    const warranties = [];
    for (const inv of customer?.invoices || []) {
      for (const item of inv.items) {
        const purchaseDate = new Date(inv.date);
        const expiryDate =
          item.warrantyMonths > 0
            ? new Date(new Date(purchaseDate).setMonth(purchaseDate.getMonth() + item.warrantyMonths))
            : null;
        warranties.push({
          invoiceNo: inv.invoiceNo,
          purchaseDate: inv.date,
          productName: item.productName,
          qty: item.qty,
          rate: item.rate,
          lineTotal: item.lineTotal,
          warrantyMonths: item.warrantyMonths,
          warrantyExpiry: expiryDate,
          isUnderWarranty: expiryDate ? expiryDate > new Date() : false,
        });
      }
    }

    res.json({ customer, warranties });
  } catch (err) {
    next(err);
  }
});

// GET /api/customers/:id — detail with purchase history, payments & dues
router.get('/:id', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        invoices: {
          orderBy: { date: 'desc' },
          include: { items: true, payments: true },
        },
        payments: {
          orderBy: { date: 'desc' },
        },
      },
    });
    if (!customer) return res.status(404).json({ error: 'Customer not found' });

    const totalSpent = customer.invoices
      .filter((i) => i.status !== 'CANCELLED')
      .reduce((s, i) => s + i.grandTotal, 0);

    res.json({ customer: { ...customer, totalSpent } });
  } catch (err) {
    next(err);
  }
});

// POST /api/customers — create new customer (also used inline on billing screen)
router.post('/', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const data = customerSchema.parse(req.body);
    const existing = await prisma.customer.findUnique({ where: { phone: data.phone } });
    if (existing) {
      return res.status(409).json({
        error: `Customer already exists with phone ${data.phone} (${existing.name})`,
        customer: existing,
      });
    }

    const customer = await prisma.customer.create({
      data: {
        name: data.name,
        phone: data.phone,
        email: data.email || null,
        address: data.address || null,
        state: data.state || 'Maharashtra',
        gstin: data.gstin || null,
      },
    });

    await logAudit(req.user.id, 'CREATE_CUSTOMER', 'Customer', customer.id, { name: customer.name, phone: customer.phone });
    res.status(201).json({ customer });
  } catch (err) {
    next(err);
  }
});

// PUT /api/customers/:id
router.put('/:id', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const data = customerSchema.partial().parse(req.body);
    const updated = await prisma.customer.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.phone !== undefined ? { phone: data.phone } : {}),
        ...(data.email !== undefined ? { email: data.email || null } : {}),
        ...(data.address !== undefined ? { address: data.address || null } : {}),
        ...(data.state !== undefined ? { state: data.state } : {}),
        ...(data.gstin !== undefined ? { gstin: data.gstin || null } : {}),
      },
    });
    res.json({ customer: updated });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
