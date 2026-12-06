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
