# TASKS.md — VISTORA Phase 1 Task Breakdown

> **Last Updated:** 2026-12-04
> **Status Legend:** `[ ]` Pending | `[/]` In Progress | `[x]` Done | `[!]` Manual Owner Step

---

## Phase 1: Admin Panel & Database Preparation
- [x] P1-01: Inspect `ref/`, `.ai/`, `client/`, `server/`, and `supabase/` and produce Stage 1 Analysis Report
- [x] P1-02: Consolidate schema, triggers, RPCs, RLS, Storage buckets/policies, seeds, bootstrap, and verification queries into `database_setup.sql`
- [x] P1-03: Configure `client/` JS/JSX interoperability (`allowJs: true`, Vitest `.jsx` test matching)
- [x] P1-04: Build Admin foundation (`AdminAuthContext.jsx`, `ToastContext.jsx`, `ProtectedAdminRoute.jsx`, `AdminLayout.jsx`, `AdminUI.jsx`, `supabaseService.js`, `adminHelpers.js`)
- [x] P1-05: Build Admin Login & Password Reset (`AdminLoginPage.jsx`, `AdminResetPasswordPage.jsx`)
- [x] P1-06: Build Dashboard (`AdminDashboardPage.jsx` + `dashboardService.js`)
- [x] P1-07: Build Catalogue modules (`BrandsPage.jsx`, `CategoriesPage.jsx`, `ProductsPage.jsx` with multi-image & optional variants, `PricingPage.jsx`, `catalogService.js`)
- [x] P1-08: Build Sourcing & Inventory (`SuppliersPage.jsx` with POs/receiving, `InventoryPage.jsx` with `adjust_inventory` RPC & movement history)
- [x] P1-09: Build Taxes & Promotions (`TaxesPage.jsx`, `CouponsPage.jsx`, `taxCouponService.js`)
- [x] P1-10: Build Orders, Customers, Banners, Settings, Notifications, Activity Logs, Roles & Admin Users (`operationsService.js` + 8 pages)
- [x] P1-11: Write Admin unit/component tests (`Admin.test.jsx`) and run typecheck, lint, test, and production build
- [x] P1-15: Create `supabase_fix_admin_permissions.sql` (explicit `GRANT`s, `categories` & `admin_notifications` & `category-images` RLS, verification queries) and sync `database_setup.sql`
- [x] P1-16: Harden `AdminAuthContext.jsx` session verification/refresh, gate queries on `authReady && can(...)`, and add VISTORA `/favicon.svg` + `/favicon.ico`
- [!] P1-12: **Owner Manual Step:** Execute `database_setup.sql` / `supabase_fix_admin_permissions.sql` in Supabase Dashboard SQL Editor
- [!] P1-13: **Owner Manual Step:** Verify Super Admin bootstrap & Section 7 verification queries in Supabase SQL Editor
- [!] P1-14: **Owner Manual Step:** Sign in at `/admin/login` and verify live Supabase CRUD, `categories`, `admin_notifications`, Storage uploads, and zero 403/404 console errors

---

## Phase 2: Customer Storefront
- [x] P2-01: Create `supabase_phase2_storefront.sql` (wishlists, carts, reviews, newsletter, contact inquiries, skin quiz, public/customer RLS & server-authoritative RPCs)
- [x] P2-02: Build `storefrontService.js` and `StorefrontContext.jsx` (session, guest-to-auth cart merge, wishlist, recently viewed)
- [x] P2-03: Build `ProductCard.jsx`, `CartDrawer.jsx`, `SearchModal.jsx`, and connect `StorefrontHeader.tsx` / `StorefrontFooter.tsx` / `StorefrontLayout.tsx`
- [x] P2-04: Build `StorefrontHomePage.jsx`, `ShopPage.jsx`, `BrandsPage.jsx`, and `ProductDetailPage.jsx`
- [x] P2-05: Build `WishlistPage.jsx`, `CartPage.jsx`, `CheckoutPage.jsx`, `CustomerAuthPage.jsx`, `AccountPage.jsx`, `MyOrdersPage.jsx`, and `OrderTrackingPage.jsx`
- [x] P2-06: Build `SkinQuizPage.jsx`, `ContentPages.jsx` (CMS + Contact), and wire all routes in `App.tsx`
- [x] P2-07: Add `Storefront.test.jsx` and verify `typecheck`, `lint`, `test` (`16/16`), and `build`
- [!] P2-08: **Owner Manual Step:** Execute `supabase_phase2_storefront.sql` in Supabase SQL Editor and verify live storefront flows


---

## Phase 5 / Phase 3 Checklist (2026-12-07)
- [x] Audit repository, `.env` variable names, `vercel.json` + `api/index.mjs`, localhost URLs & auth redirects
- [x] Author additive DB migration `supabase_phase3_payments_gst_invoices.sql`
- [x] Add Razorpay payment verification, webhooks, reconciliation, state transitions, and partial/full refund limits
- [x] Add GST slab presets, proportional coupon GST math, invoice numbering, and printable GST invoice UI
- [x] Add Admin `/admin/payments` detail modal, sorting, pagination, `payments` RBAC permission & shipment tracking
- [x] Run `typecheck`, `lint`, `test`, and `build` cleanly
- [ ] Run `supabase_phase3_payments_gst_invoices.sql` on Supabase after owner review
- [ ] Configure Vercel/Supabase/Razorpay Dashboard & verify live Razorpay test checkout end-to-end
