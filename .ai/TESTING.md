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
