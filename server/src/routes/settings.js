const express = require('express');
const prisma = require('../prisma');
const { authenticate, requireRoles, logAudit } = require('../middleware/auth');
const { optionalGstinSchema } = require('../utils/validators');

const router = express.Router();

// GET /api/settings/public — safe shop info for headers, customer portal, print
router.get('/public', async (req, res, next) => {
  try {
    let setting = await prisma.setting.findUnique({ where: { id: 1 } });
    if (!setting) {
      setting = await prisma.setting.create({ data: { id: 1 } });
    }
    res.json({ settings: setting });
  } catch (err) {
    next(err);
  }
});

// GET /api/settings
router.get('/', authenticate, requireRoles('ADMIN', 'STAFF'), async (req, res, next) => {
  try {
    let setting = await prisma.setting.findUnique({ where: { id: 1 } });
    if (!setting) setting = await prisma.setting.create({ data: { id: 1 } });
    res.json({ settings: setting });
  } catch (err) {
    next(err);
  }
});

// PUT /api/settings — ADMIN only
router.put('/', authenticate, requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const { shopName, tagline, phone, email, address, state, gstin, logoUrl, upiId, invoicePrefix, defaultGst, lowStockThreshold, terms } = req.body;
    const validGstin = gstin !== undefined ? optionalGstinSchema.parse(gstin) : undefined;

    const updated = await prisma.setting.upsert({
      where: { id: 1 },
      update: {
        ...(shopName !== undefined ? { shopName: String(shopName).trim() } : {}),
        ...(tagline !== undefined ? { tagline: String(tagline).trim() } : {}),
        ...(phone !== undefined ? { phone: String(phone).trim() } : {}),
        ...(email !== undefined ? { email: String(email).trim() } : {}),
        ...(address !== undefined ? { address: String(address).trim() } : {}),
        ...(state !== undefined ? { state: String(state).trim() } : {}),
        ...(validGstin !== undefined ? { gstin: validGstin || '' } : {}),
        ...(logoUrl !== undefined ? { logoUrl: logoUrl ? String(logoUrl).trim() : null } : {}),
        ...(upiId !== undefined ? { upiId: String(upiId).trim() } : {}),
        ...(invoicePrefix !== undefined ? { invoicePrefix: String(invoicePrefix).trim().toUpperCase() || 'INV' } : {}),
        ...(defaultGst !== undefined ? { defaultGst: Number(defaultGst) } : {}),
        ...(lowStockThreshold !== undefined ? { lowStockThreshold: Number(lowStockThreshold) } : {}),
        ...(terms !== undefined ? { terms: String(terms) } : {}),
      },
      create: { id: 1 },
    });

    await logAudit(req.user.id, 'UPDATE_SETTINGS', 'Setting', 1);
    res.json({ settings: updated });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
