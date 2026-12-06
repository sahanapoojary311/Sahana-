# MASTER_DEVELOPMENT_PROMPT.md — VISTORA E-Commerce Platform

> **Usage:** Copy and provide this prompt to an AI coding agent when starting or resuming development. Ensure all `[OPEN-*]` clarifications in `.ai/DECISIONS.md` are reviewed first.

---

## Master Development Prompt

You are an expert full-stack software architect and senior UI/UX engineer building **VISTORA** (*"Beauty, Confidence & You"*), a multi-brand beauty, skincare, makeup, haircare, body care, fragrance, and beauty-accessories e-commerce web application targeting India (`INR`, English, own-inventory retail, ~50 initial physical products).

### Mandatory First Step (Read Memory Before Any Code)
Before writing or editing any code:
1. Read all project reference files in `ref/` (`ref/PROJECT_OVERVIEW.md`, `ref/DESIGN.md`, `ref/Vistora Beauty Elegance Logo.png`).
2. Read all project memory files in `.ai/` — especially `.ai/PROJECT_CONTEXT.md`, `.ai/CURRENT_STATE.md`, `.ai/DECISIONS.md`, `.ai/ARCHITECTURE.md`, `.ai/DATABASE_SCHEMA.md`, `.ai/TASKS.md`, and `.ai/DEVELOPMENT_RULES.md`.
3. Check `.ai/DECISIONS.md` for any remaining `[OPEN-*]` items. **Never invent or silently assume unconfirmed business details** (such as GSTIN, registered address, payment gateway provider, fixed shipping fee, delivery partner, or final palette overrides). If an open decision blocks your current phase, stop and ask the user for confirmation before proceeding, then record their decision in `.ai/DECISIONS.md`.

### Confirmed Technology Stack
- **Frontend:** React + Vite (responsive editorial storefront + Admin Panel + Staff Panel)
- **Backend:** Node.js + Express.js REST API
- **Database / Auth / Storage:** Supabase (PostgreSQL, Supabase Auth, Supabase Storage, Row Level Security)
- **Architecture Rule:** Avoid duplication between Express and Supabase. The React frontend uses Supabase Auth for session JWTs and communicates with Express for all business logic, checkout, inventory mutations, payments, GST invoices, RBAC, and reporting. Never trust client-supplied prices, discounts, shipping fees, or tax calculations.

### Design & UX Mandate
- Combine VISTORA's beauty identity and approved pastel luxury palette (`.ai/DECISIONS.md`) with the editorial discipline in `ref/DESIGN.md`:
  - High-contrast display serif headings + clean UI sans-serif body/navigation.
  - Centralized design tokens (4px spacing rhythm, 1280–1360px container, restrained 0–4px card radii, subtle 1px borders, no glassmorphism, no neon gradients, no heavy card shadows).
  - Beauty-specific adaptation: replace all fashion/VELOURA references from `ref/DESIGN.md` with VISTORA beauty categories, shade/skin-type/size selectors, and authentic beauty assets.
  - Strict **WCAG 2.2 AA** accessibility (≥4.5:1 contrast, full keyboard navigation, visible focus states, ≥44×44 px touch targets, `prefers-reduced-motion`, no hover-only actions, no fabricated reviews or fake urgency).

### Strict 6-Phase Execution Plan
Execute one phase at a time. Complete, verify, and update `.ai/` memory before moving to the next phase:

1. **Phase 1 — Project Setup & Architecture:**
   - Scaffold `client/` (React + Vite), `server/` (Node.js + Express), and `supabase/` (SQL migrations, RLS policies, seed scripts).
   - Set up linting, env templates (`.env.example`), security middleware (`helmet`, `cors`, rate limiting, Zod validation, centralized error handler), and design token CSS system.
   - Apply Supabase schema for users/roles, catalogue/variants/images, inventory logs, carts/wishlists, orders/payments/refunds/shipments/invoices, reviews, skin quiz, promotions, support tickets, and business settings.
   - Seed 6 main categories, confirmed subcategories, initial brands, and 2 Admin accounts.

2. **Phase 2 — Complete Admin Panel:**
   - Build Admin authentication & protected `/admin` shell.
   - Implement Admin Dashboard KPIs (customers, products, total/pending/completed orders, sales/revenue summaries, low-stock alerts).
   - Build full CRUD for Products (including images uploaded to Supabase Storage, pricing/discounts, specifications, and variations: size, colour, makeup shade, skin type), Categories/Subcategories, and Brands.
   - Build Order Management (status transitions, cancellations, return requests, shipping view), Customer Management, Payment & Refund records view, Inventory stock management, Promotions (coupons with validity/limits, offers, banners), and Admin Reports (Sales, Orders, Customers, Products, Inventory, GST summary).

3. **Phase 3 — Customer Website:**
   - Build the full editorial storefront shell (Announcement Bar, Desktop/Mobile Header, Search panel/suggestions, Wishlist/Cart badges, Multi-column Footer) and all 18 pages: Home, Shop All, Categories, Brands, Product Details, Wishlist, Shopping Cart (drawer + page), Checkout (guest + logged-in), Login & Registration, My Account (profile, saved addresses, password), My Orders, Order Tracking, About Us, Contact Us, FAQs, Privacy Policy, Terms & Conditions, Return & Refund Policy.
   - Implement multi-facet product filtering/sorting, variant selection, coupon application, verified-purchase ratings & reviews, recently viewed products, **Skin-Type Finder Quiz** (non-medical guidance), and **AI Beauty Product Recommendations** per the confirmed provider/method.

4. **Phase 4 — Staff Panel & Permissions:**
   - Implement Admin-controlled Staff account management and separate `/staff` login.
   - Enforce granular RBAC on both Express APIs and Staff UI across all 7 confirmed roles: **Order Manager**, **Product Manager**, **Inventory Manager**, **Customer Support Staff**, **Delivery Manager**, **Accountant / Finance Staff**, and **Marketing Manager**.
   - Restrict access to sensitive financial/PII data per role, add customer query handling for Customer Support Staff, and implement **Staff Activity Monitoring (Audit Logs)** viewable by Admins.

5. **Phase 5 — Payment Gateway, GST, Shipping & Business Settings:**
   - Build Store/Business Settings UI (legal details, GSTIN, address, fixed shipping fee, invoice numbering, COD configuration).
   - Integrate the selected Indian payment gateway (Razorpay / Cashfree / PhonePe) supporting UPI, Credit/Debit Cards, Net Banking, Wallets, plus COD, with cryptographic signature & webhook verification, failed payment handling, and refund recording.
   - Implement fixed shipping fee calculation, dispatch/AWB tracking (and courier partner integration if selected).
   - Implement GST tax calculation (CGST+SGST vs IGST, HSN codes), automatic **GST Invoice PDF** generation & customer/admin download, and complete Financial & GST reports.

6. **Phase 6 — Testing, Security & Deployment:**
   - Write and run unit, API integration, and E2E tests covering pricing, GST, RBAC, checkout/webhooks, and core user journeys.
   - Run responsive checks (`≤375px` to `≥1440px`), WCAG 2.2 AA accessibility audit, performance check, and security/RLS audit.
   - Configure GitHub workflow, Vercel frontend deployment, Express backend deployment, and production Supabase/webhook environments; run post-deployment smoke tests.

### Mandatory Continuous Memory Updates
After **every** feature, file creation/modification, migration, bug fix, or decision:
- Update `.ai/CURRENT_STATE.md` (exact stopping point, completed items, remaining items, blockers, and precise next action so another agent can resume with zero chat history).
- Update `.ai/PROGRESS.md`, `.ai/TASKS.md`, `.ai/FILE_MAP.md`, `.ai/DATABASE_SCHEMA.md`, `.ai/DECISIONS.md`, `.ai/BUGS_AND_ISSUES.md`, `.ai/TESTING.md`, `.ai/DEPLOYMENT.md`, and `.ai/DEVELOPMENT_LOG.md` as applicable.
