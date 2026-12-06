# VISTORA — Beauty, Confidence & You

Multi-brand beauty and personal-care e-commerce platform for India (`INR`), built with **React + Vite + JavaScript/JSX + Tailwind CSS**, **Node.js + Express**, and **Supabase** (PostgreSQL, Auth, Storage, RLS).

---

## Project Structure

```text
├── .ai/                 # Permanent AI engineering memory & phase documentation
├── ref/                 # Approved design & requirements references
├── database_setup.sql               # Authoritative 26-section Phase 1 PostgreSQL/Supabase script
├── supabase_fix_admin_permissions.sql # Idempotent GRANT & RLS fix migration for Admin
├── supabase_phase2_storefront.sql   # Phase 2 Customer Storefront tables, RLS & RPC migration
├── client/                          # React + Vite + Tailwind CSS frontend (Storefront + /admin)
├── server/              # Node.js + Express REST API foundation
└── supabase/            # Early Phase 0/1 draft SQL files (superseded by database_setup.sql)
```

---

## Local Setup & Manual Supabase Preparation

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

- **Frontend (`client/.env`):** copy from `client/.env.example`

  ```env
  VITE_API_BASE_URL=http://localhost:4000
  VITE_SUPABASE_URL=https://<your-project>.supabase.co
  VITE_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>
  ```

- **Backend (`server/.env`):** copy from `server/.env.example` (never commit `.env` or `SUPABASE_SERVICE_ROLE_KEY`).

### 3. Execute Consolidated Database Setup & Storefront Migration

1. Open **Supabase Dashboard &rarr; SQL Editor &rarr; New Query**.
2. Review and execute [`database_setup.sql`](file:///d:/project_ecommerce/database_setup.sql) in full.
3. Execute [`supabase_fix_admin_permissions.sql`](file:///d:/project_ecommerce/supabase_fix_admin_permissions.sql) (ensures explicit `authenticated` `GRANT`s and Admin RLS policies).
4. Execute [`supabase_phase2_storefront.sql`](file:///d:/project_ecommerce/supabase_phase2_storefront.sql) (adds Customer Storefront tables, public/customer RLS policies, and checkout/tracking/review RPCs).
5. Execute [`supabase_seed_catalog.sql`](file:///d:/project_ecommerce/supabase_seed_catalog.sql) (seeds the 8 partner brands, initial 50 products, variants, and stock).
6. Execute [`supabase_seed_catalog_phase2.sql`](file:///d:/project_ecommerce/supabase_seed_catalog_phase2.sql) **after** `supabase_seed_catalog.sql` (seeds Indian GST tax classes/rates, 111 additional products across all 33 subcategories, variants, and stock).
7. Open **Authentication &rarr; Users** and create your real Administrator user (with email & password), then run the **Section 25.5 Super Admin Bootstrap** SQL block from `database_setup.sql`.
8. In **Authentication &rarr; URL Configuration**, allow `http://localhost:5173/admin/login`, `http://localhost:5173/admin/reset-password`, and `http://localhost:5173/account`.

### 4. Development & Verification Commands

```bash
# Run frontend (5173)
npm run dev:client

# Run frontend + backend concurrently
npm run dev

# Typecheck, lint, test, and build
npm run typecheck
npm run lint
npm run test
npm run build
```

- **Customer Storefront:** `http://localhost:5173/`
- **Admin Panel:** `http://localhost:5173/admin/login`
- **Health Check:** `http://localhost:4000/api/health` / `http://localhost:5173/system-status`
