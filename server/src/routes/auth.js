const express = require('express');
const bcrypt = require('bcryptjs');
const prisma = require('../prisma');
const { signToken, authenticate, requireRoles, logAudit } = require('../middleware/auth');
const { phoneSchema, registerSchema } = require('../utils/validators');

const router = express.Router();

// POST /api/auth/login — email OR phone + password
router.post('/login', async (req, res, next) => {
  try {
    const identifier = String(req.body.identifier || req.body.email || req.body.phone || '').trim();
    const password = String(req.body.password || '');

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Email/phone and password are required' });
    }

    const digits = identifier.replace(/\D/g, '').slice(-10);
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { email: identifier.toLowerCase() },
          ...(digits.length === 10 ? [{ phone: digits }] : []),
        ],
      },
      include: { customer: true },
    });

    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid credentials or inactive account' });
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = signToken(user);
    await logAudit(user.id, 'LOGIN', 'User', user.id, { role: user.role });

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        customerId: user.customerId,
        customer: user.customer,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/register — customer self-registration
router.post('/register', async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const email = data.email ? data.email.toLowerCase() : null;

    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ phone: data.phone }, ...(email ? [{ email }] : [])],
      },
    });
    if (existingUser) {
      return res.status(409).json({ error: 'An account with this phone or email already exists' });
    }

    const passwordHash = await bcrypt.hash(data.password, 10);

    const result = await prisma.$transaction(async (tx) => {
      // Link existing customer record if phone matches (e.g., created previously by shop admin!)
      let customer = await tx.customer.findUnique({ where: { phone: data.phone } });
      if (!customer) {
        customer = await tx.customer.create({
          data: {
            name: data.name,
            phone: data.phone,
            email,
            address: data.address || null,
            state: data.state || 'Maharashtra',
            gstin: data.gstin || null,
          },
        });
      }
      const user = await tx.user.create({
        data: {
          name: data.name,
          phone: data.phone,
          email,
          passwordHash,
          role: 'CUSTOMER',
          customerId: customer.id,
        },
        include: { customer: true },
      });
      return user;
    });

    const token = signToken(result);
    res.status(201).json({
      token,
      user: {
        id: result.id,
        name: result.name,
        email: result.email,
        phone: result.phone,
        role: result.role,
        customerId: result.customerId,
        customer: result.customer,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/request-otp — Customer phone + OTP login (OTP returned only in demo mode)
router.post('/request-otp', async (req, res, next) => {
  try {
    const phone = phoneSchema.parse(String(req.body.phone || ''));
    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const expires = new Date(Date.now() + 5 * 60 * 1000);

    let user = await prisma.user.findUnique({ where: { phone } });
    if (!user) {
      // Create customer + user automatically on first OTP login
      const dummyHash = await bcrypt.hash(Math.random().toString(36), 8);
      user = await prisma.$transaction(async (tx) => {
        let customer = await tx.customer.findUnique({ where: { phone } });
        if (!customer) {
          customer = await tx.customer.create({
            data: { name: `Customer ${phone.slice(-4)}`, phone, state: 'Maharashtra' },
          });
        }
        return tx.user.create({
          data: {
            name: customer.name,
            phone,
            email: customer.email || null,
            passwordHash: dummyHash,
            role: 'CUSTOMER',
            customerId: customer.id,
            otpCode: otp,
            otpExpiresAt: expires,
          },
        });
      });
    } else {
      if (user.role !== 'CUSTOMER') {
        return res.status(400).json({ error: 'OTP login is only available for customer accounts' });
      }
      await prisma.user.update({
        where: { id: user.id },
        data: { otpCode: otp, otpExpiresAt: expires },
      });
    }

    const demoMode = process.env.OTP_DEMO_MODE === 'true';
    if (demoMode) console.log(`[OTP] Phone: ${phone} | Code: ${otp}`);
    res.json({
      message: 'OTP sent successfully',
      ...(demoMode ? { demoOtp: otp, note: 'Demo mode: OTP returned for testing (integrate SMS provider in production)' } : {}),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/verify-otp
router.post('/verify-otp', async (req, res, next) => {
  try {
    const phone = phoneSchema.parse(String(req.body.phone || ''));
    const otp = String(req.body.otp || '').trim();
    if (!otp) return res.status(400).json({ error: 'OTP code is required' });

    const user = await prisma.user.findUnique({
      where: { phone },
      include: { customer: true },
    });

    if (!user || user.role !== 'CUSTOMER') {
      return res.status(404).json({ error: 'Customer account not found' });
    }
    if (!user.otpCode || user.otpCode !== otp) {
      return res.status(400).json({ error: 'Invalid OTP code' });
    }
    if (!user.otpExpiresAt || new Date() > new Date(user.otpExpiresAt)) {
      return res.status(400).json({ error: 'OTP has expired. Please request a new one.' });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { otpCode: null, otpExpiresAt: null },
    });

    const token = signToken(user);
    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        customerId: user.customerId,
        customer: user.customer,
      },
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        customerId: true,
        customer: true,
      },
    });
    res.json({ user });
  } catch (err) {
    next(err);
  }
});

// PUT /api/auth/profile — update own profile (name, email, address, state, gstin)
router.put('/profile', authenticate, async (req, res, next) => {
  try {
    const { name, email, address, state, gstin } = req.body;
    const updatedUser = await prisma.user.update({
      where: { id: req.user.id },
      data: {
        ...(name ? { name: String(name).trim() } : {}),
        ...(email !== undefined ? { email: email ? String(email).trim().toLowerCase() : null } : {}),
      },
      select: { id: true, name: true, email: true, phone: true, role: true, customerId: true },
    });

    let customer = null;
    if (req.user.customerId) {
      customer = await prisma.customer.update({
        where: { id: req.user.customerId },
        data: {
          ...(name ? { name: String(name).trim() } : {}),
          ...(email !== undefined ? { email: email ? String(email).trim().toLowerCase() : null } : {}),
          ...(address !== undefined ? { address: address ? String(address).trim() : null } : {}),
          ...(state ? { state: String(state).trim() } : {}),
          ...(gstin !== undefined ? { gstin: gstin ? String(gstin).trim().toUpperCase() : null } : {}),
        },
      });
    }

    res.json({ user: { ...updatedUser, customer } });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/staff — list admin/staff accounts (ADMIN only)
router.get('/staff', authenticate, requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const staff = await prisma.user.findMany({
      where: { role: { in: ['ADMIN', 'STAFF'] } },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });
    res.json({ staff });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/staff — create staff account (ADMIN only)
router.post('/staff', authenticate, requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const data = registerSchema.parse(req.body);
    const role = req.body.role === 'ADMIN' ? 'ADMIN' : 'STAFF';
    const passwordHash = await bcrypt.hash(data.password, 10);

    const created = await prisma.user.create({
      data: {
        name: data.name,
        phone: data.phone,
        email: data.email ? data.email.toLowerCase() : null,
        passwordHash,
        role,
      },
      select: { id: true, name: true, email: true, phone: true, role: true, isActive: true, createdAt: true },
    });

    await logAudit(req.user.id, 'CREATE_STAFF', 'User', created.id, { role, phone: created.phone });
    res.status(201).json({ staff: created });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/auth/staff/:id — toggle active status (ADMIN only)
router.patch('/staff/:id', authenticate, requireRoles('ADMIN'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (id === req.user.id) {
      return res.status(400).json({ error: 'Cannot deactivate your own account' });
    }
    const data = {};
    if (typeof req.body.isActive === 'boolean') data.isActive = req.body.isActive;
    if (req.body.role && ['ADMIN', 'STAFF'].includes(req.body.role)) data.role = req.body.role;
    if (req.body.password && req.body.password.length >= 6) {
      data.passwordHash = await bcrypt.hash(req.body.password, 10);
    }

    const updated = await prisma.user.update({
      where: { id },
      data,
      select: { id: true, name: true, email: true, phone: true, role: true, isActive: true },
    });
    res.json({ staff: updated });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
