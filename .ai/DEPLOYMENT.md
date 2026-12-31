# DEPLOYMENT.md — VISTORA Supabase Manual Setup & Hosting Guide

> **Last Updated:** 2026-12-04
> **Status:** Phase 1 Ready for Manual Supabase Execution (Production deployment excluded from Phase 1)

---

## 1. Phase 1 Manual Supabase Setup Checklist

1. **Open Supabase Dashboard** for your VISTORA project.
2. **Open SQL Editor &rarr; New Query**.
3. **Review [`database_setup.sql`](file:///d:/project_ecommerce/database_setup.sql)** (Sections 1–26).
4. **Execute `database_setup.sql`** in full.
5. **Create First Administrator User:**
   - Go to **Authentication &rarr; Users &rarr; Add User**.
   - Enter your real Admin email and strong password (enable auto-confirm).
6. **Complete Super Admin Bootstrap:**
   - Copy the commented `DO $$ ... END $$;` block from **Section 25.5** of `database_setup.sql`.
   - Replace `<YOUR_ADMIN_EMAIL>` with your exact email and run it in SQL Editor.
7. **Verify Database Objects:**
   - Run **Section 26 Verification Queries** in SQL Editor and confirm:
     - All public tables exist with `rowsecurity = true`.
     - 6 parent categories and 33 subcategories seeded.
     - Roles (`super_admin`, `admin`, and future staff roles) and permissions seeded.
     - 5 Storage buckets (`product-images`, `brand-assets`, `category-images`, `banner-images`, `store-assets`) created.
     - Super Admin profile + `user_roles` entry confirmed.
8. **Dashboard Auth & Storage Configuration:**
   - In **Authentication &rarr; URL Configuration**, add:
     - `http://localhost:5173/admin/login`
     - `http://localhost:5173/admin/reset-password`
   - Confirm Email/Password sign-in provider is enabled (disable public signups if desired for admin-only Phase 1 testing).
9. **Verify Environment Variables:**
   - `client/.env`: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (never add `SUPABASE_SERVICE_ROLE_KEY` to `client/`).
10. **Run & Test Admin Panel:**
    - `npm run dev --workspace=client`
    - Open `http://localhost:5173/admin/login` and sign in with your Super Admin credentials.

---

## 2. Future Production Deployment (Out of Scope for Phase 1)

- Frontend SPA (`client/`) target: Vercel (`npm run build`).
- Backend API (`server/`) target: Dedicated Node.js host when checkout/payment webhooks/PDF invoices are added in future phases.


---

## Phase 3: Production Domain, Razorpay, Email & Supabase Configuration (2026-12-07)

### 1. Localhost URL Audit & `VITE_APP_URL` Resolution
- All customer auth links (`resetPasswordForEmail`, `signUp` email redirects in `client/src/pages/storefront/CustomerAuthPage.jsx`), admin password recovery (`client/src/contexts/AdminAuthContext.jsx`), and backend email/CORS URLs (`server/src/config/env.ts`, `server/src/app.ts`) resolve through `getCanonicalAppUrl()`.
- `http://localhost:5173` / `http://localhost:4000` remain solely as local-development fallbacks in `server/.env.example`, `client/.env.example`, and `getCanonicalAppUrl()` when `VITE_APP_URL` / `APP_URL` is unset. No hardcoded production redirects use localhost.

### 2. Required Environment Variables (Vercel & Local)
Set in **Vercel -> Project -> Settings -> Environment Variables** (never expose server secrets with `VITE_` prefix):

#### Frontend (`client/.env` / Vercel public build env)
- `VITE_APP_URL` — Canonical deployed domain (e.g., `https://your-domain.com`, no trailing slash)
- `VITE_SUPABASE_URL` — Supabase project URL
- `VITE_SUPABASE_PUBLISHABLE_KEY` — Supabase anon/publishable key
- `VITE_API_BASE_URL` — Leave empty when frontend and `/api` share the same Vercel origin

#### Backend (`server/.env` / Vercel server runtime env)
- `APP_URL` / `VITE_APP_URL` — Canonical public frontend URL for CORS & transactional emails
- `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` — **Required** for server-side Razorpay verification, webhooks, refunds & invoice generation
- `SUPABASE_JWT_SECRET` — Supabase JWT signing secret (if HS256 verification is enabled)
- `RAZORPAY_KEY_ID` — Razorpay Key ID (`rzp_test_...` or `rzp_live_...`)
- `RAZORPAY_KEY_SECRET` — Razorpay Key Secret (**server-only**)
- `RAZORPAY_WEBHOOK_SECRET` — Razorpay Webhook signing secret (**server-only**)
- Email Provider (choose one):
  - **Resend:** `RESEND_API_KEY` and `EMAIL_FROM`
  - **SMTP:** `SMTP_HOST`, `SMTP_PORT` (`587`), `SMTP_SECURE` (`false`/`true`), `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`

### 3. External Dashboard Setup Steps
1. **Supabase SQL Editor:** Review and run [`supabase_phase3_payments_gst_invoices.sql`](file:///d:/project_ecommerce/supabase_phase3_payments_gst_invoices.sql) once on your Supabase project.
2. **Supabase Auth -> URL Configuration:**
   - **Site URL:** `https://<your-domain>`
   - **Additional Redirect URLs:** `https://<your-domain>/**`, `http://localhost:5173/**` (dev only)
3. **Razorpay Dashboard -> Webhooks:**
   - **Webhook URL:** `https://<your-domain>/api/payments/razorpay/webhook`
   - **Secret:** Match `RAZORPAY_WEBHOOK_SECRET` in Vercel/server `.env`
   - **Active Events:** `payment.authorized`, `payment.captured`, `payment.failed`, `order.paid`, `refund.processed`, `refund.failed`
4. **Admin Tax & Store Settings (`/admin/taxes` & `/admin/settings`):**
   - Supply your legal business name, registered GSTIN, PAN, state/state code, business address, support contact, shipping rates/pincodes, and toggle Razorpay / Auto-Confirm / Auto-Invoice / Email Notifications.


---

## Supabase Auth Email Verification & Custom SMTP Setup (2026-12-31)

By default, Supabase's built-in mailer caps outbound auth emails (~2/hour across signup + password resets) and may drop/block delivery to external Gmail addresses. For reliable production email verification on `https://vistora-psi.vercel.app`:

1. **Supabase Dashboard -> Authentication -> Providers -> Email:**
   - Ensure **Enable Email provider** and **Confirm email** are turned ON.
2. **Supabase Dashboard -> Authentication -> URL Configuration:**
   - **Site URL:** `https://vistora-psi.vercel.app`
   - **Redirect URLs:** `https://vistora-psi.vercel.app/**`
3. **Supabase Dashboard -> Project Settings -> Authentication -> SMTP Settings (Custom SMTP via Resend):**
   - Enable **Custom SMTP**
   - **Sender email:** verified domain sender (e.g., `no-reply@your-verified-domain.com`)
   - **Sender name:** `VISTORA`
   - **Host:** `smtp.resend.com`
   - **Port:** `465` (or `587`)
   - **Username:** `resend`
   - **Password:** your Resend API key (`re_...`)
4. **Supabase Dashboard -> Authentication -> Email Templates -> Confirm signup:**
   - Keep `{{ .ConfirmationURL }}` (uses `emailRedirectTo` + Site URL) or verify it points back to `{{ .RedirectTo }}`.
5. **Logs:** Check **Supabase Dashboard -> Logs -> Auth Logs** if an email fails to deliver (`over_email_send_rate_limit`, SMTP `535`/`550`, or invalid redirect URL).
