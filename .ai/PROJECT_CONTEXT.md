# PROJECT_CONTEXT.md — VISTORA E-Commerce Platform

> **Last Updated:** 2026-12-04
> **Source Authority:** `ref/PROJECT_OVERVIEW.md` (v1.1), `ref/DESIGN.md`, `ref/Vistora Beauty Elegance Logo.png`
> **Rule:** Never invent unconfirmed business details. Mark any undecided items explicitly as `[OPEN / UNDECIDED]`.

---

## 1. Project Identity & Vision

- **Brand Name:** VISTORA
- **Tagline:** *Beauty, Confidence & You*
- **Store Type:** Multi-brand beauty & personal-care e-commerce retailer
- **Business Model:** Own-inventory retail (VISTORA purchases inventory from beauty brands and sells directly to customers; manages sourcing, listings, pricing, inventory, orders, payments, shipping, returns, and support)
- **Target Market:** India (Currency: INR `₹`, Primary Language: English, Target Age: 18–45, All genders, Budget / Mid-range / Premium positioning)
- **Initial Launch Scope:** Academic / Initial Project Launch with approximately **50 physical products**
- **Reference Logo:** `ref/Vistora Beauty Elegance Logo.png` (Rose-gold / muted terracotta serif wordmark with female profile in `V`, 5-petal lotus & sparkles motif, italic tagline; requires transparent/vector cleanup for UI use — see `DECISIONS.md`)

---

## 2. Product Scope & Categories

### Confirmed Main Categories (6)
1. **Skincare** (proposed subcategories: Face Wash, Cleansers, Moisturizers, Face Serums, Sunscreens, Toners, Face Masks)
2. **Makeup and Cosmetics** (proposed subcategories: Lipsticks, Lip Gloss, Foundation, Concealer, Compact Powder, Blush, Eyeliner, Mascara)
3. **Haircare** (proposed subcategories: Shampoo, Conditioner, Hair Oil, Hair Masks, Hair Serums)
4. **Body Care** (proposed subcategories: Body Lotion, Body Wash, Body Scrubs, Hand Cream, Body Butter)
5. **Perfumes and Fragrances** (proposed subcategories: Women's Fragrances, Men's Fragrances, Unisex Fragrances, Body Mists)
6. **Beauty Accessories** (proposed subcategories: Makeup Brushes, Beauty Sponges, Makeup Bags, Skincare Tools)

*(Note: Subcategories require final confirmation before seeding production catalogue.)*

### Product Attributes & Variations
- **Fields:** Name, brand, multiple images, description, regular price, discounted price, category/subcategory, stock availability, specifications (ingredients/how-to-use/etc.), variations, customer ratings & reviews.
- **Variation Dimensions:** Size / volume, colour, makeup shade, skin type, product variant.
- **Excluded / Future Scope (unless explicitly upgraded):**
  - Digital products (e-books, beauty guides, digital gift cards) — `[UNDECIDED]`
  - External seller registration / full multi-vendor marketplace — `[UNDECIDED / FUTURE]`
  - Loyalty/rewards, referrals, subscription beauty boxes, multi-language — `[FUTURE]`

---

## 3. User Roles & Portals

### A. Customer Storefront (Implemented at `/` and `/shop`, `/product/:slug`, etc.)
- **Pages Implemented:** Home, Shop All, Categories (`/categories`, `/categories/:slug`), Brands (`/brands`, `/brands/:slug`), Product Details (`/product/:slug`), Wishlist (`/wishlist`), Shopping Cart (`/cart` + `CartDrawer`), Checkout (`/checkout` — guest & logged-in), Login / Register / Forgot Password (`/login`, `/register`, `/forgot-password`), My Account (`/account` + Indian address book), My Orders (`/orders` + early cancellation), Order Tracking (`/orders/track`), Skin-Type Finder Quiz (`/skin-quiz`), About Us (`/about`), Contact Us (`/contact`), FAQs (`/faqs`), Privacy Policy (`/privacy-policy`), Terms & Conditions (`/terms`), Return & Refund Policy (`/return-refund-policy`).
- **Database Migration:** [`supabase_phase2_storefront.sql`](file:///d:/project_ecommerce/supabase_phase2_storefront.sql) defines `wishlists`, `wishlist_items`, `carts`, `cart_items`, `product_reviews`, `newsletter_subscriptions`, `contact_inquiries`, `skin_quiz_submissions`, storefront RLS policies, and server-authoritative `SECURITY DEFINER` RPCs (`calculate_checkout_summary`, `place_customer_order`, `track_order_status`, `request_order_cancellation`, `submit_product_review`, `ensure_customer_profile`).

### B. Admin Panel (Phase 1 Implemented at `/admin/*`)
- **Authentication & RBAC:** Supabase Auth login/logout/password reset, `get_my_admin_context()`, Super Admin, Admin, and foundation for 7 future Staff roles enforced via PostgreSQL RLS & `SECURITY DEFINER` RPCs.
- **Dashboard:** Genuine DB-backed KPIs (`get_dashboard_summary()`), low-stock alerts, recent activity logs (zero-state safe, no fabricated data).
- **Modules Implemented:** Product CRUD + multi-image Storage gallery + optional variants, Brand & Category/Subcategory CRUD, Pricing & Discounts (`update_product_pricing()`), Suppliers & Purchase Orders (`receive_purchase_order()`), Inventory & immutable movement ledger (`adjust_inventory()`), GST Tax classes/rates/business settings, Coupons & eligibility (`validate_coupon_code()`), Order snapshots & status transitions (`update_order_status()`), Customers & addresses, Banners (desktop/mobile Storage), Store & Shipping settings, Notifications, Activity Logs, Roles & Permissions matrix, and Admin Users management.

### C. Staff Panel (7 Confirmed Roles — Schema Foundation Only in Phase 1)
1. **Order Manager** — Process and manage orders
2. **Product Manager** — Manage product listings
3. **Inventory Manager** — Manage stock
4. **Customer Support Staff** — Handle customer queries
5. **Delivery Manager** — Coordinate delivery
6. **Accountant / Finance Staff** — Manage financial records
7. **Marketing Manager** — Manage campaigns and offers
- **Phase 1 Status:** Roles and permissions foundation seeded in `database_setup.sql`; separate Staff Dashboard UI is excluded from Phase 1.

---

## 4. Design Direction (Reconciled)

- **`ref/DESIGN.md`** provides the editorial UX/UI specification (warm minimalism, serif display `Cormorant Garamond` + `DM Sans` UI sans, 4px spacing scale, WCAG 2.2 AA accessibility, `prefers-reduced-motion`).
- **`client/src/styles/tokens.css`** reconciles `DESIGN.md` with VISTORA's beauty palette: Warm Ivory (`#FBF7F4`), Cream (`#F5ECE6`), Paper (`#FFFDFC`), Blush (`#F6E2E5`), Sand (`#DFCFC3`), Rose Gold Dark (`#733B43`), and Ink (`#2B2124`).

---

## 5. Confirmed Tech Stack & Open Business Details

- **Phase 1 Stack:** React 19 + Vite 6 + JavaScript/JSX (Admin Panel) + Tailwind CSS v4 + Supabase (PostgreSQL, Auth, Storage, RLS). Existing Express `server/` preserved for future checkout/payment/invoice phases.
- **Open Business Decisions:** Legal GSTIN/PAN/HSN tax rates, exact fixed shipping fee, ~50 initial product catalog entries, payment gateway (Razorpay / Cashfree / PhonePe), delivery partner, email service, AI recommendation provider, and legal policy copy.


---

## Phase 3 / Phase 5 Payment, GST & Production Architecture (2026-12-07)
- **Payment Gateway:** Razorpay Checkout (`INR`, integer paise on gateway API calls) with Express HMAC-SHA256 signature verification, REST API fetch/capture, raw-body idempotent webhooks (`/api/payments/razorpay/webhook`), manual reconciliation, and remaining-balance-guarded refunds.
- **Tax & Invoices:** Configurable GST rates (`0%`, `5%`, `12%`, `18%`, `28%`), inclusive/exclusive pricing, CGST+SGST (intra-state) vs IGST (inter-state), proportional coupon GST allocation, shipping tax, and immutable GST tax invoices (`generate_order_invoice` + printable `InvoiceModal`).
- **Shipping & Production Domain:** Configurable fixed shipping fee, free-shipping threshold, pincode allow/block lists, shipment courier/tracking updates (`update_order_shipment`), and canonical domain routing via `VITE_APP_URL` / `APP_URL` (`getCanonicalAppUrl()`).
