const express = require('express');
const prisma = require('../prisma');
const { authenticate, requireRoles, logAudit } = require('../middleware/auth');
const { productSchema, stockAdjustmentSchema } = require('../utils/validators');

const router = express.Router();

function getStockStatus(stockQty, minStockAlert) {
  if (stockQty <= 0) return 'OUT_OF_STOCK';
  if (stockQty <= minStockAlert) return 'LOW_STOCK';
  return 'IN_STOCK';
}

// ==========================================
// CATEGORIES
// ==========================================

// GET /api/products/categories
router.get('/categories', async (req, res, next) => {
  try {
    const categories = await prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { products: { where: { isActive: true } } } },
      },
    });
    res.json({ categories });
  } catch (err) {
    next(err);
  }
});

// POST /api/products/categories
router.post('/categories', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const description = req.body.description ? String(req.body.description).trim() : null;
    if (!name) return res.status(400).json({ error: 'Category name is required' });

    const category = await prisma.category.create({ data: { name, description } });
    res.status(201).json({ category });
  } catch (err) {
    next(err);
  }
});

// ==========================================
// STOCK MOVEMENTS (Admin / Staff)
// ==========================================

// GET /api/products/stock-movements
router.get('/stock-movements', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const productId = req.query.productId ? Number(req.query.productId) : undefined;
    const type = req.query.type || undefined;
    const limit = Math.min(200, Number(req.query.limit) || 100);

    const movements = await prisma.stockMovement.findMany({
      where: {
        ...(productId ? { productId } : {}),
        ...(type ? { type } : {}),
      },
      include: {
        product: { select: { id: true, name: true, sku: true, unit: true } },
      },
      orderBy: { date: 'desc' },
      take: limit,
    });
    res.json({ movements });
  } catch (err) {
    next(err);
  }
});

// ==========================================
// CUSTOMER CATALOG (Public / Safe Fields ONLY — no purchasePrice, no exact stockQty!)
// ==========================================

// GET /api/products/catalog
router.get('/catalog', async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : undefined;
    const sort = String(req.query.sort || 'name_asc');
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 24));

    const where = {
      isActive: true,
      ...(categoryId ? { categoryId } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { brand: { contains: search } },
              { sku: { contains: search } },
            ],
          }
        : {}),
    };

    const orderBy =
      sort === 'price_asc'
        ? { sellingPrice: 'asc' }
        : sort === 'price_desc'
          ? { sellingPrice: 'desc' }
          : sort === 'popular'
            ? { totalSold: 'desc' }
            : { name: 'asc' };

    const [total, rows] = await Promise.all([
      prisma.product.count({ where }),
      prisma.product.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit,
        select: {
          id: true,
          name: true,
          sku: true,
          brand: true,
          unit: true,
          sellingPrice: true,
          gstRate: true,
          hsnCode: true,
          stockQty: true, // mapped to boolean/status only, never returned directly!
          warrantyMonths: true,
          category: { select: { id: true, name: true } },
        },
      }),
    ]);

    const products = rows.map(({ stockQty, ...rest }) => ({
      ...rest,
      inStock: stockQty > 0,
      stockStatus: stockQty > 0 ? 'IN_STOCK' : 'OUT_OF_STOCK',
    }));

    res.json({
      products,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
});

// ==========================================
// ADMIN / STAFF PRODUCTS & INVENTORY
// ==========================================

// GET /api/products — full inventory table (search, filter, sort, pagination)
router.get('/', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : undefined;
    const status = String(req.query.status || '').trim(); // IN_STOCK | LOW_STOCK | OUT_OF_STOCK
    const includeInactive = req.query.includeInactive === 'true';
    const sortBy = String(req.query.sortBy || 'name');
    const sortDir = req.query.sortDir === 'desc' ? 'desc' : 'asc';
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 20));

    const where = {
      ...(includeInactive ? {} : { isActive: true }),
      ...(categoryId ? { categoryId } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { sku: { contains: search } },
              { brand: { contains: search } },
              { hsnCode: { contains: search } },
            ],
          }
        : {}),
    };

    const allowedSort = ['name', 'sellingPrice', 'purchasePrice', 'stockQty', 'totalSold', 'createdAt'];
    const orderBy = allowedSort.includes(sortBy) ? { [sortBy]: sortDir } : { name: 'asc' };

    const allMatching = await prisma.product.findMany({
      where,
      orderBy,
      include: { category: { select: { id: true, name: true } } },
    });

    const enriched = allMatching
      .map((p) => {
        const computedStatus = getStockStatus(p.stockQty, p.minStockAlert);
        const item = { ...p, status: computedStatus };
        // Hide purchasePrice from STAFF
        if (req.user.role !== 'ADMIN') {
          delete item.purchasePrice;
        }
        return item;
      })
      .filter((p) => (!status || status === 'ALL' ? true : p.status === status));

    const total = enriched.length;
    const paged = enriched.slice((page - 1) * limit, page * limit);

    res.json({
      products: paged,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/products/search-billing — lightweight fast dropdown search for billing screen
router.get('/search-billing', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const products = await prisma.product.findMany({
      where: {
        isActive: true,
        ...(q
          ? {
              OR: [
                { name: { contains: q } },
                { sku: { contains: q } },
                { brand: { contains: q } },
              ],
            }
          : {}),
      },
      include: { category: { select: { id: true, name: true } } },
      orderBy: [{ totalSold: 'desc' }, { name: 'asc' }],
      take: 30,
    });

    const safe = products.map((p) => ({
      id: p.id,
      name: p.name,
      sku: p.sku,
      brand: p.brand,
      unit: p.unit,
      sellingPrice: p.sellingPrice,
      gstRate: p.gstRate,
      hsnCode: p.hsnCode,
      stockQty: p.stockQty,
      minStockAlert: p.minStockAlert,
      warrantyMonths: p.warrantyMonths,
      categoryId: p.categoryId,
      categoryName: p.category.name,
      status: getStockStatus(p.stockQty, p.minStockAlert),
    }));

    res.json({ products: safe });
  } catch (err) {
    next(err);
  }
});

// GET /api/products/:id
router.get('/:id', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        category: true,
        stockMovements: { orderBy: { date: 'desc' }, take: 30 },
      },
    });
    if (!product) return res.status(404).json({ error: 'Product not found' });
    const data = { ...product, status: getStockStatus(product.stockQty, product.minStockAlert) };
    if (req.user.role !== 'ADMIN') delete data.purchasePrice;
    res.json({ product: data });
  } catch (err) {
    next(err);
  }
});

// POST /api/products — create product (also used by "+ Add new item" quick form on billing screen)
router.post('/', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const parsed = productSchema.parse(req.body);
    // Auto-generate SKU if omitted
    let sku = parsed.sku;
    if (!sku) {
      const cat = await prisma.category.findUnique({ where: { id: parsed.categoryId } });
      const prefix = (cat?.name || 'PRD').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'PRD';
      const count = (await prisma.product.count()) + 1001;
      sku = `${prefix}-${count}-${Math.floor(10 + Math.random() * 89)}`;
    }

    const created = await prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          name: parsed.name,
          sku,
          categoryId: parsed.categoryId,
          brand: parsed.brand,
          unit: parsed.unit,
          purchasePrice: parsed.purchasePrice,
          sellingPrice: parsed.sellingPrice,
          gstRate: parsed.gstRate,
          hsnCode: parsed.hsnCode,
          stockQty: parsed.stockQty,
          minStockAlert: parsed.minStockAlert,
          warrantyMonths: parsed.warrantyMonths || 0,
        },
        include: { category: { select: { id: true, name: true } } },
      });

      if (parsed.stockQty > 0) {
        await tx.stockMovement.create({
          data: {
            productId: product.id,
            type: 'PURCHASE',
            qty: parsed.stockQty,
            previousQty: 0,
            newQty: parsed.stockQty,
            referenceId: 'OPENING-STOCK',
            notes: 'Opening stock added on product creation',
            userId: req.user.id,
          },
        });
      }
      return product;
    });

    await logAudit(req.user.id, 'CREATE_PRODUCT', 'Product', created.id, { name: created.name, sku: created.sku });
    res.status(201).json({
      product: { ...created, status: getStockStatus(created.stockQty, created.minStockAlert) },
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/products/:id — edit product
router.put('/:id', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'Product not found' });

    const parsed = productSchema.partial().parse(req.body);
    const updateData = { ...parsed };
    // Staff cannot alter purchase price
    if (req.user.role !== 'ADMIN') {
      delete updateData.purchasePrice;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const product = await tx.product.update({
        where: { id },
        data: updateData,
        include: { category: { select: { id: true, name: true } } },
      });
      if (parsed.stockQty !== undefined && parsed.stockQty !== existing.stockQty) {
        const diff = parsed.stockQty - existing.stockQty;
        await tx.stockMovement.create({
          data: {
            productId: id,
            type: 'ADJUSTMENT',
            qty: Math.abs(diff),
            previousQty: existing.stockQty,
            newQty: parsed.stockQty,
            referenceId: 'MANUAL-EDIT',
            notes: `Stock adjusted from ${existing.stockQty} to ${parsed.stockQty}`,
            userId: req.user.id,
          },
        });
      }
      return product;
    });

    await logAudit(req.user.id, 'UPDATE_PRODUCT', 'Product', id, { fields: Object.keys(updateData) });
    res.json({ product: { ...updated, status: getStockStatus(updated.stockQty, updated.minStockAlert) } });
  } catch (err) {
    next(err);
  }
});

// POST /api/products/:id/stock — Add stock (Purchase / Adjustment / Return)
router.post('/:id/stock', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const parsed = stockAdjustmentSchema.parse(req.body);

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.product.findUnique({ where: { id } });
      if (!existing) {
        const err = new Error('Product not found');
        err.statusCode = 404;
        throw err;
      }

      // PURCHASE & RETURN always add; ADJUSTMENT supports +/- delta
      const delta = parsed.type === 'ADJUSTMENT' ? parsed.qty : Math.abs(parsed.qty);
      const newQty = Math.round((existing.stockQty + delta) * 1000) / 1000;
      if (newQty < 0) {
        const err = new Error(`Stock cannot go negative (current: ${existing.stockQty})`);
        err.statusCode = 400;
        throw err;
      }

      const updateFields = { stockQty: newQty };
      if (parsed.purchasePrice !== undefined && req.user.role === 'ADMIN') {
        updateFields.purchasePrice = parsed.purchasePrice;
      }

      const updated = await tx.product.update({
        where: { id },
        data: updateFields,
        include: { category: { select: { id: true, name: true } } },
      });

      const movement = await tx.stockMovement.create({
        data: {
          productId: id,
          type: parsed.type,
          qty: Math.abs(delta),
          previousQty: existing.stockQty,
          newQty,
          referenceId: parsed.referenceId || parsed.type,
          notes: parsed.notes || `${parsed.type} entry`,
          userId: req.user.id,
        },
      });

      return { product: updated, movement };
    });

    await logAudit(req.user.id, `STOCK_${parsed.type}`, 'Product', id, {
      qty: parsed.qty,
      newQty: result.product.stockQty,
    });

    res.json({
      product: { ...result.product, status: getStockStatus(result.product.stockQty, result.product.minStockAlert) },
      movement: result.movement,
    });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/products/:id — Soft delete (ADMIN only)
router.delete('/:id', authenticate, requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    const updated = await prisma.product.update({
      where: { id },
      data: { isActive: false },
    });
    await logAudit(req.user.id, 'DELETE_PRODUCT', 'Product', id, { name: updated.name });
    res.json({ message: 'Product deactivated (soft deleted)', product: updated });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
