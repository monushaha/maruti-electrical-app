const express = require('express');
const fs = require('fs');
const path = require('path');
const prisma = require('../prisma');
const { authenticate, requireRoles } = require('../middleware/auth');
const { round2 } = require('../utils/gst');

const router = express.Router();

// GET /api/reports/dashboard — KPIs + low-stock + top-selling + 14-day sales chart
router.get('/dashboard', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const fourteenDaysAgo = new Date(todayStart);
    fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 13);

    const [activeInvoices, products, dueAgg, pendingOrders] = await Promise.all([
      prisma.invoice.findMany({
        where: { status: { not: 'CANCELLED' }, date: { gte: monthStart < fourteenDaysAgo ? monthStart : fourteenDaysAgo } },
        select: { id: true, date: true, grandTotal: true, paidAmount: true, dueAmount: true },
      }),
      prisma.product.findMany({
        where: { isActive: true },
        include: { category: { select: { name: true } } },
      }),
      prisma.customer.aggregate({ _sum: { totalDue: true } }),
      prisma.orderRequest.count({ where: { status: 'PENDING' } }),
    ]);

    const todaySales = round2(
      activeInvoices.filter((i) => new Date(i.date) >= todayStart).reduce((s, i) => s + i.grandTotal, 0)
    );
    const todayBills = activeInvoices.filter((i) => new Date(i.date) >= todayStart).length;
    const monthlySales = round2(
      activeInvoices.filter((i) => new Date(i.date) >= monthStart).reduce((s, i) => s + i.grandTotal, 0)
    );
    const monthlyBills = activeInvoices.filter((i) => new Date(i.date) >= monthStart).length;

    const lowStockProducts = products
      .filter((p) => p.stockQty <= p.minStockAlert)
      .sort((a, b) => a.stockQty - b.stockQty)
      .slice(0, 10)
      .map((p) => ({
        id: p.id,
        name: p.name,
        sku: p.sku,
        category: p.category.name,
        stockQty: p.stockQty,
        minStockAlert: p.minStockAlert,
        unit: p.unit,
      }));

    const outOfStockCount = products.filter((p) => p.stockQty <= 0).length;

    const topSelling = [...products]
      .sort((a, b) => b.totalSold - a.totalSold)
      .slice(0, 8)
      .map((p) => ({
        id: p.id,
        name: p.name,
        sku: p.sku,
        totalSold: p.totalSold,
        stockQty: p.stockQty,
        unit: p.unit,
        revenue: round2(p.totalSold * p.sellingPrice),
      }));

    // Build 14-day sales chart array
    const chartMap = {};
    for (let i = 13; i >= 0; i--) {
      const d = new Date(todayStart);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      chartMap[key] = {
        date: key,
        label: d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }),
        sales: 0,
        bills: 0,
      };
    }
    for (const inv of activeInvoices) {
      const key = new Date(inv.date).toISOString().slice(0, 10);
      if (chartMap[key]) {
        chartMap[key].sales = round2(chartMap[key].sales + inv.grandTotal);
        chartMap[key].bills += 1;
      }
    }

    res.json({
      kpis: {
        todaySales,
        todayBills,
        monthlySales,
        monthlyBills,
        totalItems: products.length,
        lowStockCount: products.filter((p) => p.stockQty <= p.minStockAlert).length,
        outOfStockCount,
        pendingDues: round2(dueAgg._sum.totalDue || 0),
        pendingOrders,
      },
      lowStockProducts,
      topSelling,
      salesChart: Object.values(chartMap),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/sales — daily or monthly breakdown
router.get('/sales', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const mode = req.query.mode === 'monthly' ? 'monthly' : 'daily';
    const from = req.query.from ? new Date(req.query.from) : new Date(new Date().setDate(new Date().getDate() - 30));
    const to = req.query.to ? new Date(req.query.to) : new Date();
    to.setHours(23, 59, 59, 999);

    const invoices = await prisma.invoice.findMany({
      where: { status: { not: 'CANCELLED' }, date: { gte: from, lte: to } },
      orderBy: { date: 'asc' },
    });

    const buckets = {};
    for (const inv of invoices) {
      const d = new Date(inv.date);
      const key = mode === 'monthly' ? d.toISOString().slice(0, 7) : d.toISOString().slice(0, 10);
      if (!buckets[key]) {
        buckets[key] = { period: key, invoices: 0, taxable: 0, gst: 0, discount: 0, sales: 0, collected: 0, due: 0 };
      }
      buckets[key].invoices += 1;
      buckets[key].taxable = round2(buckets[key].taxable + inv.taxableAmount);
      buckets[key].gst = round2(buckets[key].gst + inv.cgst + inv.sgst + inv.igst);
      buckets[key].discount = round2(buckets[key].discount + inv.discount);
      buckets[key].sales = round2(buckets[key].sales + inv.grandTotal);
      buckets[key].collected = round2(buckets[key].collected + inv.paidAmount);
      buckets[key].due = round2(buckets[key].due + inv.dueAmount);
    }

    res.json({ rows: Object.values(buckets) });
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/gst — GST summary (rate-wise & HSN-wise for GST filing)
router.get('/gst', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const from = req.query.from ? new Date(req.query.from) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const to = req.query.to ? new Date(req.query.to) : new Date();
    to.setHours(23, 59, 59, 999);

    const items = await prisma.invoiceItem.findMany({
      where: {
        invoice: { status: { not: 'CANCELLED' }, date: { gte: from, lte: to } },
      },
      include: {
        invoice: { select: { invoiceNo: true, date: true, customer: { select: { name: true, gstin: true } } } },
      },
    });

    const byRate = {};
    const byHsn = {};
    let totalTaxable = 0;
    let totalCgst = 0;
    let totalSgst = 0;
    let totalIgst = 0;

    for (const item of items) {
      const rKey = `${item.gstRate}%`;
      if (!byRate[rKey]) byRate[rKey] = { gstRate: item.gstRate, taxable: 0, cgst: 0, sgst: 0, igst: 0, total: 0 };
      byRate[rKey].taxable = round2(byRate[rKey].taxable + item.taxableAmount);
      byRate[rKey].cgst = round2(byRate[rKey].cgst + item.cgst);
      byRate[rKey].sgst = round2(byRate[rKey].sgst + item.sgst);
      byRate[rKey].igst = round2(byRate[rKey].igst + item.igst);
      byRate[rKey].total = round2(byRate[rKey].total + item.lineTotal);

      const hKey = `${item.hsnCode || 'N/A'}_${item.gstRate}`;
      if (!byHsn[hKey]) byHsn[hKey] = { hsnCode: item.hsnCode || 'N/A', gstRate: item.gstRate, qty: 0, taxable: 0, cgst: 0, sgst: 0, igst: 0, total: 0 };
      byHsn[hKey].qty = round2(byHsn[hKey].qty + item.qty);
      byHsn[hKey].taxable = round2(byHsn[hKey].taxable + item.taxableAmount);
      byHsn[hKey].cgst = round2(byHsn[hKey].cgst + item.cgst);
      byHsn[hKey].sgst = round2(byHsn[hKey].sgst + item.sgst);
      byHsn[hKey].igst = round2(byHsn[hKey].igst + item.igst);
      byHsn[hKey].total = round2(byHsn[hKey].total + item.lineTotal);

      totalTaxable = round2(totalTaxable + item.taxableAmount);
      totalCgst = round2(totalCgst + item.cgst);
      totalSgst = round2(totalSgst + item.sgst);
      totalIgst = round2(totalIgst + item.igst);
    }

    res.json({
      totals: {
        taxable: totalTaxable,
        cgst: totalCgst,
        sgst: totalSgst,
        igst: totalIgst,
        totalGst: round2(totalCgst + totalSgst + totalIgst),
      },
      byRate: Object.values(byRate).sort((a, b) => a.gstRate - b.gstRate),
      byHsn: Object.values(byHsn).sort((a, b) => a.hsnCode.localeCompare(b.hsnCode)),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/stock — current stock & valuation
router.get('/stock', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    const products = await prisma.product.findMany({
      where: { isActive: true },
      include: { category: { select: { name: true } } },
      orderBy: { stockQty: 'asc' },
    });

    const isAdmin = req.user.role === 'ADMIN';
    let stockValueCost = 0;
    let stockValueRetail = 0;

    const rows = products.map((p) => {
      const costVal = round2(p.stockQty * p.purchasePrice);
      const retailVal = round2(p.stockQty * p.sellingPrice);
      stockValueCost = round2(stockValueCost + costVal);
      stockValueRetail = round2(stockValueRetail + retailVal);
      return {
        id: p.id,
        sku: p.sku,
        name: p.name,
        category: p.category.name,
        brand: p.brand,
        unit: p.unit,
        stockQty: p.stockQty,
        minStockAlert: p.minStockAlert,
        totalSold: p.totalSold,
        sellingPrice: p.sellingPrice,
        ...(isAdmin ? { purchasePrice: p.purchasePrice, stockValueCost: costVal } : {}),
        stockValueRetail: retailVal,
        status: p.stockQty <= 0 ? 'OUT_OF_STOCK' : p.stockQty <= p.minStockAlert ? 'LOW_STOCK' : 'IN_STOCK',
      };
    });

    res.json({
      rows,
      totals: {
        totalItems: rows.length,
        stockValueRetail,
        ...(isAdmin ? { stockValueCost } : {}),
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/profit — ADMIN ONLY! (selling vs purchase price)
router.get('/profit', authenticate, requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const from = req.query.from ? new Date(req.query.from) : new Date(new Date().setDate(new Date().getDate() - 30));
    const to = req.query.to ? new Date(req.query.to) : new Date();
    to.setHours(23, 59, 59, 999);

    const items = await prisma.invoiceItem.findMany({
      where: {
        invoice: { status: { not: 'CANCELLED' }, date: { gte: from, lte: to } },
      },
      include: {
        product: { select: { sku: true, name: true, category: { select: { name: true } } } },
      },
    });

    let totalRevenue = 0;
    let totalCost = 0;
    const byProduct = {};

    for (const item of items) {
      const revenue = item.taxableAmount;
      const cost = round2(item.qty * item.purchasePrice);
      const profit = round2(revenue - cost);

      totalRevenue = round2(totalRevenue + revenue);
      totalCost = round2(totalCost + cost);

      if (!byProduct[item.productId]) {
        byProduct[item.productId] = {
          productId: item.productId,
          sku: item.product?.sku || '',
          name: item.productName,
          category: item.product?.category?.name || '',
          qtySold: 0,
          revenue: 0,
          cost: 0,
          profit: 0,
        };
      }
      byProduct[item.productId].qtySold = round2(byProduct[item.productId].qtySold + item.qty);
      byProduct[item.productId].revenue = round2(byProduct[item.productId].revenue + revenue);
      byProduct[item.productId].cost = round2(byProduct[item.productId].cost + cost);
      byProduct[item.productId].profit = round2(byProduct[item.productId].profit + profit);
    }

    const totalProfit = round2(totalRevenue - totalCost);
    const marginPercent = totalRevenue > 0 ? round2((totalProfit / totalRevenue) * 100) : 0;

    res.json({
      totals: { totalRevenue, totalCost, totalProfit, marginPercent },
      rows: Object.values(byProduct).sort((a, b) => b.profit - a.profit),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/audit-logs — ADMIN only
router.get('/audit-logs', authenticate, requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const logs = await prisma.auditLog.findMany({
      include: { user: { select: { name: true, role: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

// GET /api/reports/backup — Download full JSON backup of all database tables (ADMIN only)
router.get('/backup', authenticate, requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const [settings, categories, products, customers, invoices, invoiceItems, payments, stockMovements, orderRequests, auditLogs] =
      await Promise.all([
        prisma.setting.findMany(),
        prisma.category.findMany(),
        prisma.product.findMany(),
        prisma.customer.findMany(),
        prisma.invoice.findMany(),
        prisma.invoiceItem.findMany(),
        prisma.payment.findMany(),
        prisma.stockMovement.findMany(),
        prisma.orderRequest.findMany({ include: { items: true } }),
        prisma.auditLog.findMany(),
      ]);

    const backup = {
      exportedAt: new Date().toISOString(),
      app: 'Maruti Electrical & Repair Center',
      data: { settings, categories, products, customers, invoices, invoiceItems, payments, stockMovements, orderRequests, auditLogs },
    };

    const stamp = new Date().toISOString().slice(0, 10);
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="maruti-electrical-backup-${stamp}.json"`);
    res.send(JSON.stringify(backup, null, 2));
  } catch (err) {
    next(err);
  }
});

module.exports = router;
