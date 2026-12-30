# ARCHITECTURE.md — VISTORA E-Commerce Platform

> **Last Updated:** 2026-12-04
> **Status:** Phase 1 Admin Panel Implemented (`client/src/`) — Pending Manual Supabase SQL Execution

---

## 1. Phase 1 Admin Panel Architecture

- **Frontend Stack:** React 19 + Vite 6 + **JavaScript / JSX** (Admin Panel) + Tailwind CSS v4 + TanStack Query v5 + React Router v7 + `@supabase/supabase-js` + `lucide-react`.
- **Styling & Design System:** Uses VISTORA's WCAG 2.2 AA editorial palette (`client/src/styles/tokens.css`, `global.css`) — Warm Ivory (`#fbf7f4`), Cream (`#f5ece6`), Paper (`#fffdfc`), Blush (`#f6e2e5`), Sand (`#dfcfc3`), Rose Gold Dark (`#733b43`), Ink (`#2b2124`), `Cormorant Garamond` headings, and `DM Sans` UI text.
- **Direct Supabase Security Model (No Service-Role Key in Frontend):**
  - Browser Supabase client (`client/src/lib/supabase.ts`) uses ONLY `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`.
  - Admin modules in `client/src/services/*.js` execute RLS-protected table queries, Supabase Storage uploads/cleanup, and `SECURITY DEFINER` PostgreSQL RPCs (`get_my_admin_context`, `get_dashboard_summary`, `adjust_inventory`, `receive_purchase_order`, `validate_coupon_code`, `update_order_status`, `update_product_pricing`, `assign_user_role`, `log_admin_activity`).
- **Code Splitting:** `/admin/*` routes are lazy-loaded via `React.lazy` in `client/src/App.tsx` and rendered inside a dedicated `AdminLayout` (`AdminRoutes.jsx`), separate from the storefront shell.
- **Existing `server/` Express Workspace:** Preserved intact at `server/` for future checkout, payment gateway webhooks, and PDF invoice generation phases.

---

## 2. Admin Module Map (`client/src/`)

- `contexts/AdminAuthContext.jsx` — Session listener, `get_my_admin_context()`, `can(resource, action)` permission evaluator, password reset.
- `contexts/ToastContext.jsx` — Accessible status toast system.
- `routes/ProtectedAdminRoute.jsx` & `routes/AdminRoutes.jsx` — Route & permission guards.
- `layouts/AdminLayout.jsx` — Responsive sidebar + mobile drawer + topbar + unread notification counter.
- `components/admin/AdminUI.jsx` — Reusable UI primitives (`PageHeader`, `StatCard`, `DataTable`, `Pagination`, `SearchFilterBar`, `Modal`, `ConfirmDialog`, `StatusBadge`, `ImageUploadBox`, form controls).
- `services/` — `supabaseService.js`, `dashboardService.js`, `catalogService.js`, `supplierService.js`, `inventoryService.js`, `taxCouponService.js`, `operationsService.js`.
- `pages/admin/` — 19 Admin pages covering Auth, Dashboard, Products (+ Images & Variants), Brands, Categories, Pricing, Suppliers & POs, Inventory, GST & Taxes, Coupons, Orders, Customers, Banners, Store & Shipping Settings, Notifications, Activity Logs, Roles & Permissions, and Administrator Accounts.


---

## Phase 3 / Phase 5 Webhook, Payment & Invoice Architecture (2026-12-07)
- **Payment Lifecycle:** Browser submits checkout -> Supabase `place_customer_order` RPC calculates authoritative INR subtotal, proportional coupon discount, GST split, and shipping charge in PostgreSQL -> Express `/api/payments/razorpay/create-order` creates Razorpay order in integer paise -> Customer completes Razorpay Checkout -> Express `/api/payments/razorpay/verify` verifies HMAC-SHA256 (`timingSafeEqual`), fetches/captures Razorpay payment API, updates `payments` & `orders` (`PAID`), clears cart, triggers `generate_order_invoice`, and dispatches Resend/SMTP confirmation email.
- **Webhook Idempotency:** `express.json({ verify })` preserves `req.rawBody` Buffer; `/api/payments/razorpay/webhook` validates `x-razorpay-signature` over raw bytes and deduplicates via unique `payment_webhook_events.event_id`.
- **Serverless Hosting:** `vercel.json` routes `/api/(.*)` to `/api/index.mjs` -> `server/dist/app.js`.
