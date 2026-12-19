# Maruti Electrical & Repair Center — Full-Stack Billing & Store App

A complete full-stack web application for an Indian electrical shop with **two portals** (**Admin/Staff Portal** + **Customer Portal**), **real SQLite/PostgreSQL database via Prisma ORM**, **automatic GST invoicing (CGST+SGST / IGST, inclusive/exclusive, target-total back-calculator)**, **atomic stock deduction & audit logs**, **A4 + 80mm thermal receipt printing + PDF download + WhatsApp sharing**, and **JWT role-based authentication**.

---

## Tech Stack
- **Frontend**: React 18, Vite, Tailwind CSS, React Router v6, Recharts, Lucide Icons, `jspdf` + `html2canvas` (PDF download), `react-hot-toast`
- **Backend**: Node.js, Express 4, Zod (input validation), `bcryptjs`, `jsonwebtoken`
- **Database**: Prisma ORM (`server/prisma/schema.prisma`) — preconfigured with **SQLite** (`file:./dev.db`) for zero-setup local start, and ready for **PostgreSQL** by changing `provider = "postgresql"` and `DATABASE_URL` in `.env`.

---

## Default Demo Logins
| Role | Email / Phone | Password | Access |
| :--- | :--- | :--- | :--- |
| **ADMIN** | `admin@marutielectrical.in` or `8638622914` | `Admin@123` | Full access (profit report, cancel invoice, settings, staff, backup) |
| **STAFF** | `staff@marutielectrical.in` or `9820000001` | `Staff@123` | Billing, inventory, customers, orders (no profit report, delete, or settings) |
| **CUSTOMER** | `ramesh@example.com` or `9820123456` | `Customer@123` | Catalog, enquiry cart, own invoices, warranty history, profile *(or use Phone + OTP login!)* |

---

## Setup & Run Instructions

### 1. Environment Configuration
Copy `server/.env.example` to `server/.env` (already created for local start):
```env
DATABASE_URL="file:./dev.db"
JWT_SECRET="your-strong-random-secret"
JWT_EXPIRES_IN="7d"
PORT=3000
CORS_ORIGIN="http://localhost:5173,http://localhost:3000"
OTP_DEMO_MODE="true"
```

### 2. Install Dependencies
```bash
npm run install:all
```

### 3. Run Migrations & Seed Database (~43 electrical products)
```bash
cd server
npx prisma migrate deploy
npx prisma generate
node prisma/seed.js
```

### 4. Build Frontend & Start Production Server
```bash
# From project root:
npm run build
npm start
```
Open:
- **Customer Portal**: `http://localhost:3000/customer`
- **Admin Portal**: `http://localhost:3000/admin`
- **Login**: `http://localhost:3000/login`

### Development Mode (Hot Reload)
Run backend and frontend in separate terminals:
```bash
npm run dev:server   # Express API on :3000
npm run dev:client   # Vite dev server on :5173 (proxies /api -> :3000)
```

### Switching to PostgreSQL
1. In `server/prisma/schema.prisma`, change `provider = "sqlite"` to `provider = "postgresql"`.
2. Update `DATABASE_URL` in `server/.env` to your PostgreSQL connection string.
3. Run `npx prisma migrate dev --name init && node prisma/seed.js`.

---

## API Routes List

### Auth (`/api/auth`)
- `POST /api/auth/login` — Login with email or phone + password
- `POST /api/auth/register` — Customer self-registration
- `POST /api/auth/request-otp` — Send OTP for customer phone login (demo mode returns `demoOtp`)
- `POST /api/auth/verify-otp` — Verify OTP and issue JWT
- `GET /api/auth/me` — Current user profile
- `PUT /api/auth/profile` — Update own profile & saved address
- `GET /api/auth/staff` *(ADMIN)* — List admin/staff accounts
- `POST /api/auth/staff` *(ADMIN)* — Create staff account
- `PATCH /api/auth/staff/:id` *(ADMIN)* — Activate/deactivate or reset password

### Products & Inventory (`/api/products`)
- `GET /api/products/categories` — List categories with product counts
- `POST /api/products/categories` *(ADMIN/STAFF)* — Add category
- `GET /api/products/catalog` — Public/Customer safe catalog (hides `purchasePrice` & exact `stockQty`)
- `GET /api/products/search-billing` *(ADMIN/STAFF)* — Fast searchable dropdown endpoint for billing
- `GET /api/products/stock-movements` *(ADMIN/STAFF)* — Stock audit log
- `GET /api/products` *(ADMIN/STAFF)* — Paginated, searchable, sortable, filterable inventory table
- `GET /api/products/:id` *(ADMIN/STAFF)* — Single product + movement history
- `POST /api/products` *(ADMIN/STAFF)* — Create product (also used by inline "+ Add new item" on billing screen)
- `PUT /api/products/:id` *(ADMIN/STAFF)* — Edit product (staff cannot edit `purchasePrice`)
- `POST /api/products/:id/stock` *(ADMIN/STAFF)* — Add stock (`PURCHASE` / `ADJUSTMENT` / `RETURN`)
- `DELETE /api/products/:id` *(ADMIN)* — Soft delete product

### Customers (`/api/customers`)
- `GET /api/customers` *(ADMIN/STAFF)* — List/search customers & pending dues
- `GET /api/customers/my-history` *(CUSTOMER)* — Own purchase & item-level warranty history
- `GET /api/customers/:id` *(ADMIN/STAFF)* — Full customer purchase & payment history
- `POST /api/customers` *(ADMIN/STAFF)* — Add new customer
- `PUT /api/customers/:id` *(ADMIN/STAFF)* — Edit customer

### Invoices & GST Billing (`/api/invoices`)
- `POST /api/invoices/back-calculate` *(ADMIN/STAFF)* — Target grand total → taxable value + GST breakup
- `GET /api/invoices/my` *(CUSTOMER)* — Own invoices only (cost hidden)
- `GET /api/invoices` *(ADMIN/STAFF)* — List/search/filter invoices
- `GET /api/invoices/:id` — Single invoice (role-protected: customers only see their own)
- `POST /api/invoices` *(ADMIN/STAFF)* — Create invoice inside an **atomic DB transaction** (prevents overselling, deducts stock, increments `total_sold`, logs `stock_movements`, updates customer dues)
- `PUT /api/invoices/:id` *(ADMIN/STAFF)* — Edit notes/payment mode
- `POST /api/invoices/:id/payments` *(ADMIN/STAFF)* — Record due payment (udhaar settlement)
- `POST /api/invoices/:id/cancel` *(ADMIN)* — Cancel invoice, atomically restore stock & log `RETURN` movement

### Order Requests (`/api/orders`)
- `POST /api/orders` *(CUSTOMER)* — Submit enquiry cart as order request
- `GET /api/orders/my` *(CUSTOMER)* — View own order requests
- `GET /api/orders` *(ADMIN/STAFF)* — List all order requests
- `PATCH /api/orders/:id/status` *(ADMIN/STAFF)* — Update status (`PENDING` / `CONVERTED` / `REJECTED`)

### Reports & Backup (`/api/reports`)
- `GET /api/reports/dashboard` *(ADMIN/STAFF)* — Today/monthly sales, low-stock alerts, top-selling, pending dues, 14-day sales chart
- `GET /api/reports/sales` *(ADMIN/STAFF)* — Daily/monthly sales report
- `GET /api/reports/gst` *(ADMIN/STAFF)* — Rate-wise & HSN-wise GST filing summary
- `GET /api/reports/stock` *(ADMIN/STAFF)* — Stock report & valuation
- `GET /api/reports/profit` *(ADMIN)* — Profit report (selling vs purchase cost)
- `GET /api/reports/audit-logs` *(ADMIN)* — Full audit trail
- `GET /api/reports/backup` *(ADMIN)* — Download full JSON database backup

### Settings (`/api/settings`)
- `GET /api/settings/public` — Public shop details
- `GET /api/settings` *(ADMIN/STAFF)* — Full settings
- `PUT /api/settings` *(ADMIN)* — Update shop settings, GSTIN, state, terms, logo, prefix
