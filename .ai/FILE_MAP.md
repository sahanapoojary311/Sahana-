# FILE_MAP.md — VISTORA Repository File Map

> **Last Updated:** 2026-12-07
> **Rule:** Update this map whenever a significant file or folder is created, moved, or deleted.

---

## Root Files
| Path | Purpose |
|---|---|
| [`database_setup.sql`](file:///d:/project_ecommerce/database_setup.sql) | Authoritative 26-section PostgreSQL / Supabase setup script (schema, RPCs, RLS, Storage, seeds, Super Admin bootstrap, verification queries) |
| [`supabase_fix_admin_permissions.sql`](file:///d:/project_ecommerce/supabase_fix_admin_permissions.sql) | Idempotent migration fixing `authenticated` table/function `GRANT`s, `categories`/`admin_notifications`/`category-images` RLS policies, and Super Admin verification queries |
| [`supabase_phase2_storefront.sql`](file:///d:/project_ecommerce/supabase_phase2_storefront.sql) | Phase 2 Customer Storefront migration (wishlists, carts, product reviews, newsletter, contact inquiries, skin quiz submissions, public/customer RLS & RPCs) |
| [`supabase_phase3_payments_gst_invoices.sql`](file:///d:/project_ecommerce/supabase_phase3_payments_gst_invoices.sql) | Phase 3 Payments, GST, Invoices & Shipping migration (`payments`, `payment_attempts`, `payment_refunds`, `payment_webhook_events`, `generate_order_invoice`, `update_order_shipment`, proportional coupon GST summary) |
| [`supabase_seed_catalog.sql`](file:///d:/project_ecommerce/supabase_seed_catalog.sql) | Idempotent 8-brand, 50-product, 35-variant & initial inventory SQL seed mapped to all 6 categories & 33 subcategories |
| `client/public/favicon.svg`, `client/public/favicon.ico` | VISTORA favicon assets referenced by `client/index.html` |
| `package.json`, `vercel.json`, `api/index.mjs` | npm workspaces root (`client`, `server`), Vercel SPA + Express serverless entrypoint |
| `README.md` | Local setup, env config, SQL execution guide, and verification commands |

## Reference Materials (`ref/`) & AI Memory (`.ai/`)
- `ref/PROJECT_OVERVIEW.md`, `ref/DESIGN.md`, `ref/Vistora Beauty Elegance Logo.png`
- `.ai/` — `PROJECT_CONTEXT.md`, `CURRENT_STATE.md`, `PROGRESS.md`, `TASKS.md`, `ARCHITECTURE.md`, `DATABASE_SCHEMA.md`, `FILE_MAP.md`, `DEVELOPMENT_LOG.md`, `BUGS_AND_ISSUES.md`, `DECISIONS.md`, `TESTING.md`, `DEPLOYMENT.md`, `DEVELOPMENT_RULES.md`, `MASTER_DEVELOPMENT_PROMPT.md`

## Frontend (`client/`)
### Configuration & Shared Foundation
- `client/package.json`, `client/vite.config.ts`, `client/tsconfig.app.json` (`allowJs: true`), `client/eslint.config.mjs`, `client/.env.example`
- `client/src/styles/tokens.css`, `client/src/styles/global.css`
- `client/src/lib/env.ts`, `client/src/lib/supabase.ts`, `client/src/lib/api.ts`, `client/src/lib/format.ts`
- `client/src/App.tsx` (lazy-loads `/admin/*` into `AdminRoutes` outside `StorefrontLayout`)

### Phase 1 Admin Panel (JavaScript / JSX)
| Path | Purpose |
|---|---|
| `client/src/utils/adminHelpers.js` | Slugify, date/number/INR formatters, PG error normalizer, GSTIN/pincode validators, storage path builder, CSV exporter |
| `client/src/services/supabaseService.js` | Base Supabase query/RPC/Storage upload & delete helpers + audit logger |
| `client/src/services/dashboardService.js` | Dashboard KPIs, low-stock items, recent activity |
| `client/src/services/catalogService.js` | Brands, Categories, Products, Multi-images, Optional Variants, Pricing RPC |
| `client/src/services/supplierService.js` | Suppliers, Supplier-Product links, Purchase Orders & receiving RPC |
| `client/src/services/inventoryService.js` | Stock listing, transactional `adjust_inventory` RPC, movement ledger |
| `client/src/services/taxCouponService.js` | GST tax classes/rates, business tax settings, coupons & `validate_coupon_code` RPC |
| `client/src/services/operationsService.js` | Orders, Customers, Banners, Store & Shipping Settings, Notifications, Activity Logs, RBAC & Admin Users |
| `client/src/contexts/AdminAuthContext.jsx` | Supabase Auth session, `get_my_admin_context`, password reset, `can(resource, action)` |
| `client/src/contexts/ToastContext.jsx` | Accessible toast notification provider |
| `client/src/components/admin/AdminUI.jsx` | Reusable UI components (`PageHeader`, `StatCard`, `DataTable`, `Pagination`, `SearchFilterBar`, `Modal`, `ConfirmDialog`, `StatusBadge`, `ImageUploadBox`, form controls) |
| `client/src/layouts/AdminLayout.jsx` | Responsive Admin sidebar, mobile drawer, topbar, unread notifications badge |
| `client/src/routes/ProtectedAdminRoute.jsx` | Auth + DB-verified admin + resource permission guard |
| `client/src/routes/AdminRoutes.jsx` | All `/admin/*` route definitions |
| `client/src/pages/admin/AdminLoginPage.jsx` | Secure Admin Sign In + Forgot Password request |
| `client/src/pages/admin/AdminResetPasswordPage.jsx` | Password recovery update screen |
| `client/src/pages/admin/AdminDashboardPage.jsx` | Real DB-backed KPIs, low-stock & activity panels |
| `client/src/pages/admin/ProductsPage.jsx` | Product CRUD, filters/sort/pagination, multi-image gallery, optional variants |
| `client/src/pages/admin/BrandsPage.jsx` | Brand CRUD, logo upload, safe archive/delete |
| `client/src/pages/admin/CategoriesPage.jsx` | Categories & subcategories CRUD, image upload, cycle/delete protection |
| `client/src/pages/admin/PricingPage.jsx` | Product & variant MRP/selling price/discount editor |
| `client/src/pages/admin/SuppliersPage.jsx` | Suppliers CRUD, product links, purchase orders & stock receiving |
| `client/src/pages/admin/InventoryPage.jsx` | Stock levels, transactional adjustments, immutable movement ledger |
| `client/src/pages/admin/TaxesPage.jsx` | GST tax classes, CGST/SGST/IGST rates, business tax registration |
| `client/src/pages/admin/CouponsPage.jsx` | Coupons CRUD, product/category eligibility, rule validator |
| `client/src/pages/admin/OrdersPage.jsx` | Orders list, immutable price/tax/address snapshots, GST invoice modal, shipment/courier tracking, status updates |
| `client/src/pages/admin/PaymentsPage.jsx` | Razorpay transactions ledger, status filtering, manual reconciliation, full/partial refunds |
| `client/src/pages/admin/CustomersPage.jsx` | Customer directory, addresses, order history, status control |
| `client/src/pages/admin/BannersPage.jsx` | Desktop/mobile banner CRUD with Storage upload |
| `client/src/pages/admin/SettingsPage.jsx` | Website settings, logo upload, shipping settings & zones |
| `client/src/pages/admin/NotificationsPage.jsx` | In-app admin alerts & mark read |
| `client/src/pages/admin/ActivityLogsPage.jsx` | Immutable admin audit trail + CSV export |
| `client/src/pages/admin/RolesPermissionsPage.jsx` | RBAC permission matrix for Super Admin, Admin & future Staff roles |
| `client/src/pages/admin/AdminUsersPage.jsx` | Admin profile list, role assignment, active toggle |
| `client/src/tests/Admin.test.jsx` | Admin helpers, UI primitives, and login page Vitest suite |

### Phase 2 Customer Storefront (JavaScript / JSX)
| Path | Purpose |
|---|---|
| `client/src/services/storefrontService.js` | Storefront catalog queries, wishlist/cart persistence, reviews, newsletter, contact, Skin-Type Quiz, and checkout/tracking RPCs |
| `client/src/contexts/StorefrontContext.jsx` | Customer session, guest-to-auth cart merge, wishlist state, recently viewed, and cart/search drawer state |
| `client/src/components/storefront/ProductCard.jsx` | Editorial 4:5 beauty product card with image hover swap, INR pricing, swatches, wishlist & quick-add |
| `client/src/components/storefront/InvoiceModal.jsx` | Printable GST Tax Invoice modal with seller GSTIN, HSN summary, CGST/SGST/IGST breakdown |
| `client/src/components/storefront/CartDrawer.jsx` | Slide-over accessible shopping bag drawer |
| `client/src/components/storefront/SearchModal.jsx` | Storefront keyword search & department shortcuts modal |
| `client/src/pages/storefront/StorefrontHomePage.jsx` | Editorial beauty homepage (hero banner, categories, best sellers, featured, quiz CTA, newsletter, verified reviews) |
| `client/src/pages/storefront/ShopPage.jsx` | Shop All & Category browsing with search, multi-facet filters, sorting, and pagination |
| `client/src/pages/storefront/BrandsPage.jsx` | Partner beauty brands directory and brand product listings |
| `client/src/pages/storefront/ProductDetailPage.jsx` | Gallery, variant selectors, stock status, specs, verified reviews & submission, related & recently viewed |
| `client/src/pages/storefront/WishlistPage.jsx` | Saved wishlist management |
| `client/src/pages/storefront/CartPage.jsx` | Shopping cart with server-validated coupon & INR/GST summary |
| `client/src/pages/storefront/CheckoutPage.jsx` | Guest & logged-in checkout with server-authoritative pricing/tax/shipping & atomic order placement |
| `client/src/pages/storefront/CustomerAuthPage.jsx` | Customer Sign In, Registration, and Password Reset |
| `client/src/pages/storefront/AccountPage.jsx` | Customer profile & Indian delivery address book CRUD |
| `client/src/pages/storefront/MyOrdersPage.jsx` | Customer order history, snapshots, and self-service cancellation |
| `client/src/pages/storefront/OrderTrackingPage.jsx` | Secure customer & guest order status tracking lookup |
| `client/src/pages/storefront/SkinQuizPage.jsx` | Non-medical Skin-Type Finder Quiz & product recommendations |
| `client/src/pages/storefront/ContentPages.jsx` | Published CMS pages (About, FAQs, Policies) & Contact Us inquiry form |
| `client/src/tests/Storefront.test.jsx` | Storefront ProductCard, Auth, Skin Quiz, and Order Tracking Vitest suite |

## Backend (`server/`) & Draft SQL (`supabase/`)
- `server/src/config/env.ts`, `server/src/config/supabase.ts` — Environment validation, `getCanonicalAppUrl()`, public & admin Supabase clients
- `server/src/app.ts`, `server/src/middleware/auth.ts`, `server/src/middleware/validate.ts`, `server/src/middleware/errorHandler.ts` — Express setup with rawBody webhook capture, CORS, auth/permission guards
- `server/src/services/razorpayService.ts` — Razorpay REST API, HMAC-SHA256 checkout & webhook verification, reconciliation, refunds
- `server/src/services/invoiceService.ts`, `server/src/services/emailService.ts` — GST invoice generation/fetch and Resend/SMTP confirmation emails
- `server/src/routes/payments.routes.ts`, `server/src/routes/invoices.routes.ts`, `server/src/routes/health.ts`, `server/src/routes/auth.ts`
- `server/tests/health.test.ts`, `server/tests/payments.test.ts` — Vitest + Supertest suites
- `supabase/` — Earlier Phase 0/1 migration drafts (superseded by root `database_setup.sql`).
