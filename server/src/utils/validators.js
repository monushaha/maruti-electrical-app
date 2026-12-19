const { z } = require('zod');

const PHONE_REGEX = /^[6-9]\d{9}$/;
const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

const phoneSchema = z
  .string()
  .transform((v) => v.replace(/\D/g, '').slice(-10))
  .refine((v) => /^\d{10}$/.test(v), 'Phone number must be exactly 10 digits');

const optionalGstinSchema = z
  .string()
  .optional()
  .nullable()
  .transform((v) => (v ? v.trim().toUpperCase() : null))
  .refine((v) => !v || GSTIN_REGEX.test(v), 'Invalid GSTIN format (e.g. 27AABCM1234F1Z5)');

const productSchema = z.object({
  name: z.string().trim().min(2, 'Product name is required').max(200),
  sku: z.string().trim().min(1).max(60).optional(),
  categoryId: z.coerce.number().int().positive('Category is required'),
  brand: z.string().trim().max(80).optional().default('Generic'),
  unit: z.enum(['pcs', 'meter', 'box', 'coil', 'set']).default('pcs'),
  purchasePrice: z.coerce.number().min(0, 'Purchase price cannot be negative').default(0),
  sellingPrice: z.coerce.number().min(0, 'Selling price cannot be negative'),
  gstRate: z.coerce.number().refine((v) => [0, 5, 12, 18, 28].includes(v), 'GST rate must be 0, 5, 12, 18, or 28'),
  hsnCode: z.string().trim().max(16).optional().default('8536'),
  stockQty: z.coerce.number().min(0, 'Stock quantity cannot be negative').default(0),
  minStockAlert: z.coerce.number().min(0).default(5),
  warrantyMonths: z.coerce.number().int().min(0).max(120).optional().default(0),
});

const customerSchema = z.object({
  name: z.string().trim().min(2, 'Customer name is required').max(150),
  phone: phoneSchema,
  email: z.string().trim().email('Invalid email').optional().nullable().or(z.literal('')),
  address: z.string().trim().max(400).optional().nullable(),
  state: z.string().trim().min(2).max(80).optional().default('Maharashtra'),
  gstin: optionalGstinSchema,
});

const invoiceSchema = z.object({
  customerId: z.coerce.number().int().positive('Customer is required'),
  items: z
    .array(
      z.object({
        productId: z.coerce.number().int().positive(),
        qty: z.coerce.number().positive('Quantity must be greater than 0'),
        rate: z.coerce.number().min(0, 'Rate cannot be negative'),
        gstRate: z.coerce.number().refine((v) => [0, 5, 12, 18, 28].includes(v)).optional(),
      })
    )
    .min(1, 'At least one item is required'),
  discountType: z.enum(['flat', 'percent']).default('flat'),
  discountValue: z.coerce.number().min(0).default(0),
  isGstInclusive: z.boolean().default(false),
  paymentMode: z.enum(['CASH', 'UPI', 'CARD', 'CREDIT']).default('CASH'),
  paidAmount: z.coerce.number().min(0, 'Paid amount cannot be negative'),
  notes: z.string().max(500).optional().nullable(),
  date: z.string().optional(),
});

const paymentSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be greater than 0'),
  mode: z.enum(['CASH', 'UPI', 'CARD']).default('CASH'),
  notes: z.string().max(300).optional().nullable(),
});

const stockAdjustmentSchema = z.object({
  type: z.enum(['PURCHASE', 'ADJUSTMENT', 'RETURN']).default('PURCHASE'),
  qty: z.coerce.number().refine((v) => v !== 0, 'Quantity cannot be zero'),
  notes: z.string().max(300).optional().nullable(),
  referenceId: z.string().max(80).optional().nullable(),
  purchasePrice: z.coerce.number().min(0).optional(),
});

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120),
  phone: phoneSchema,
  email: z.string().trim().email('Invalid email').optional().nullable().or(z.literal('')),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  address: z.string().trim().max(400).optional().nullable(),
  state: z.string().trim().max(80).optional().default('Maharashtra'),
  gstin: optionalGstinSchema,
});

const orderRequestSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.coerce.number().int().positive(),
        qty: z.coerce.number().positive('Quantity must be greater than 0'),
      })
    )
    .min(1, 'Cart cannot be empty'),
  address: z.string().trim().max(400).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

module.exports = {
  PHONE_REGEX,
  GSTIN_REGEX,
  phoneSchema,
  optionalGstinSchema,
  productSchema,
  customerSchema,
  invoiceSchema,
  paymentSchema,
  stockAdjustmentSchema,
  registerSchema,
  orderRequestSchema,
};
