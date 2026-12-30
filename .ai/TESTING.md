# TESTING.md — VISTORA Testing Plan & Verification Log

> **Last Updated:** 2026-12-04
> **Status:** All Local Checks & Unit/Component Tests Passing (16/16); Live Supabase Browser Verification Pending Owner SQL Execution

---

## 1. Executed Test & Verification Log (Observed 2026-12-04)

| Scope | Command | Result | Exact Observed Outcome |
|---|---|---|---|
| Typecheck (`server` + `client`) | `npm run typecheck` | **Passed** | `tsc --noEmit` (`server`) and `tsc -b --noEmit` (`client`) exited `0`. |
| ESLint (`server` + `client`) | `npm run lint` | **Passed** | `eslint src tests` (`server`) and `eslint src` (`client`) passed with 0 errors and 0 warnings. |
| Server API Tests | `npm run test --workspace=server` | **Passed (3/3)** | `tests/health.test.ts`: 3 passed (`GET /api/health`, `GET /api/auth/me` 401 guard, 404 envelope). |
| Client Unit & Component Tests | `npm run test --workspace=client` | **Passed (13/13)** | `Admin.test.jsx` (`7/7`), `Storefront.test.jsx` (`4/4`: `ProductCard`, `CustomerAuthPage`, `SkinQuizPage`, `OrderTrackingPage`), and `App.test.tsx` (`2/2`). |
| Full Production Build | `npm run build` | **Passed** | `server` compiled to `dist/`; `client` Vite build succeeded (`dist/index.html`, `dist/assets/AdminRoutes-j_TfAgwU.js`, `dist/assets/index-zmElbUnl.js` in 20.32s). |

---

## 2. Live Browser / Supabase Checks Pending Manual SQL Execution

After executing `database_setup.sql`, `supabase_fix_admin_permissions.sql`, and `supabase_phase2_storefront.sql` in Supabase SQL Editor:
1. Verify Admin login at `/admin/login`, `categories` / `admin_notifications` `200 OK`, and product creation with image upload.
2. Verify Customer Storefront at `/`, `/shop`, `/product/:slug`, `/wishlist`, `/cart`, `/checkout`, `/orders/track`, `/skin-quiz`, and `/contact` against live Supabase tables & RPCs.
3. Verify zero `403`/`404` console errors and confirm unauthorized/customer accounts remain blocked from Admin operations.


---

## Phase 3 / Phase 5 Automated Verification (2026-12-07)
- `npm run typecheck` (`server` + `client`): **Passed** (0 errors).
- `npm run lint` (`server` + `client`): **Passed** (0 errors).
- `npm run test`:
  - `@vistora/server`: **2 test files passed, 13 tests passed** (`tests/payments.test.ts`: 10 tests covering checkout/webhook HMAC signatures, raw-body webhook validation, idempotent webhook duplicate handling, payment method masking, state transitions, amount/currency mismatch, ownership `403`, over-refund & pending-refund guards; `tests/health.test.ts`: 3 tests).
  - `@vistora/client`: **3 test files passed, 16 tests passed** (`src/tests/Admin.test.jsx`: 8 tests including `PaymentsPage`; `src/tests/Storefront.test.jsx`: 6 tests including `getCanonicalAppUrl` and `InvoiceModal` CGST/SGST/HSN rendering; `src/tests/App.test.tsx`: 2 tests).
- `npm run build` (`server` `tsc` + `client` `vite build`): **Passed**.
- **Pending Live Tests (Not yet run):** End-to-end Razorpay sandbox checkout & webhook delivery against live Supabase/Vercel deployment (requires `supabase_phase3_payments_gst_invoices.sql` execution and Razorpay/Supabase service-role credentials).
