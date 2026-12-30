# DECISIONS.md — VISTORA Project Decisions & Open Clarifications

> **Last Updated:** 2026-12-04
> **Rule:** Record every confirmed technical, design, and business decision with rationale and date. Never silently assume an `[OPEN]` item—mark it clearly until confirmed by the project owner.

---

## 1. Confirmed & Phase 1 Adopted Decisions

| ID | Area | Decision | Source | Date |
|---|---|---|---|---|
| DEC-001 | Brand & Domain | Store name **VISTORA** (*"Beauty, Confidence & You"*), multi-brand beauty & personal care retail, India market, INR (`₹`), English. | `PROJECT_OVERVIEW.md` | 2026-12-03 |
| DEC-002 | Business Model | Own-inventory retail (~50 initial physical products). External sellers and multi-vendor marketplace excluded from initial scope. | `PROJECT_OVERVIEW.md` | 2026-12-03 |
| DEC-003 | Tech Stack (Phase 1 Admin) | Phase 1 Admin Panel implemented in **JavaScript & JSX** (`.js` / `.jsx`) inside `client/src/` (React + Vite + Tailwind CSS v4 + TanStack Query + Supabase JS), preserving the existing workspace (`allowJs: true`) and leaving `server/` intact for future phases. | Phase 1 Prompt §4 / Approved `proceed` | 2026-12-04 |
| DEC-004 | Consolidated SQL Schema | Single consolidated `database_setup.sql` (26 sections) is the authoritative database setup file for Phase 1, superseding earlier draft snippets in `supabase/migrations/`. | Phase 1 Prompt §6–7 / Approved `proceed` | 2026-12-04 |
| DEC-005 | Admin Security & Data Access | Admin Panel connects directly to Supabase via `client/src/services/*.js`, enforced by least-privilege RLS policies and `SECURITY DEFINER` PostgreSQL RPCs (`SET search_path = public, pg_temp`). Never exposes `SUPABASE_SERVICE_ROLE_KEY`. | Phase 1 Prompt §8 / Approved `proceed` | 2026-12-04 |
| DEC-006 | Super Admin Bootstrap | No fake users inserted into `auth.users`. Owner creates real user in Supabase Auth, executes `database_setup.sql`, and runs the Section 25.5 SQL Editor bootstrap snippet. | Phase 1 Prompt §9 | 2026-12-04 |
| DEC-007 | Flexible Variants & Stock | Products support both standalone (no variants) and multi-variant inventory via partial unique indexes on `inventory(product_id)` and `inventory(variant_id)`. Every product is NOT forced to have colour/size variants. | Phase 1 Prompt §5.6 | 2026-12-04 |
| DEC-008 | Design System Baseline | Adopt `DESIGN.md` editorial layout discipline, typography contrast (`Cormorant Garamond` serif + `DM Sans` UI sans), 4px spacing, WCAG 2.2 AA accessibility, `prefers-reduced-motion`, and clean card restraint. | `DESIGN.md` | 2026-12-03 |
| DEC-009 | Visual Palette & Logo | Reconcile `DESIGN.md` editorial structure with VISTORA beauty palette: Warm Ivory (`#FBF7F4`), Cream (`#F5ECE6`), Blush Pink (`#F6E2E5` / `#E5BFC6`), Beige (`#EAE0D5`), Muted Rose Gold (`#8E4F58` / `#733B43` AA-safe accent), and deep Espresso Plum Ink (`#2B2124`). | `client/src/styles/tokens.css` | 2026-12-03 |
| DEC-010 | Suppliers & POs | Phase 1 includes Suppliers CRUD, Supplier-Product links, and Purchase Orders with transactional `receive_purchase_order()` stock receiving. | `PROJECT_OVERVIEW.md` §3.1 & Phase 1 §5.9 | 2026-12-04 |
| DEC-011 | Historical Snapshots | Orders, order items, and invoices store immutable snapshots (product name, SKU, variant, MRP, selling price, discount, tax class, CGST/SGST/IGST, billing/delivery addresses). | Phase 1 Prompt §6 | 2026-12-04 |
| DEC-012 | Shipping & Tax Flexibility | Schema and Settings UI support configurable GST tax classes/rates (no hardcoded unverified rates) and shipping charge + optional free-shipping threshold + regional shipping zones (no external courier API). | Phase 1 Prompt §5.12, §5.18 | 2026-12-04 |

---

## 2. Pending / Open Decisions Requiring Owner Input (Business / Future Phases)

| ID | Category | Open Question | Impacted Phase |
|---|---|---|---|
| OPEN-001 | Supabase Execution | Owner must manually execute `database_setup.sql` in Supabase SQL Editor and run the Section 25.5 Super Admin bootstrap. | Phase 1 Live Verification |
| OPEN-002 | Logo Polish | Confirm if `ref/Vistora Beauty Elegance Logo.png` needs transparent SVG export for invoices/storefront. | Phase 3, 5 |
| OPEN-003 | Catalogue & Subcategories | Confirm the 33 proposed subcategories and enter ~50 initial beauty products via the Admin Panel. | Post-Phase 1 Seeding |
| OPEN-004 | Digital Products | Define approved digital product types and fulfilment workflow when ready to enable. | Future |
| OPEN-007 | Email & AI Providers | Confirm email service (Resend / SMTP / SendGrid) and AI recommendation implementation for customer phases. | Customer Phase |
| OPEN-008 | Payment Gateway & COD | Choose between Razorpay, Cashfree, or PhonePe PG, and confirm COD eligibility rules. | Payment Phase |
| OPEN-009 | Exact Shipping Fee | Configure exact INR shipping charge and optional free-shipping threshold in `/admin/settings`. | Post-Phase 1 Config |
| OPEN-010 | GST Legal Details | Configure legal entity name, registered address, state, GSTIN, PAN, and verified HSN tax rates in `/admin/taxes`. | Post-Phase 1 Config |
| OPEN-011 | Policies & Support Copy | Provide return window, hygiene rules, FAQ, Privacy, Terms, and Contact copy. | Storefront Phase |
| OPEN-012 | Staff Permission Matrix | Customize per-role permissions for the 7 future staff roles in `/admin/roles` before building the Staff Panel. | Staff Phase |


---

## Phase 3 / Phase 5 Architecture Decisions (2026-12-07)
- **Native `fetch` + `node:crypto` for Razorpay:** Implemented Razorpay REST v1 calls without the CJS `razorpay` npm SDK to guarantee strict TypeScript NodeNext + Vercel serverless compatibility (`tsc -p tsconfig.json`) and straightforward Vitest HTTP stubbing.
- **No Frontend Secrets (`VITE_*`):** `RAZORPAY_KEY_ID` is returned dynamically per order by `/api/payments/razorpay/create-order`; `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `SUPABASE_SERVICE_ROLE_KEY`, and `SMTP_PASS` remain strictly server-only env vars.
- **Two-Stage Checkout Preserving Atomic Postgres Pricing/Inventory:** `place_customer_order` RPC computes prices, stock, coupons, shipping, and GST authoritatively inside PostgreSQL before `/api/payments/razorpay/create-order` fetches `final_amount` from DB in integer paise.
- **Keep `localhost` Strictly as Dev Fallback:** `getCanonicalAppUrl()` uses `VITE_APP_URL` / `APP_URL` in production and falls back to `window.location.origin` / `http://localhost:5173` only locally.
