# BUGS_AND_ISSUES.md — VISTORA Issue & Resolution Tracker

> **Last Updated:** 2026-12-04
> **Rule:** Log every bug, integration issue, security gap, or requirement conflict discovered during development along with root cause and verified fix.

---

## Resolved / Addressed Issues

| ID | Area | Description | Severity | Status | Resolution |
|---|---|---|---|---|---|
| ISS-001 | Design vs Requirements | `ref/DESIGN.md` targets fashion ("VELOURA") with terracotta, while `PROJECT_OVERVIEW.md` specifies VISTORA beauty with blush pink, cream, beige, ivory, rose gold. | High | Resolved | Reconciled in `client/src/styles/tokens.css` (`#fbf7f4` ivory, `#f5ece6` cream, `#f6e2e5` blush, `#733b43` AA-safe rose gold, `#2b2124` ink) and applied across Admin Panel. |
| ISS-003 | Shipping Rule Conflict | `PROJECT_OVERVIEW.md` specifies fixed shipping charge while `DESIGN.md` mentions shipping threshold. | Low | Resolved | `shipping_settings` & `shipping_zones` in `database_setup.sql` support fixed default charge, optional free-shipping threshold, and regional zones cleanly. |
| ISS-004 | TS vs JS & SQL Consolidation | Existing scaffold used `.ts`/`.tsx` and 3 draft files in `supabase/`; Phase 1 requires JS/JSX and a single `database_setup.sql`. | Medium | Resolved | Enabled `allowJs: true` in `client/tsconfig.app.json`, built all Admin Panel code in `.js`/`.jsx`, and consolidated DB setup into root `database_setup.sql`. |
| ISS-005 | Stale `.ai/` Docs | `CURRENT_STATE.md` and `PROGRESS.md` reported "no code written" while `client/`, `server/`, and `supabase/` existed. | Low | Resolved | Synchronized all `.ai/` docs with exact workspace state on 2026-12-04. |
| ISS-007 | Supabase 403 on `categories` & `admin_notifications` | PostgREST returned `403` (`42501`) on `categories` & `admin_notifications` and failed category inserts due to missing explicit PostgreSQL `GRANT`s for `authenticated`, missing `INSERT` policy on `admin_notifications`, and un-gated frontend queries. | High | Fix Prepared (Pending Owner SQL Run) | Created `supabase_fix_admin_permissions.sql`, updated `database_setup.sql`, hardened `AdminAuthContext.jsx` session check & gated queries on `authReady && can(...)`. |
| ISS-008 | Missing `/favicon.ico` 404 | `client/index.html` lacked `<link rel="icon">` and `client/public/` did not exist. | Low | Resolved | Added `client/public/favicon.svg`, `client/public/favicon.ico`, and `<link rel="icon">` tags in `client/index.html`. |

---

## Open Items Requiring Owner Action / Future Phases

| ID | Area | Description | Severity | Status | Action Needed |
|---|---|---|---|---|---|
| ISS-002 | Brand Asset | `ref/Vistora Beauty Elegance Logo.png` has a soft cream background halo and thin tagline contrast on light surfaces. | Medium | Open | Accessible typography wordmark (`VistoraLogo`) is used in Admin/Header; provide transparent SVG if desired for invoices/storefront. |
| ISS-006 | Remote Supabase Execution | `database_setup.sql` has not yet been executed in the remote Supabase project. | High (Blocker for live CRUD) | Open (Manual) | Owner executes `database_setup.sql` in Supabase SQL Editor and completes Section 25.5 Super Admin bootstrap. |


---

## Phase 3 / Phase 5 Issues Identified & Resolved (2026-12-07)
- **Resolved — `SelectInput` prop mismatch in `SettingsPage.jsx`:** Replaced `options` array prop with standard `<option>` children matching `AdminUI.jsx`.
- **Resolved — `URLSearchParams` ESLint global error:** Switched `operationsService.js` to `new window.URLSearchParams()`.
- **Resolved — Service-role `log_admin_activity` RPC trap:** `log_admin_activity` calls `public.is_admin()` (`auth.uid()`), which fails when invoked from `service_role`; updated `issueRazorpayRefund` to insert directly into `admin_activity_logs` with `actor_id`.
- **Resolved — Multi-refund balance validation & RBAC mismatch:** Added `remainingRefundable` check + pending refund lock in `issueRazorpayRefund`, added `assertValidPaymentTransition`, and aligned `/admin/payments` UI route permission to `resource="payments"`.
- **Open (External Setup):** `server/.env` lacks `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_JWT_SECRET`, and `RAZORPAY_*` keys; live Razorpay test checkout requires owner credentials & running `supabase_phase3_payments_gst_invoices.sql`.


---

## Registration & Email Verification Audit (2026-12-31)
- **Resolved in Frontend (`CustomerAuthPage.jsx`, `AccountPage.jsx`):**
  - Replaced misleading instant `"Registration successful..."` banner/redirect-to-login with a dedicated `verify_pending` view showing the exact registered email, spam-folder instructions, a **Resend Verification Email** button (`supabase.auth.resend`), loading indicator, and **Back to Sign In**.
  - Added silent duplicate detection (`data.user.identities.length === 0`) so registering an already-existing email shows an error instead of falsely claiming a verification email was sent.
  - Added unconfirmed-login detection (`email_not_confirmed`) with an inline **Resend Verification Email** action, plus rate-limit (`over_email_send_rate_limit`) and SMTP failure error mapping.
  - Updated `AccountPage.jsx` to surface Supabase callback errors (such as `otp_expired`) and email-verified confirmation banners (`type=signup`).
- **Open (External Supabase Dashboard Setup):** Live inbox delivery requires configuring **Custom SMTP (e.g. Resend)** and verifying **Authentication -> URL Configuration** in the Supabase Dashboard (the built-in Supabase mailer is rate-limited at ~2 emails/hour and restricted in production).
