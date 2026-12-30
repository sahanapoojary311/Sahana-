# CURRENT_STATE.md — VISTORA E-Commerce Platform

> **Last Updated:** 2026-12-04T16:01+05:30
> **Current Phase:** Phase 1 (Admin Panel) + Phase 2 (Customer Storefront) Code & SQL Complete; Pending Owner SQL Execution & Live Browser Verification
> **Build Status:** `npm run typecheck`, `npm run lint`, `npm run test` (16/16), and `npm run build` all passing.

---

## 1. Exactly Where Development Is

- **Phase 1 (Admin Panel + Consolidated DB):** [`database_setup.sql`](file:///d:/project_ecommerce/database_setup.sql), [`supabase_fix_admin_permissions.sql`](file:///d:/project_ecommerce/supabase_fix_admin_permissions.sql), and all 19 Admin Panel pages in `client/src/pages/admin/` are implemented and passing tests/build.
- **Phase 2 (Customer Storefront):**
  - [`supabase_phase2_storefront.sql`](file:///d:/project_ecommerce/supabase_phase2_storefront.sql) provides storefront tables (`wishlists`, `wishlist_items`, `carts`, `cart_items`, `product_reviews`, `newsletter_subscriptions`, `contact_inquiries`, `skin_quiz_submissions`), public/customer RLS & `GRANT`s, and server-authoritative `SECURITY DEFINER` RPCs (`ensure_customer_profile`, `calculate_checkout_summary`, `place_customer_order`, `track_order_status`, `request_order_cancellation`, `submit_product_review`).
  - Frontend Storefront implemented in `client/src/`:
    - Service & Context: `storefrontService.js`, `StorefrontContext.jsx`
    - Storefront Components: `ProductCard.jsx`, `CartDrawer.jsx`, `SearchModal.jsx`, integrated `StorefrontHeader.tsx`, `StorefrontFooter.tsx`, `StorefrontLayout.tsx`
    - Storefront Pages: `StorefrontHomePage.jsx`, `ShopPage.jsx`, `BrandsPage.jsx`, `ProductDetailPage.jsx`, `WishlistPage.jsx`, `CartPage.jsx`, `CheckoutPage.jsx`, `CustomerAuthPage.jsx`, `AccountPage.jsx`, `MyOrdersPage.jsx`, `OrderTrackingPage.jsx`, `SkinQuizPage.jsx`, `ContentPages.jsx` (`CmsContentPage` + `ContactPage`).
    - All routes mounted in `client/src/App.tsx`.

---

## 2. Milestones Status

- [x] **Phase 0:** Reference audit, `.ai/` memory setup, workspace & Express foundation.
- [x] **Phase 1 Code & SQL:** Admin Panel (19 pages, 7 services) + `database_setup.sql` + `supabase_fix_admin_permissions.sql`.
- [x] **Phase 2 Code & SQL:** Customer Storefront (all core shopping pages, Skin-Type Quiz, CMS/Contact, Checkout/Order Tracking) + `supabase_phase2_storefront.sql`.
- [ ] **SQL Executed by Owner:** Run `database_setup.sql`, `supabase_fix_admin_permissions.sql`, and `supabase_phase2_storefront.sql` in Supabase Dashboard SQL Editor.
- [ ] **Super Admin Bootstrapped & Live QA:** Verify `/admin` login/CRUD and live Customer Storefront browsing, cart, checkout, tracking, and reviews.
- [ ] **Phase 4–6 Pending:** Dedicated Staff Panel (`/staff/*`), Live Payment Gateway (Razorpay/Cashfree/PhonePe) + PDF GST Invoices, E2E/Accessibility/Security audit & Deployment.

---

## 3. Precise Next Action (For Project Owner / Next Agent)

1. Open Supabase Dashboard &rarr; SQL Editor and execute in order:
   1. [`database_setup.sql`](file:///d:/project_ecommerce/database_setup.sql) (if not already run) + Section 25.5 Super Admin bootstrap
   2. [`supabase_fix_admin_permissions.sql`](file:///d:/project_ecommerce/supabase_fix_admin_permissions.sql)
   3. [`supabase_phase2_storefront.sql`](file:///d:/project_ecommerce/supabase_phase2_storefront.sql)
2. Run `npm run dev:client` (or `npm run dev`) and verify live `/admin` product creation + live Customer Storefront browsing, cart/checkout, Skin-Type Quiz, and order tracking.
3. Confirm Phase 4 Staff Permission Matrix rules and Phase 5 Payment Gateway / Shipping / GST legal configuration before starting Staff Panel & Payment Gateway integration.


---

## Phase 3 Update (2026-12-07) — Razorpay, GST & Invoices, Shipping, and Production Config

### Completed in Phase 3
- **Database Migration (`supabase_phase3_payments_gst_invoices.sql`):**
  - Added `payments`, `payment_attempts`, `payment_refunds`, and `payment_webhook_events` tables with RLS policies.
  - Extended `orders`, `order_items`, `shipping_settings`, `business_settings`, and `business_tax_settings` for Razorpay tracking, shipment tracking, pincode serviceability, proportional coupon GST allocation, invoice sequencing, and email sender metadata.
  - Updated `calculate_checkout_summary(4-arg)`, `place_customer_order`, and `track_order_status`; added `generate_order_invoice` and `update_order_shipment`.
- **Express Backend (`server/`):**
  - Added raw request body capture (`req.rawBody`) and `APP_URL`/`VITE_APP_URL` CORS allowance in `server/src/app.ts`.
  - Implemented HMAC-SHA256 Checkout & Webhook verification, Razorpay REST v1 order creation/verification/capture/reconciliation/refund (`server/src/services/razorpayService.ts`), invoice retrieval/generation (`server/src/services/invoiceService.ts`), and Resend/SMTP confirmation emails (`server/src/services/emailService.ts`).
  - Mounted `/api/payments/*` and `/api/invoices/:orderId`.
- **Storefront (`client/src/pages/storefront/`, `client/src/components/storefront/`):**
  - Razorpay Checkout SDK integration with server verification & retry/failure handling (`CheckoutPage.jsx`), printable GST Tax Invoice (`InvoiceModal.jsx`), order tracking/courier details (`MyOrdersPage.jsx`, `OrderTrackingPage.jsx`), and `getCanonicalAppUrl()` redirects.
- **Admin Panel (`client/src/pages/admin/`):**
  - Created `/admin/payments` (`PaymentsPage.jsx`) with status filtering, search, manual Razorpay reconciliation, and full/partial refunds.
  - Extended `OrdersPage.jsx` (invoice viewer + courier/tracking editor), `TaxesPage.jsx` (`0/5/12/18/28%` GST presets + invoice sequence/terms/footer), and `SettingsPage.jsx` (Razorpay mode/toggles, email sender toggles, shipping tax rate, allowed/blocked pincodes).

### Pending Manual Actions (User Supplied)
- Review and run `supabase_phase3_payments_gst_invoices.sql` in Supabase SQL Editor.
- Supply `SUPABASE_SERVICE_ROLE_KEY`, Razorpay keys (`RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`), `VITE_APP_URL`, SMTP/Resend credentials, and real GSTIN/business address in `.env` / Vercel / `/admin/taxes`.
