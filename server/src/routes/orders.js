const express = require('express');
const prisma = require('../prisma');
const { authenticate, requireRoles, logAudit } = require('../middleware/auth');
const { orderRequestSchema } = require('../utils/validators');

const router = express.Router();

// POST /api/orders — customer places an enquiry / order request from cart
router.post('/', authenticate, async (req, res, next) => {
  try {
    if (!req.user.customerId) {
      return res.status(400).json({ error: 'Only customer accounts can place order requests' });
    }
    const parsed = orderRequestSchema.parse(req.body);

    const created = await prisma.$transaction(async (tx) => {
      const year = new Date().getFullYear();
      const count = (await tx.orderRequest.count()) + 1;
      const requestNo = `REQ-${year}-${String(count).padStart(4, '0')}`;

      const itemRows = [];
      for (const item of parsed.items) {
        const product = await tx.product.findUnique({ where: { id: item.productId } });
        if (!product || !product.isActive) {
          const err = new Error(`Product ID ${item.productId} is no longer available`);
          err.statusCode = 404;
          throw err;
        }
        itemRows.push({
          productId: product.id,
          qty: item.qty,
          rate: product.sellingPrice,
        });
      }

      return tx.orderRequest.create({
        data: {
          requestNo,
          customerId: req.user.customerId,
          status: 'PENDING',
          address: parsed.address || null,
          notes: parsed.notes || null,
          items: { create: itemRows },
        },
        include: {
          items: {
            include: {
              product: { select: { id: true, name: true, sku: true, unit: true, gstRate: true, hsnCode: true } },
            },
          },
        },
      });
    });

    await logAudit(req.user.id, 'CREATE_ORDER_REQUEST', 'OrderRequest', created.requestNo);
    res.status(201).json({ order: created });
  } catch (err) {
    next(err);
  }
});

// GET /api/orders/my — customer views own order requests
router.get('/my', authenticate, async (req, res, next) => {
  try {
    if (!req.user.customerId) return res.json({ orders: [] });
    const orders = await prisma.orderRequest.findMany({
      where: { customerId: req.user.customerId },
      include: {
        items: {
          include: {
            product: { select: { id: true, name: true, sku: true, unit: true, gstRate: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ orders });
  } catch (err) {
    next(err);
  }
});

// GET /api/orders — admin/staff views all order requests
router.get('/', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const status = String(req.query.status || '').trim();
    const orders = await prisma.orderRequest.findMany({
      where: status && status !== 'ALL' ? { status } : {},
      include: {
        customer: { select: { id: true, name: true, phone: true, address: true, state: true, gstin: true } },
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                sku: true,
                unit: true,
                sellingPrice: true,
                gstRate: true,
                hsnCode: true,
                stockQty: true,
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ orders });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/orders/:id/status — reject or update order status
router.patch('/:id/status', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const status = String(req.body.status || '');
    if (!['PENDING', 'CONVERTED', 'REJECTED'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }
    const updated = await prisma.orderRequest.update({
      where: { id },
      data: { status },
    });
    await logAudit(req.user.id, 'UPDATE_ORDER_STATUS', 'OrderRequest', updated.requestNo, { status });
    res.json({ order: updated });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
