# DEVELOPMENT_LOG.md — VISTORA Chronological Log

> **Rule:** Append a dated entry for every completed milestone, architectural change, file batch, migration, or fix. Never rewrite history silently.

---

## 2026-12-03 — Phase 0: Project Analysis & AI Memory Setup

- **Action:** Inspected all files in `ref/` (`DESIGN.md`, `PROJECT_OVERVIEW.md`, `Vistora Beauty Elegance Logo.png`).
- **Created:** `.ai/` documentation suite and base `client/` + `server/` + `supabase/` scaffolding.

## 2026-12-04 — Phase 1: Admin Panel & Consolidated Database Setup

- **Action (Stage 1–2):** Inspected `ref/`, `.ai/`, `client/`, `server/`, `supabase/`, and `.env` configurations. Reported findings, conflicts (TS vs JS, Express vs direct Supabase, 3 draft SQL files vs single `database_setup.sql`), and proposed plan; received `proceed` approval.
- **Action (Stage 3):** Created consolidated 26-section [`database_setup.sql`](file:///d:/project_ecommerce/database_setup.sql) with full relational schema (39 tables), enums, indexes, cycle/primary-image/privilege-protection triggers, 10 `SECURITY DEFINER` RPCs, least-privilege RLS policies, 5 Storage buckets + policies, essential category/role/permission seeds, manual Super Admin bootstrap procedure, and verification queries.
- **Action (Stage 4–5):** Built the complete JavaScript/JSX Admin Panel inside `client/src/` (19 pages, 7 service modules, reusable `AdminUI.jsx` primitives, `AdminLayout.jsx`, `ProtectedAdminRoute.jsx`, `AdminAuthContext.jsx`, `ToastContext.jsx`), mounted at `/admin/*` in `client/src/App.tsx`.
- **Action (Stage 6–7):** Added `client/src/tests/Admin.test.jsx`, ran workspace verification checks, and updated all `.ai/` documentation and `README.md`.
- **Action (403/404 Fix):** Diagnosed PostgREST `403` (`42501`) errors on `categories` and `admin_notifications` + `/favicon.ico` `404`. Created [`supabase_fix_admin_permissions.sql`](file:///d:/project_ecommerce/supabase_fix_admin_permissions.sql), synced `GRANT`s and `admin_notifications` `INSERT`/`UPDATE` policies in `database_setup.sql`, hardened `AdminAuthContext.jsx` session verification & background token refresh handling, gated Admin queries on `authReady && can(...)`, and added `client/public/favicon.svg` + `favicon.ico`.
- **Pending:** Owner manual execution of `supabase_fix_admin_permissions.sql` and live browser verification.
- **Action (Verification Fix):** Updated [App.test.tsx](file:///d:/project_ecommerce/client/src/tests/App.test.tsx) (`getAllByRole` for `Skincare` link) and ran full `npm run format:check`, `npm run typecheck`, `npm run lint`, `npm run test` (3/3 server, 9/9 client), and `npm run build` — all exited `0`.
- **Action (Phase 2 — Customer Storefront):** Built the complete Customer Storefront against [`supabase_phase2_storefront.sql`](file:///d:/project_ecommerce/supabase_phase2_storefront.sql):
  - Created `client/src/services/storefrontService.js` and `client/src/contexts/StorefrontContext.jsx` (catalog queries, guest-to-auth cart merge, wishlist sync, recently viewed, newsletter, contact, Skin-Type Quiz, and server-authoritative checkout/order/review RPCs).
  - Created `ProductCard.jsx`, `CartDrawer.jsx`, `SearchModal.jsx`, and integrated `StorefrontHeader.tsx`, `StorefrontFooter.tsx`, and `StorefrontLayout.tsx`.
  - Built all storefront pages (`StorefrontHomePage.jsx`, `ShopPage.jsx`, `BrandsPage.jsx`, `ProductDetailPage.jsx`, `WishlistPage.jsx`, `CartPage.jsx`, `CheckoutPage.jsx`, `CustomerAuthPage.jsx`, `AccountPage.jsx`, `MyOrdersPage.jsx`, `OrderTrackingPage.jsx`, `SkinQuizPage.jsx`, `ContentPages.jsx`) and mounted routes in `client/src/App.tsx`.
  - Added `client/src/tests/Storefront.test.jsx` (`4/4` passing) and verified full `npm run typecheck`, `npm run lint`, `npm run test` (`16/16` total), and `npm run build` (all `Exit Code 0`).
- **Action (Catalog Seed SQL):** Created idempotent [`supabase_seed_catalog.sql`](file:///d:/project_ecommerce/supabase_seed_catalog.sql) seeding 8 brands, 50 physical beauty products across all 6 main categories and all 33 subcategories, 35 product variants (with hex colour swatches/sizes/volumes), and initial `inventory` + `inventory_movements` ledger rows.


---

## 2026-12-07 — Phase 3 / Phase 5 Implementation & Hardening
- Created `supabase_phase3_payments_gst_invoices.sql` (payments ledger, webhook idempotency, invoice RPC, shipment tracking RPC, proportional coupon GST math).
- Implemented Razorpay REST + HMAC-SHA256 verification, raw-body webhooks, reconciliation (including auto-capture for authorized payments), and remaining-balance refund guards in `server/src/services/razorpayService.ts`.
- Built storefront Razorpay Checkout, printable GST `InvoiceModal`, shipment tracking UI, and centralized `getCanonicalAppUrl()`.
- Built Admin `/admin/payments` (with detail modal, attempts/refunds history, search/status/sort/pagination, reconcile, refund, and `payments` RBAC), Orders shipment/invoice controls, Taxes slab presets & invoice sequence settings, and Store/Shipping Razorpay/Email/Pincode settings.
