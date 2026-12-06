-- ============================================================================
-- VISTORA E-COMMERCE PLATFORM — PHASE 1 DATABASE SETUP (CONSOLIDATED)
-- ============================================================================
--
-- SECTION 1: INTRODUCTION AND EXECUTION INSTRUCTIONS
-- ----------------------------------------------------------------------------
-- Project:     VISTORA ("Beauty, Confidence & You")
-- Model:       Own-inventory multi-brand beauty & personal-care retail (India, INR)
-- Scope:       Phase 1 — Admin Panel & Relational Database Foundation
-- File:        database_setup.sql (Single Consolidated Setup Script)
--
-- IMPORTANT EXECUTION NOTES (MANUAL OWNER SETUP):
-- 1. Do NOT execute this script from frontend code or expose service-role keys.
-- 2. Open your Supabase Dashboard -> SQL Editor -> New Query.
-- 3. Review this entire script, paste it into the SQL Editor, and run it once.
-- 4. Create your first Admin user in Supabase Dashboard -> Authentication -> Users
--    (Add User with email + strong password, auto-confirm email).
-- 5. Run the Owner-Controlled Super Admin Bootstrap snippet at the bottom of
--    Section 25 (replacing '<YOUR_ADMIN_EMAIL>') inside the SQL Editor.
-- 6. Run the Verification Queries in Section 26 to confirm all tables,
--    constraints, triggers, functions, RLS policies, storage buckets, and seed
--    data are active.
-- 7. Configure Supabase Dashboard Auth settings (Site URL, Redirect URLs for
--    /admin/login and /admin/reset-password) and Storage MIME/size limits.
-- ============================================================================


-- ============================================================================
-- SECTION 2: EXTENSIONS AND PREREQUISITES
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "pgcrypto";


-- ============================================================================
-- SECTION 3: ENUMS AND LOOKUP STRUCTURES
-- ============================================================================
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'account_type_enum') THEN
    CREATE TYPE public.account_type_enum AS ENUM ('customer', 'staff', 'admin');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'permission_action_enum') THEN
    CREATE TYPE public.permission_action_enum AS ENUM ('read', 'create', 'update', 'delete', 'export', 'approve');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'product_type_enum') THEN
    CREATE TYPE public.product_type_enum AS ENUM ('physical', 'digital');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'stock_movement_reason_enum') THEN
    CREATE TYPE public.stock_movement_reason_enum AS ENUM (
      'initial_stock',
      'purchase_received',
      'stock_addition',
      'stock_reduction',
      'manual_adjustment',
      'order_placed',
      'order_cancelled',
      'return_restocked',
      'damage_expired'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'discount_type_enum') THEN
    CREATE TYPE public.discount_type_enum AS ENUM ('percentage', 'flat');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'order_status_enum') THEN
    CREATE TYPE public.order_status_enum AS ENUM (
      'placed',
      'confirmed',
      'packed',
      'shipped',
      'out_for_delivery',
      'delivered',
      'cancelled',
      'return_requested',
      'returned'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_status_enum') THEN
    CREATE TYPE public.payment_status_enum AS ENUM (
      'pending',
      'paid',
      'failed',
      'refunded',
      'partially_refunded'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'payment_method_enum') THEN
    CREATE TYPE public.payment_method_enum AS ENUM ('online', 'cod');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'purchase_order_status_enum') THEN
    CREATE TYPE public.purchase_order_status_enum AS ENUM (
      'draft',
      'ordered',
      'partially_received',
      'received',
      'cancelled'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'banner_placement_enum') THEN
    CREATE TYPE public.banner_placement_enum AS ENUM (
      'announcement',
      'hero',
      'promo_left',
      'promo_right',
      'category_spotlight'
    );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'notification_severity_enum') THEN
    CREATE TYPE public.notification_severity_enum AS ENUM ('info', 'warning', 'success', 'error');
  END IF;
END
$$;


-- ============================================================================
-- SECTION 4: ADMIN PROFILES, ROLES AND PERMISSIONS
-- ============================================================================
-- Links 1:1 with Supabase auth.users. Passwords are NEVER stored here.
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  account_type public.account_type_enum NOT NULL DEFAULT 'customer',
  avatar_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT,
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource TEXT NOT NULL,
  action public.permission_action_enum NOT NULL,
  description TEXT,
  CONSTRAINT uq_permissions_resource_action UNIQUE (resource, action)
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE RESTRICT,
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  CONSTRAINT uq_user_roles_user_role UNIQUE (user_id, role_id)
);

-- Foundation table for future Phase 4 Staff Portal accounts (no staff UI in Phase 1)
CREATE TABLE IF NOT EXISTS public.staff_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  employee_code TEXT UNIQUE,
  department TEXT,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- SECTION 5: BRANDS AND CATEGORIES
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.brands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  logo_url TEXT,
  logo_path TEXT,
  description TEXT,
  country_of_origin TEXT,
  website_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id UUID REFERENCES public.categories(id) ON DELETE RESTRICT,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  image_url TEXT,
  image_path TEXT,
  icon_name TEXT,
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_categories_no_self_parent CHECK (parent_id IS NULL OR parent_id <> id)
);


-- ============================================================================
-- SECTION 6: PRODUCTS, IMAGES AND VARIANTS
-- ============================================================================
-- Supports both standalone products (no variants) and multi-variant products.
-- tax_class_id FK is attached in Section 17 after tax_classes is created.
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id UUID NOT NULL REFERENCES public.brands(id) ON DELETE RESTRICT,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  subcategory_id UUID REFERENCES public.categories(id) ON DELETE RESTRICT,
  tax_class_id UUID,
  product_type public.product_type_enum NOT NULL DEFAULT 'physical',
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  sku TEXT NOT NULL UNIQUE,
  barcode TEXT UNIQUE,
  short_description TEXT,
  description TEXT,
  skin_types TEXT[] NOT NULL DEFAULT '{}',
  concerns TEXT[] NOT NULL DEFAULT '{}',
  specifications JSONB NOT NULL DEFAULT '{}'::JSONB,
  mrp NUMERIC(12,2) NOT NULL CHECK (mrp >= 0),
  selling_price NUMERIC(12,2) NOT NULL CHECK (selling_price >= 0 AND selling_price <= mrp),
  discount_percent NUMERIC(5,2) GENERATED ALWAYS AS (
    CASE
      WHEN mrp > 0 THEN ROUND(((mrp - selling_price) / mrp) * 100, 2)
      ELSE 0
    END
  ) STORED,
  has_variants BOOLEAN NOT NULL DEFAULT FALSE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_best_seller BOOLEAN NOT NULL DEFAULT FALSE,
  is_new_arrival BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  avg_rating NUMERIC(3,2) NOT NULL DEFAULT 0 CHECK (avg_rating >= 0 AND avg_rating <= 5),
  review_count INT NOT NULL DEFAULT 0 CHECK (review_count >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  sku TEXT NOT NULL UNIQUE,
  barcode TEXT UNIQUE,
  variant_label TEXT NOT NULL,
  size_label TEXT,
  volume_label TEXT,
  weight_label TEXT,
  pack_size TEXT,
  colour_name TEXT,
  colour_hex TEXT,
  shade_name TEXT,
  skin_type_tag TEXT,
  custom_attribute_name TEXT,
  custom_attribute_value TEXT,
  mrp NUMERIC(12,2) CHECK (mrp IS NULL OR mrp >= 0),
  selling_price NUMERIC(12,2) CHECK (selling_price IS NULL OR selling_price >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_variant_mrp_selling CHECK (
    mrp IS NULL OR selling_price IS NULL OR selling_price <= mrp
  )
);

CREATE TABLE IF NOT EXISTS public.product_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  image_url TEXT NOT NULL,
  storage_path TEXT,
  alt_text TEXT NOT NULL DEFAULT '',
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- SECTION 7: SUPPLIERS AND PURCHASING
-- ============================================================================
-- Own-inventory sourcing only (NOT a third-party seller marketplace).
CREATE TABLE IF NOT EXISTS public.suppliers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT UNIQUE,
  contact_person TEXT,
  phone TEXT,
  email TEXT,
  address TEXT,
  city TEXT,
  state TEXT,
  pincode TEXT CHECK (pincode IS NULL OR pincode ~ '^[0-9]{6}$'),
  gstin TEXT,
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.supplier_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE RESTRICT,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE CASCADE,
  supplier_sku TEXT,
  cost_price NUMERIC(12,2) CHECK (cost_price IS NULL OR cost_price >= 0),
  min_order_qty INT NOT NULL DEFAULT 1 CHECK (min_order_qty > 0),
  lead_time_days INT CHECK (lead_time_days IS NULL OR lead_time_days >= 0),
  is_preferred BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.purchase_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  po_number TEXT NOT NULL UNIQUE,
  supplier_id UUID NOT NULL REFERENCES public.suppliers(id) ON DELETE RESTRICT,
  status public.purchase_order_status_enum NOT NULL DEFAULT 'draft',
  order_date DATE NOT NULL DEFAULT CURRENT_DATE,
  expected_date DATE,
  received_at TIMESTAMPTZ,
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.purchase_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  purchase_order_id UUID NOT NULL REFERENCES public.purchase_orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  ordered_qty INT NOT NULL CHECK (ordered_qty > 0),
  received_qty INT NOT NULL DEFAULT 0 CHECK (received_qty >= 0 AND received_qty <= ordered_qty),
  unit_cost NUMERIC(12,2) NOT NULL CHECK (unit_cost >= 0),
  line_total NUMERIC(12,2) GENERATED ALWAYS AS (ROUND(ordered_qty * unit_cost, 2)) STORED
);


-- ============================================================================
-- SECTION 8: INVENTORY
-- ============================================================================
-- Supports both product-level stock (variant_id IS NULL) and variant-level stock.
CREATE TABLE IF NOT EXISTS public.inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE CASCADE,
  stock_quantity INT NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
  reserved_quantity INT NOT NULL DEFAULT 0 CHECK (reserved_quantity >= 0 AND reserved_quantity <= stock_quantity),
  low_stock_threshold INT NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Immutable stock ledger (never silently overwritten)
CREATE TABLE IF NOT EXISTS public.inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_id UUID NOT NULL REFERENCES public.inventory(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  change_amount INT NOT NULL CHECK (change_amount <> 0),
  previous_qty INT NOT NULL CHECK (previous_qty >= 0),
  new_qty INT NOT NULL CHECK (new_qty >= 0),
  reason public.stock_movement_reason_enum NOT NULL,
  notes TEXT,
  reference_type TEXT,
  reference_id UUID,
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- SECTION 9: TAX CONFIGURATION (INDIAN GST)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.tax_classes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  code TEXT NOT NULL UNIQUE,
  hsn_code TEXT,
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.tax_rates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tax_class_id UUID NOT NULL REFERENCES public.tax_classes(id) ON DELETE RESTRICT,
  rate_name TEXT NOT NULL,
  total_gst_rate NUMERIC(5,2) NOT NULL CHECK (total_gst_rate >= 0 AND total_gst_rate <= 28),
  cgst_rate NUMERIC(5,2) NOT NULL CHECK (cgst_rate >= 0 AND cgst_rate <= 14),
  sgst_rate NUMERIC(5,2) NOT NULL CHECK (sgst_rate >= 0 AND sgst_rate <= 14),
  igst_rate NUMERIC(5,2) NOT NULL CHECK (igst_rate >= 0 AND igst_rate <= 28),
  effective_from DATE NOT NULL DEFAULT CURRENT_DATE,
  effective_to DATE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_tax_rate_dates CHECK (effective_to IS NULL OR effective_to >= effective_from),
  CONSTRAINT chk_tax_split_consistency CHECK (
    (cgst_rate + sgst_rate = total_gst_rate OR (cgst_rate = 0 AND sgst_rate = 0))
    AND (igst_rate = total_gst_rate OR igst_rate = 0)
  )
);

CREATE TABLE IF NOT EXISTS public.business_tax_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  gst_registered BOOLEAN NOT NULL DEFAULT TRUE,
  legal_name TEXT,
  gstin TEXT,
  pan TEXT,
  registered_state TEXT,
  registered_state_code TEXT,
  prices_include_gst BOOLEAN NOT NULL DEFAULT TRUE,
  default_tax_class_id UUID REFERENCES public.tax_classes(id) ON DELETE SET NULL,
  invoice_prefix TEXT NOT NULL DEFAULT 'VIS',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- SECTION 10: COUPONS AND PROMOTIONS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.coupons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  title TEXT,
  description TEXT,
  discount_type public.discount_type_enum NOT NULL,
  discount_value NUMERIC(12,2) NOT NULL CHECK (discount_value > 0),
  min_order_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (min_order_amount >= 0),
  max_discount_amount NUMERIC(12,2) CHECK (max_discount_amount IS NULL OR max_discount_amount >= 0),
  usage_limit INT CHECK (usage_limit IS NULL OR usage_limit > 0),
  per_customer_limit INT NOT NULL DEFAULT 1 CHECK (per_customer_limit > 0),
  used_count INT NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  applies_to_all_products BOOLEAN NOT NULL DEFAULT TRUE,
  starts_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_coupon_dates CHECK (expires_at IS NULL OR expires_at > starts_at),
  CONSTRAINT chk_coupon_percentage CHECK (discount_type <> 'percentage' OR discount_value <= 100)
);

CREATE TABLE IF NOT EXISTS public.coupon_products (
  coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  PRIMARY KEY (coupon_id, product_id)
);

CREATE TABLE IF NOT EXISTS public.coupon_categories (
  coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
  PRIMARY KEY (coupon_id, category_id)
);


-- ============================================================================
-- SECTION 11: CUSTOMERS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.customer_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES public.profiles(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  phone TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'blocked')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.customer_addresses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id UUID NOT NULL REFERENCES public.customer_profiles(id) ON DELETE CASCADE,
  label TEXT NOT NULL DEFAULT 'Home',
  recipient_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  line1 TEXT NOT NULL,
  line2 TEXT,
  landmark TEXT,
  city TEXT NOT NULL,
  state TEXT NOT NULL,
  pincode TEXT NOT NULL CHECK (pincode ~ '^[0-9]{6}$'),
  country TEXT NOT NULL DEFAULT 'India',
  is_default_shipping BOOLEAN NOT NULL DEFAULT FALSE,
  is_default_billing BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- SECTION 12: ORDERS AND ORDER HISTORY (HISTORICAL SNAPSHOTS PRESERVED)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number TEXT NOT NULL UNIQUE,
  customer_id UUID REFERENCES public.customer_profiles(id) ON DELETE RESTRICT,
  customer_name_snapshot TEXT NOT NULL,
  customer_email_snapshot TEXT NOT NULL,
  customer_phone_snapshot TEXT,
  billing_address_snapshot JSONB NOT NULL,
  delivery_address_snapshot JSONB NOT NULL,
  order_status public.order_status_enum NOT NULL DEFAULT 'placed',
  payment_status public.payment_status_enum NOT NULL DEFAULT 'pending',
  payment_method public.payment_method_enum NOT NULL DEFAULT 'online',
  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (subtotal >= 0),
  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  coupon_code_snapshot TEXT,
  shipping_charge NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (shipping_charge >= 0),
  taxable_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (taxable_amount >= 0),
  cgst_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cgst_amount >= 0),
  sgst_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (sgst_amount >= 0),
  igst_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (igst_amount >= 0),
  tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (tax_amount >= 0),
  final_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (final_amount >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  notes TEXT,
  ordered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID REFERENCES public.products(id) ON DELETE SET NULL,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
  product_name_snapshot TEXT NOT NULL,
  brand_name_snapshot TEXT NOT NULL DEFAULT '',
  sku_snapshot TEXT NOT NULL DEFAULT '',
  variant_description_snapshot TEXT NOT NULL DEFAULT '',
  hsn_code_snapshot TEXT,
  tax_class_snapshot TEXT,
  quantity INT NOT NULL CHECK (quantity > 0),
  mrp_snapshot NUMERIC(12,2) NOT NULL CHECK (mrp_snapshot >= 0),
  selling_price_snapshot NUMERIC(12,2) NOT NULL CHECK (selling_price_snapshot >= 0),
  discount_snapshot NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount_snapshot >= 0),
  applied_tax_rate NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (applied_tax_rate >= 0),
  cgst_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cgst_amount >= 0),
  sgst_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (sgst_amount >= 0),
  igst_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (igst_amount >= 0),
  line_total NUMERIC(12,2) NOT NULL CHECK (line_total >= 0)
);

CREATE TABLE IF NOT EXISTS public.order_status_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  previous_status public.order_status_enum,
  new_status public.order_status_enum NOT NULL,
  comment TEXT,
  changed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.coupon_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id UUID NOT NULL REFERENCES public.coupons(id) ON DELETE RESTRICT,
  order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE RESTRICT,
  customer_id UUID REFERENCES public.customer_profiles(id) ON DELETE SET NULL,
  discount_applied NUMERIC(12,2) NOT NULL CHECK (discount_applied >= 0),
  redeemed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- SECTION 13: INVOICES (IMMUTABLE TAX & BILLING SNAPSHOTS)
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE RESTRICT,
  invoice_number TEXT NOT NULL UNIQUE,
  seller_legal_name TEXT NOT NULL DEFAULT '',
  seller_gstin TEXT NOT NULL DEFAULT '',
  seller_state TEXT NOT NULL DEFAULT '',
  buyer_name TEXT NOT NULL,
  buyer_state TEXT NOT NULL DEFAULT '',
  billing_address_snapshot JSONB NOT NULL DEFAULT '{}'::JSONB,
  delivery_address_snapshot JSONB NOT NULL DEFAULT '{}'::JSONB,
  subtotal NUMERIC(12,2) NOT NULL CHECK (subtotal >= 0),
  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount_amount >= 0),
  shipping_charge NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (shipping_charge >= 0),
  taxable_amount NUMERIC(12,2) NOT NULL CHECK (taxable_amount >= 0),
  total_tax NUMERIC(12,2) NOT NULL CHECK (total_tax >= 0),
  final_amount NUMERIC(12,2) NOT NULL CHECK (final_amount >= 0),
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.invoice_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  order_item_id UUID REFERENCES public.order_items(id) ON DELETE SET NULL,
  product_name_snapshot TEXT NOT NULL,
  sku_snapshot TEXT NOT NULL DEFAULT '',
  variant_description_snapshot TEXT NOT NULL DEFAULT '',
  hsn_code_snapshot TEXT,
  tax_class_snapshot TEXT,
  quantity INT NOT NULL CHECK (quantity > 0),
  mrp_snapshot NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (mrp_snapshot >= 0),
  selling_price_snapshot NUMERIC(12,2) NOT NULL CHECK (selling_price_snapshot >= 0),
  discount_snapshot NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (discount_snapshot >= 0),
  applied_tax_rate NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (applied_tax_rate >= 0),
  taxable_value NUMERIC(12,2) NOT NULL CHECK (taxable_value >= 0),
  cgst_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cgst_amount >= 0),
  sgst_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (sgst_amount >= 0),
  igst_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (igst_amount >= 0),
  line_total NUMERIC(12,2) NOT NULL CHECK (line_total >= 0)
);

CREATE TABLE IF NOT EXISTS public.invoice_tax_breakdowns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID NOT NULL REFERENCES public.invoices(id) ON DELETE CASCADE,
  tax_class_name TEXT,
  hsn_code TEXT,
  applied_tax_rate NUMERIC(5,2) NOT NULL CHECK (applied_tax_rate >= 0),
  taxable_amount NUMERIC(12,2) NOT NULL CHECK (taxable_amount >= 0),
  cgst_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cgst_amount >= 0),
  sgst_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (sgst_amount >= 0),
  igst_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (igst_amount >= 0)
);


-- ============================================================================
-- SECTION 14: BANNERS AND CONTENT
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  placement public.banner_placement_enum NOT NULL DEFAULT 'hero',
  desktop_image_url TEXT,
  desktop_image_path TEXT,
  mobile_image_url TEXT,
  mobile_image_path TEXT,
  link_destination TEXT,
  display_order INT NOT NULL DEFAULT 0,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_banner_dates CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at >= starts_at)
);

CREATE TABLE IF NOT EXISTS public.content_pages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  body_markdown TEXT NOT NULL DEFAULT '',
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- SECTION 15: BUSINESS AND SHIPPING SETTINGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.business_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  store_name TEXT NOT NULL DEFAULT 'VISTORA',
  tagline TEXT NOT NULL DEFAULT 'Beauty, Confidence & You',
  logo_url TEXT,
  logo_path TEXT,
  support_email TEXT,
  support_phone TEXT,
  business_address TEXT,
  city TEXT,
  state TEXT,
  pincode TEXT CHECK (pincode IS NULL OR pincode ~ '^[0-9]{6}$'),
  country TEXT NOT NULL DEFAULT 'India',
  currency TEXT NOT NULL DEFAULT 'INR',
  website_status TEXT NOT NULL DEFAULT 'active' CHECK (website_status IN ('active', 'maintenance', 'coming_soon')),
  business_info TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.shipping_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  shipping_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  default_shipping_charge NUMERIC(12,2) CHECK (default_shipping_charge IS NULL OR default_shipping_charge >= 0),
  free_shipping_threshold NUMERIC(12,2) CHECK (free_shipping_threshold IS NULL OR free_shipping_threshold >= 0),
  estimated_delivery_days TEXT,
  cod_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  delivery_notes TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.shipping_zones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  zone_name TEXT NOT NULL UNIQUE,
  states TEXT[] NOT NULL DEFAULT '{}',
  shipping_charge NUMERIC(12,2) NOT NULL CHECK (shipping_charge >= 0),
  free_shipping_threshold NUMERIC(12,2) CHECK (free_shipping_threshold IS NULL OR free_shipping_threshold >= 0),
  estimated_days TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- SECTION 16: NOTIFICATIONS AND ACTIVITY LOGS
-- ============================================================================
CREATE TABLE IF NOT EXISTS public.admin_notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient_user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  severity public.notification_severity_enum NOT NULL DEFAULT 'info',
  entity_type TEXT,
  entity_id TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.admin_activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_email TEXT,
  actor_role TEXT,
  action_type TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  summary TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- SECTION 17: INDEXES AND CONSTRAINTS
-- ============================================================================
-- Deferred cross-section foreign keys
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'fk_products_tax_class'
  ) THEN
    ALTER TABLE public.products
      ADD CONSTRAINT fk_products_tax_class
      FOREIGN KEY (tax_class_id) REFERENCES public.tax_classes(id) ON DELETE RESTRICT;
  END IF;
END
$$;

-- Uniqueness constraints for product-level vs variant-level inventory & supplier rows
CREATE UNIQUE INDEX IF NOT EXISTS uq_inventory_product_default
  ON public.inventory (product_id) WHERE variant_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_inventory_variant
  ON public.inventory (variant_id) WHERE variant_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_supplier_product_default
  ON public.supplier_products (supplier_id, product_id) WHERE variant_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_supplier_product_variant
  ON public.supplier_products (supplier_id, product_id, variant_id) WHERE variant_id IS NOT NULL;

-- Performance indexes
CREATE INDEX IF NOT EXISTS idx_profiles_account_type ON public.profiles(account_type, is_active);
CREATE INDEX IF NOT EXISTS idx_user_roles_user_id ON public.user_roles(user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_categories_parent_id ON public.categories(parent_id);
CREATE INDEX IF NOT EXISTS idx_categories_display_order ON public.categories(display_order);
CREATE INDEX IF NOT EXISTS idx_brands_active ON public.brands(is_active, is_archived);
CREATE INDEX IF NOT EXISTS idx_products_brand_id ON public.products(brand_id);
CREATE INDEX IF NOT EXISTS idx_products_category_id ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_subcategory_id ON public.products(subcategory_id);
CREATE INDEX IF NOT EXISTS idx_products_tax_class_id ON public.products(tax_class_id);
CREATE INDEX IF NOT EXISTS idx_products_active ON public.products(is_active, is_archived);
CREATE INDEX IF NOT EXISTS idx_product_variants_product_id ON public.product_variants(product_id);
CREATE INDEX IF NOT EXISTS idx_product_images_product_id ON public.product_images(product_id, sort_order);
CREATE INDEX IF NOT EXISTS idx_supplier_products_product_id ON public.supplier_products(product_id);
CREATE INDEX IF NOT EXISTS idx_purchase_orders_supplier_id ON public.purchase_orders(supplier_id, status);
CREATE INDEX IF NOT EXISTS idx_inventory_product_id ON public.inventory(product_id);
CREATE INDEX IF NOT EXISTS idx_inventory_movements_inventory_id ON public.inventory_movements(inventory_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_inventory_movements_product_id ON public.inventory_movements(product_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tax_rates_class_dates ON public.tax_rates(tax_class_id, is_active, effective_from DESC);
CREATE INDEX IF NOT EXISTS idx_coupons_active_dates ON public.coupons(is_active, starts_at, expires_at);
CREATE INDEX IF NOT EXISTS idx_customer_addresses_customer_id ON public.customer_addresses(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_customer_id ON public.orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(order_status, payment_status);
CREATE INDEX IF NOT EXISTS idx_orders_ordered_at ON public.orders(ordered_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_status_history_order_id ON public.order_status_history(order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_invoices_order_id ON public.invoices(order_id);
CREATE INDEX IF NOT EXISTS idx_banners_active_order ON public.banners(is_active, display_order);
CREATE INDEX IF NOT EXISTS idx_admin_notifications_unread ON public.admin_notifications(is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_created_at ON public.admin_activity_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_admin_activity_logs_entity ON public.admin_activity_logs(entity_type, entity_id);


-- ============================================================================
-- SECTION 18: TIMESTAMP FUNCTIONS
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


-- ============================================================================
-- SECTION 19: TRIGGERS
-- ============================================================================
-- 19.1 Updated-at triggers
DO $$
DECLARE
  tbl TEXT;
  tables_with_updated_at TEXT[] := ARRAY[
    'profiles', 'roles', 'staff_profiles', 'brands', 'categories',
    'products', 'product_variants', 'suppliers', 'supplier_products',
    'purchase_orders', 'inventory', 'tax_classes', 'tax_rates',
    'business_tax_settings', 'coupons', 'customer_profiles',
    'customer_addresses', 'orders', 'banners', 'content_pages',
    'business_settings', 'shipping_settings', 'shipping_zones'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables_with_updated_at LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END
$$;

-- 19.2 Prevent circular category hierarchies (e.g. A -> B -> A)
CREATE OR REPLACE FUNCTION public.prevent_category_cycle()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
  curr_parent UUID;
  hop_count INT := 0;
BEGIN
  curr_parent := NEW.parent_id;
  WHILE curr_parent IS NOT NULL LOOP
    IF curr_parent = NEW.id THEN
      RAISE EXCEPTION 'Invalid category hierarchy: circular parent relationship detected.';
    END IF;
    hop_count := hop_count + 1;
    IF hop_count > 10 THEN
      RAISE EXCEPTION 'Invalid category hierarchy: maximum nesting depth exceeded.';
    END IF;
    SELECT parent_id INTO curr_parent FROM public.categories WHERE id = curr_parent;
  END LOOP;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_categories_prevent_cycle ON public.categories;
CREATE TRIGGER trg_categories_prevent_cycle
  BEFORE INSERT OR UPDATE OF parent_id ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.prevent_category_cycle();

-- 19.3 Ensure only one primary image per product
CREATE OR REPLACE FUNCTION public.ensure_single_primary_image()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.is_primary THEN
    UPDATE public.product_images
    SET is_primary = FALSE
    WHERE product_id = NEW.product_id
      AND id <> NEW.id
      AND is_primary = TRUE;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_product_images_single_primary ON public.product_images;
CREATE TRIGGER trg_product_images_single_primary
  BEFORE INSERT OR UPDATE OF is_primary ON public.product_images
  FOR EACH ROW EXECUTE FUNCTION public.ensure_single_primary_image();

-- 19.4 Protect privilege columns on profiles from non-Super-Admin tampering
CREATE OR REPLACE FUNCTION public.protect_profile_privilege_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF (NEW.account_type IS DISTINCT FROM OLD.account_type OR NEW.is_active IS DISTINCT FROM OLD.is_active) THEN
    IF auth.uid() IS NOT NULL AND NOT public.is_super_admin() THEN
      RAISE EXCEPTION 'Only a Super Admin can modify account_type or active status.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_protect_privileges ON public.profiles;
CREATE TRIGGER trg_profiles_protect_privileges
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privilege_columns();

-- 19.5 Auto-create a non-privileged customer profile when an Auth user is created
-- Never trusts user-editable metadata for role assignment.
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, account_type, is_active)
  VALUES (
    NEW.id,
    COALESCE(NEW.email, ''),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    'customer',
    TRUE
  )
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();


-- ============================================================================
-- SECTION 20: SECURE DATABASE FUNCTIONS
-- ============================================================================
-- 20.1 Role & Permission Evaluators (never read user_metadata)
CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.user_roles ur ON ur.user_id = p.id AND ur.is_active = TRUE
    JOIN public.roles r ON r.id = ur.role_id AND r.is_active = TRUE
    WHERE p.id = auth.uid()
      AND p.account_type = 'admin'
      AND p.is_active = TRUE
      AND r.slug = 'super_admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    JOIN public.user_roles ur ON ur.user_id = p.id AND ur.is_active = TRUE
    JOIN public.roles r ON r.id = ur.role_id AND r.is_active = TRUE
    WHERE p.id = auth.uid()
      AND p.account_type = 'admin'
      AND p.is_active = TRUE
      AND r.slug IN ('super_admin', 'admin')
  );
$$;

CREATE OR REPLACE FUNCTION public.has_permission(target_resource TEXT, target_action TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT CASE
    WHEN auth.uid() IS NULL THEN FALSE
    WHEN public.is_super_admin() THEN TRUE
    ELSE EXISTS (
      SELECT 1
      FROM public.profiles p
      JOIN public.user_roles ur ON ur.user_id = p.id AND ur.is_active = TRUE
      JOIN public.roles r ON r.id = ur.role_id AND r.is_active = TRUE
      JOIN public.role_permissions rp ON rp.role_id = r.id
      JOIN public.permissions perm ON perm.id = rp.permission_id
      WHERE p.id = auth.uid()
        AND p.is_active = TRUE
        AND p.account_type IN ('admin', 'staff')
        AND perm.resource = target_resource
        AND perm.action::TEXT = target_action
    )
  END;
$$;

-- 20.2 Current Admin Context for Frontend Authorization & Navigation
CREATE OR REPLACE FUNCTION public.get_my_admin_context()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_profile RECORD;
  v_roles TEXT[];
  v_permissions TEXT[];
BEGIN
  IF auth.uid() IS NULL THEN
    RETURN jsonb_build_object('authenticated', FALSE);
  END IF;

  SELECT id, full_name, email, phone, account_type, avatar_url, is_active
  INTO v_profile
  FROM public.profiles
  WHERE id = auth.uid();

  IF NOT FOUND OR NOT v_profile.is_active OR v_profile.account_type <> 'admin' THEN
    RETURN jsonb_build_object(
      'authenticated', TRUE,
      'is_admin', FALSE,
      'is_active', COALESCE(v_profile.is_active, FALSE)
    );
  END IF;

  SELECT COALESCE(ARRAY_AGG(DISTINCT r.slug), '{}')
  INTO v_roles
  FROM public.user_roles ur
  JOIN public.roles r ON r.id = ur.role_id
  WHERE ur.user_id = auth.uid()
    AND ur.is_active = TRUE
    AND r.is_active = TRUE;

  IF 'super_admin' = ANY(v_roles) THEN
    SELECT COALESCE(ARRAY_AGG(DISTINCT (perm.resource || ':' || perm.action::TEXT)), '{}')
    INTO v_permissions
    FROM public.permissions perm;
  ELSE
    SELECT COALESCE(ARRAY_AGG(DISTINCT (perm.resource || ':' || perm.action::TEXT)), '{}')
    INTO v_permissions
    FROM public.user_roles ur
    JOIN public.roles r ON r.id = ur.role_id AND r.is_active = TRUE
    JOIN public.role_permissions rp ON rp.role_id = r.id
    JOIN public.permissions perm ON perm.id = rp.permission_id
    WHERE ur.user_id = auth.uid()
      AND ur.is_active = TRUE;
  END IF;

  RETURN jsonb_build_object(
    'authenticated', TRUE,
    'is_admin', ('super_admin' = ANY(v_roles) OR 'admin' = ANY(v_roles)),
    'is_super_admin', ('super_admin' = ANY(v_roles)),
    'profile', jsonb_build_object(
      'id', v_profile.id,
      'full_name', v_profile.full_name,
      'email', v_profile.email,
      'phone', v_profile.phone,
      'account_type', v_profile.account_type,
      'avatar_url', v_profile.avatar_url
    ),
    'roles', v_roles,
    'permissions', v_permissions
  );
END;
$$;

-- 20.3 Secure Audit Logger
CREATE OR REPLACE FUNCTION public.log_admin_activity(
  p_action_type TEXT,
  p_entity_type TEXT,
  p_entity_id TEXT DEFAULT NULL,
  p_summary TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_email TEXT;
  v_actor_role TEXT;
  v_log_id UUID;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Unauthorized: admin privileges required.';
  END IF;

  SELECT p.email INTO v_actor_email FROM public.profiles p WHERE p.id = auth.uid();

  SELECT r.slug INTO v_actor_role
  FROM public.user_roles ur
  JOIN public.roles r ON r.id = ur.role_id
  WHERE ur.user_id = auth.uid() AND ur.is_active = TRUE AND r.is_active = TRUE
  ORDER BY CASE WHEN r.slug = 'super_admin' THEN 0 ELSE 1 END
  LIMIT 1;

  INSERT INTO public.admin_activity_logs (
    actor_id, actor_email, actor_role, action_type, entity_type, entity_id, summary, metadata
  ) VALUES (
    auth.uid(), v_actor_email, v_actor_role, p_action_type, p_entity_type, p_entity_id, p_summary, COALESCE(p_metadata, '{}'::JSONB)
  )
  RETURNING id INTO v_log_id;

  RETURN v_log_id;
END;
$$;

-- 20.4 Transactional Inventory Adjustment (prevents negative stock & preserves history)
CREATE OR REPLACE FUNCTION public.adjust_inventory(
  p_product_id UUID,
  p_variant_id UUID DEFAULT NULL,
  p_change_amount INT DEFAULT 0,
  p_reason public.stock_movement_reason_enum DEFAULT 'manual_adjustment',
  p_notes TEXT DEFAULT NULL,
  p_low_stock_threshold INT DEFAULT NULL,
  p_reference_type TEXT DEFAULT NULL,
  p_reference_id UUID DEFAULT NULL
)
RETURNS public.inventory
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_inv public.inventory;
  v_prev_qty INT;
  v_new_qty INT;
  v_product_name TEXT;
BEGIN
  IF NOT public.has_permission('inventory', 'update') THEN
    RAISE EXCEPTION 'Unauthorized: inventory update permission required.';
  END IF;

  IF p_change_amount = 0 AND p_low_stock_threshold IS NULL THEN
    RAISE EXCEPTION 'Change amount cannot be zero unless updating low-stock threshold.';
  END IF;

  SELECT name INTO v_product_name FROM public.products WHERE id = p_product_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found.';
  END IF;

  IF p_variant_id IS NOT NULL THEN
    IF NOT EXISTS (SELECT 1 FROM public.product_variants WHERE id = p_variant_id AND product_id = p_product_id) THEN
      RAISE EXCEPTION 'Variant does not belong to the specified product.';
    END IF;
    SELECT * INTO v_inv FROM public.inventory WHERE variant_id = p_variant_id FOR UPDATE;
  ELSE
    SELECT * INTO v_inv FROM public.inventory WHERE product_id = p_product_id AND variant_id IS NULL FOR UPDATE;
  END IF;

  IF NOT FOUND THEN
    IF p_change_amount < 0 THEN
      RAISE EXCEPTION 'Insufficient stock: cannot reduce stock below 0.';
    END IF;
    INSERT INTO public.inventory (product_id, variant_id, stock_quantity, reserved_quantity, low_stock_threshold)
    VALUES (p_product_id, p_variant_id, p_change_amount, 0, COALESCE(p_low_stock_threshold, 5))
    RETURNING * INTO v_inv;
    v_prev_qty := 0;
    v_new_qty := p_change_amount;
  ELSE
    v_prev_qty := v_inv.stock_quantity;
    v_new_qty := v_prev_qty + p_change_amount;
    IF v_new_qty < 0 THEN
      RAISE EXCEPTION 'Negative stock is not allowed (current: %, change: %).', v_prev_qty, p_change_amount;
    END IF;
    IF v_new_qty < v_inv.reserved_quantity THEN
      RAISE EXCEPTION 'Available stock (%) cannot fall below reserved quantity (%).', v_new_qty, v_inv.reserved_quantity;
    END IF;

    UPDATE public.inventory
    SET stock_quantity = v_new_qty,
        low_stock_threshold = COALESCE(p_low_stock_threshold, low_stock_threshold)
    WHERE id = v_inv.id
    RETURNING * INTO v_inv;
  END IF;

  IF p_change_amount <> 0 THEN
    INSERT INTO public.inventory_movements (
      inventory_id, product_id, variant_id, change_amount, previous_qty, new_qty,
      reason, notes, reference_type, reference_id, actor_id
    ) VALUES (
      v_inv.id, p_product_id, p_variant_id, p_change_amount, v_prev_qty, v_new_qty,
      p_reason, p_notes, p_reference_type, p_reference_id, auth.uid()
    );

    -- Create notification when stock reaches zero or drops to/below threshold
    IF v_new_qty = 0 THEN
      INSERT INTO public.admin_notifications (title, message, severity, entity_type, entity_id)
      VALUES ('Out of Stock Alert', format('%s is now out of stock (0 units).', v_product_name), 'error', 'product', p_product_id::TEXT);
    ELSIF v_new_qty <= v_inv.low_stock_threshold THEN
      INSERT INTO public.admin_notifications (title, message, severity, entity_type, entity_id)
      VALUES ('Low Stock Alert', format('%s has low stock (%s units remaining).', v_product_name, v_new_qty), 'warning', 'product', p_product_id::TEXT);
    END IF;
  END IF;

  PERFORM public.log_admin_activity(
    'inventory_adjusted',
    'inventory',
    v_inv.id::TEXT,
    format('Stock adjusted for %s (%s -> %s)', v_product_name, v_prev_qty, v_new_qty),
    jsonb_build_object('product_id', p_product_id, 'variant_id', p_variant_id, 'change', p_change_amount, 'reason', p_reason)
  );

  RETURN v_inv;
END;
$$;

-- 20.5 Transactional Purchase Order Stock Receiving
CREATE OR REPLACE FUNCTION public.receive_purchase_order(
  p_po_id UUID,
  p_items JSONB -- Array of { "po_item_id": uuid, "receive_qty": int }
)
RETURNS public.purchase_orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_po public.purchase_orders;
  v_entry JSONB;
  v_po_item public.purchase_order_items;
  v_receive_qty INT;
  v_all_received BOOLEAN;
  v_any_received BOOLEAN;
BEGIN
  IF NOT (public.has_permission('suppliers', 'approve') OR public.has_permission('inventory', 'update')) THEN
    RAISE EXCEPTION 'Unauthorized: permission to receive purchase orders required.';
  END IF;

  SELECT * INTO v_po FROM public.purchase_orders WHERE id = p_po_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Purchase order not found.';
  END IF;

  IF v_po.status IN ('cancelled', 'received') THEN
    RAISE EXCEPTION 'Purchase order in status % cannot receive stock.', v_po.status;
  END IF;

  FOR v_entry IN SELECT * FROM jsonb_array_elements(COALESCE(p_items, '[]'::JSONB)) LOOP
    v_receive_qty := COALESCE((v_entry ->> 'receive_qty')::INT, 0);
    IF v_receive_qty <= 0 THEN
      CONTINUE;
    END IF;

    SELECT * INTO v_po_item
    FROM public.purchase_order_items
    WHERE id = (v_entry ->> 'po_item_id')::UUID
      AND purchase_order_id = p_po_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Purchase order item % not found on PO.', v_entry ->> 'po_item_id';
    END IF;

    IF v_po_item.received_qty + v_receive_qty > v_po_item.ordered_qty THEN
      RAISE EXCEPTION 'Cannot receive more than ordered quantity for item %.', v_po_item.id;
    END IF;

    UPDATE public.purchase_order_items
    SET received_qty = received_qty + v_receive_qty
    WHERE id = v_po_item.id;

    PERFORM public.adjust_inventory(
      v_po_item.product_id,
      v_po_item.variant_id,
      v_receive_qty,
      'purchase_received',
      format('Received via PO %s', v_po.po_number),
      NULL,
      'purchase_order',
      v_po.id
    );
  END LOOP;

  SELECT
    BOOL_AND(received_qty = ordered_qty),
    BOOL_OR(received_qty > 0)
  INTO v_all_received, v_any_received
  FROM public.purchase_order_items
  WHERE purchase_order_id = p_po_id;

  UPDATE public.purchase_orders
  SET status = CASE
      WHEN COALESCE(v_all_received, FALSE) THEN 'received'::public.purchase_order_status_enum
      WHEN COALESCE(v_any_received, FALSE) THEN 'partially_received'::public.purchase_order_status_enum
      ELSE status
    END,
    received_at = CASE WHEN COALESCE(v_all_received, FALSE) THEN NOW() ELSE received_at END
  WHERE id = p_po_id
  RETURNING * INTO v_po;

  PERFORM public.log_admin_activity('purchase_order_received', 'purchase_order', v_po.id::TEXT, format('Processed stock receipt for PO %s', v_po.po_number));
  RETURN v_po;
END;
$$;

-- 20.6 Coupon Rule Validation Function
CREATE OR REPLACE FUNCTION public.validate_coupon_code(
  p_code TEXT,
  p_order_subtotal NUMERIC,
  p_customer_id UUID DEFAULT NULL,
  p_product_ids UUID[] DEFAULT '{}',
  p_category_ids UUID[] DEFAULT '{}'
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_coupon public.coupons;
  v_customer_uses INT := 0;
  v_eligible BOOLEAN := TRUE;
  v_discount NUMERIC(12,2) := 0;
BEGIN
  IF NOT public.has_permission('coupons', 'read') THEN
    RAISE EXCEPTION 'Unauthorized: coupon access denied.';
  END IF;

  SELECT * INTO v_coupon
  FROM public.coupons
  WHERE UPPER(code) = UPPER(TRIM(COALESCE(p_code, '')));

  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', FALSE, 'reason', 'Coupon code does not exist.');
  END IF;

  IF NOT v_coupon.is_active THEN
    RETURN jsonb_build_object('valid', FALSE, 'reason', 'Coupon is inactive.');
  END IF;

  IF NOW() < v_coupon.starts_at THEN
    RETURN jsonb_build_object('valid', FALSE, 'reason', 'Coupon is not active yet.');
  END IF;

  IF v_coupon.expires_at IS NOT NULL AND NOW() > v_coupon.expires_at THEN
    RETURN jsonb_build_object('valid', FALSE, 'reason', 'Coupon has expired.');
  END IF;

  IF p_order_subtotal < v_coupon.min_order_amount THEN
    RETURN jsonb_build_object('valid', FALSE, 'reason', format('Minimum order value of INR %s required.', v_coupon.min_order_amount));
  END IF;

  IF v_coupon.usage_limit IS NOT NULL AND v_coupon.used_count >= v_coupon.usage_limit THEN
    RETURN jsonb_build_object('valid', FALSE, 'reason', 'Coupon global usage limit has been reached.');
  END IF;

  IF p_customer_id IS NOT NULL THEN
    SELECT COUNT(*) INTO v_customer_uses
    FROM public.coupon_redemptions
    WHERE coupon_id = v_coupon.id AND customer_id = p_customer_id;

    IF v_customer_uses >= v_coupon.per_customer_limit THEN
      RETURN jsonb_build_object('valid', FALSE, 'reason', 'Per-customer usage limit reached.');
    END IF;
  END IF;

  IF NOT v_coupon.applies_to_all_products THEN
    SELECT EXISTS (
      SELECT 1 FROM public.coupon_products cp WHERE cp.coupon_id = v_coupon.id AND cp.product_id = ANY(p_product_ids)
      UNION ALL
      SELECT 1 FROM public.coupon_categories cc WHERE cc.coupon_id = v_coupon.id AND cc.category_id = ANY(p_category_ids)
    ) INTO v_eligible;

    IF NOT v_eligible THEN
      RETURN jsonb_build_object('valid', FALSE, 'reason', 'Coupon is not eligible for the selected products or categories.');
    END IF;
  END IF;

  IF v_coupon.discount_type = 'percentage' THEN
    v_discount := ROUND((p_order_subtotal * v_coupon.discount_value) / 100.0, 2);
    IF v_coupon.max_discount_amount IS NOT NULL AND v_discount > v_coupon.max_discount_amount THEN
      v_discount := v_coupon.max_discount_amount;
    END IF;
  ELSE
    v_discount := LEAST(v_coupon.discount_value, p_order_subtotal);
  END IF;

  RETURN jsonb_build_object(
    'valid', TRUE,
    'coupon_id', v_coupon.id,
    'code', v_coupon.code,
    'discount_amount', v_discount
  );
END;
$$;

-- 20.7 Secure Order Status Transition
CREATE OR REPLACE FUNCTION public.update_order_status(
  p_order_id UUID,
  p_new_status public.order_status_enum,
  p_comment TEXT DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.orders;
  v_prev_status public.order_status_enum;
BEGIN
  IF NOT public.has_permission('orders', 'update') THEN
    RAISE EXCEPTION 'Unauthorized: order update permission required.';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  v_prev_status := v_order.order_status;

  UPDATE public.orders
  SET order_status = p_new_status
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  INSERT INTO public.order_status_history (order_id, previous_status, new_status, comment, changed_by)
  VALUES (p_order_id, v_prev_status, p_new_status, p_comment, auth.uid());

  PERFORM public.log_admin_activity(
    'order_status_updated',
    'order',
    p_order_id::TEXT,
    format('Order %s status changed from %s to %s', v_order.order_number, v_prev_status, p_new_status),
    jsonb_build_object('previous_status', v_prev_status, 'new_status', p_new_status, 'comment', p_comment)
  );

  RETURN v_order;
END;
$$;

-- 20.8 Real Database-Backed Dashboard Summary (zeros when empty, never fabricated)
CREATE OR REPLACE FUNCTION public.get_dashboard_summary()
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_result JSONB;
BEGIN
  IF NOT public.has_permission('dashboard', 'read') THEN
    RAISE EXCEPTION 'Unauthorized: dashboard access denied.';
  END IF;

  SELECT jsonb_build_object(
    'total_products', (SELECT COUNT(*) FROM public.products WHERE is_archived = FALSE),
    'active_products', (SELECT COUNT(*) FROM public.products WHERE is_active = TRUE AND is_archived = FALSE),
    'inactive_products', (SELECT COUNT(*) FROM public.products WHERE is_active = FALSE AND is_archived = FALSE),
    'total_brands', (SELECT COUNT(*) FROM public.brands WHERE is_archived = FALSE),
    'total_categories', (SELECT COUNT(*) FROM public.categories),
    'total_customers', (SELECT COUNT(*) FROM public.customer_profiles),
    'total_orders', (SELECT COUNT(*) FROM public.orders),
    'pending_orders', (SELECT COUNT(*) FROM public.orders WHERE order_status IN ('placed', 'confirmed', 'packed', 'shipped', 'out_for_delivery')),
    'completed_orders', (SELECT COUNT(*) FROM public.orders WHERE order_status = 'delivered'),
    'cancelled_orders', (SELECT COUNT(*) FROM public.orders WHERE order_status = 'cancelled'),
    'total_inventory_quantity', (SELECT COALESCE(SUM(stock_quantity), 0) FROM public.inventory),
    'low_stock_count', (SELECT COUNT(*) FROM public.inventory WHERE stock_quantity > 0 AND stock_quantity <= low_stock_threshold),
    'out_of_stock_count', (SELECT COUNT(*) FROM public.inventory WHERE stock_quantity = 0),
    'total_sales', (SELECT COALESCE(SUM(final_amount), 0) FROM public.orders WHERE order_status <> 'cancelled' AND payment_status = 'paid'),
    'unread_notifications', (SELECT COUNT(*) FROM public.admin_notifications WHERE is_read = FALSE)
  ) INTO v_result;

  RETURN v_result;
END;
$$;

-- 20.9 Safe Role Permission & User Role Assignment (Super Admin only)
CREATE OR REPLACE FUNCTION public.assign_user_role(
  p_target_user_id UUID,
  p_role_slug TEXT,
  p_account_type public.account_type_enum DEFAULT 'admin'
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_role_id UUID;
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Unauthorized: only Super Admin can assign privileged roles.';
  END IF;

  SELECT id INTO v_role_id FROM public.roles WHERE slug = p_role_slug AND is_active = TRUE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Role % not found or inactive.', p_role_slug;
  END IF;

  UPDATE public.profiles
  SET account_type = p_account_type
  WHERE id = p_target_user_id;

  INSERT INTO public.user_roles (user_id, role_id, assigned_by, is_active)
  VALUES (p_target_user_id, v_role_id, auth.uid(), TRUE)
  ON CONFLICT (user_id, role_id) DO UPDATE
    SET is_active = TRUE, assigned_by = auth.uid(), assigned_at = NOW();

  PERFORM public.log_admin_activity('role_assigned', 'user_role', p_target_user_id::TEXT, format('Assigned role %s', p_role_slug));
END;
$$;

-- 20.10 Dedicated Pricing Update RPC (validates MRP vs Selling Price & logs change)
CREATE OR REPLACE FUNCTION public.update_product_pricing(
  p_product_id UUID,
  p_variant_id UUID DEFAULT NULL,
  p_mrp NUMERIC DEFAULT NULL,
  p_selling_price NUMERIC DEFAULT NULL,
  p_is_active BOOLEAN DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_prod public.products;
  v_var public.product_variants;
BEGIN
  IF NOT (public.has_permission('pricing', 'update') OR public.has_permission('products', 'update')) THEN
    RAISE EXCEPTION 'Unauthorized: pricing update permission required.';
  END IF;

  IF p_variant_id IS NULL THEN
    SELECT * INTO v_prod FROM public.products WHERE id = p_product_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product not found.';
    END IF;

    IF COALESCE(p_mrp, v_prod.mrp) < 0 OR COALESCE(p_selling_price, v_prod.selling_price) < 0 THEN
      RAISE EXCEPTION 'Prices cannot be negative.';
    END IF;
    IF COALESCE(p_selling_price, v_prod.selling_price) > COALESCE(p_mrp, v_prod.mrp) THEN
      RAISE EXCEPTION 'Selling price cannot exceed MRP.';
    END IF;

    UPDATE public.products
    SET mrp = COALESCE(p_mrp, mrp),
        selling_price = COALESCE(p_selling_price, selling_price),
        is_active = COALESCE(p_is_active, is_active)
    WHERE id = p_product_id
    RETURNING * INTO v_prod;

    PERFORM public.log_admin_activity(
      'pricing_updated',
      'product',
      p_product_id::TEXT,
      format('Updated pricing for %s (MRP: %s, Selling: %s)', v_prod.name, v_prod.mrp, v_prod.selling_price)
    );

    RETURN jsonb_build_object('type', 'product', 'id', v_prod.id, 'mrp', v_prod.mrp, 'selling_price', v_prod.selling_price);
  ELSE
    SELECT * INTO v_var FROM public.product_variants WHERE id = p_variant_id AND product_id = p_product_id FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product variant not found.';
    END IF;

    IF p_mrp IS NOT NULL AND p_mrp < 0 THEN
      RAISE EXCEPTION 'MRP cannot be negative.';
    END IF;
    IF p_selling_price IS NOT NULL AND p_selling_price < 0 THEN
      RAISE EXCEPTION 'Selling price cannot be negative.';
    END IF;
    IF COALESCE(p_selling_price, v_var.selling_price) IS NOT NULL
       AND COALESCE(p_mrp, v_var.mrp) IS NOT NULL
       AND COALESCE(p_selling_price, v_var.selling_price) > COALESCE(p_mrp, v_var.mrp) THEN
      RAISE EXCEPTION 'Variant selling price cannot exceed variant MRP.';
    END IF;

    UPDATE public.product_variants
    SET mrp = COALESCE(p_mrp, mrp),
        selling_price = COALESCE(p_selling_price, selling_price),
        is_active = COALESCE(p_is_active, is_active)
    WHERE id = p_variant_id
    RETURNING * INTO v_var;

    PERFORM public.log_admin_activity(
      'pricing_updated',
      'product_variant',
      p_variant_id::TEXT,
      format('Updated variant pricing for %s', v_var.variant_label)
    );

    RETURN jsonb_build_object('type', 'variant', 'id', v_var.id, 'mrp', v_var.mrp, 'selling_price', v_var.selling_price);
  END IF;
END;
$$;


-- ============================================================================
-- SECTION 21: RLS ENABLEMENT
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.supplier_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tax_classes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tax_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_tax_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coupon_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoice_tax_breakdowns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.content_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.shipping_zones ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_activity_logs ENABLE ROW LEVEL SECURITY;


-- ============================================================================
-- SECTION 22: RLS POLICIES (LEAST-PRIVILEGE ADMIN RBAC)
-- ============================================================================
-- Profiles & RBAC
DROP POLICY IF EXISTS "Profiles read own or admin" ON public.profiles;
CREATE POLICY "Profiles read own or admin" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.has_permission('admins', 'read') OR public.is_admin());

DROP POLICY IF EXISTS "Profiles update own non-privileged or super admin" ON public.profiles;
CREATE POLICY "Profiles update own non-privileged or super admin" ON public.profiles
  FOR UPDATE USING (id = auth.uid() OR public.is_super_admin())
  WITH CHECK (id = auth.uid() OR public.is_super_admin());

DROP POLICY IF EXISTS "Roles read by authorized" ON public.roles;
CREATE POLICY "Roles read by authorized" ON public.roles
  FOR SELECT USING (public.has_permission('admins', 'read') OR public.is_admin());

DROP POLICY IF EXISTS "Roles managed by super admin" ON public.roles;
CREATE POLICY "Roles managed by super admin" ON public.roles
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "Permissions read by admin" ON public.permissions;
CREATE POLICY "Permissions read by admin" ON public.permissions
  FOR SELECT USING (public.is_admin());

DROP POLICY IF EXISTS "Role permissions read by admin" ON public.role_permissions;
CREATE POLICY "Role permissions read by admin" ON public.role_permissions
  FOR SELECT USING (public.is_admin());

DROP POLICY IF EXISTS "Role permissions managed by super admin" ON public.role_permissions;
CREATE POLICY "Role permissions managed by super admin" ON public.role_permissions
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "User roles read own or super admin" ON public.user_roles;
CREATE POLICY "User roles read own or super admin" ON public.user_roles
  FOR SELECT USING (user_id = auth.uid() OR public.has_permission('admins', 'read') OR public.is_super_admin());

DROP POLICY IF EXISTS "User roles managed by super admin" ON public.user_roles;
CREATE POLICY "User roles managed by super admin" ON public.user_roles
  FOR ALL USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "Staff profiles managed by super admin" ON public.staff_profiles;
CREATE POLICY "Staff profiles managed by super admin" ON public.staff_profiles
  FOR ALL USING (public.is_super_admin() OR user_id = auth.uid()) WITH CHECK (public.is_super_admin());

-- Brands & Categories
DROP POLICY IF EXISTS "Brands read" ON public.brands;
CREATE POLICY "Brands read" ON public.brands FOR SELECT USING (public.has_permission('brands', 'read'));
DROP POLICY IF EXISTS "Brands insert" ON public.brands;
CREATE POLICY "Brands insert" ON public.brands FOR INSERT WITH CHECK (public.has_permission('brands', 'create'));
DROP POLICY IF EXISTS "Brands update" ON public.brands;
CREATE POLICY "Brands update" ON public.brands FOR UPDATE USING (public.has_permission('brands', 'update')) WITH CHECK (public.has_permission('brands', 'update'));
DROP POLICY IF EXISTS "Brands delete" ON public.brands;
CREATE POLICY "Brands delete" ON public.brands FOR DELETE USING (public.has_permission('brands', 'delete'));

DROP POLICY IF EXISTS "Categories read" ON public.categories;
CREATE POLICY "Categories read" ON public.categories FOR SELECT USING (public.has_permission('categories', 'read'));
DROP POLICY IF EXISTS "Categories insert" ON public.categories;
CREATE POLICY "Categories insert" ON public.categories FOR INSERT WITH CHECK (public.has_permission('categories', 'create'));
DROP POLICY IF EXISTS "Categories update" ON public.categories;
CREATE POLICY "Categories update" ON public.categories FOR UPDATE USING (public.has_permission('categories', 'update')) WITH CHECK (public.has_permission('categories', 'update'));
DROP POLICY IF EXISTS "Categories delete" ON public.categories;
CREATE POLICY "Categories delete" ON public.categories FOR DELETE USING (public.has_permission('categories', 'delete'));

-- Products, Variants, Images
DROP POLICY IF EXISTS "Products read" ON public.products;
CREATE POLICY "Products read" ON public.products FOR SELECT USING (public.has_permission('products', 'read'));
DROP POLICY IF EXISTS "Products insert" ON public.products;
CREATE POLICY "Products insert" ON public.products FOR INSERT WITH CHECK (public.has_permission('products', 'create'));
DROP POLICY IF EXISTS "Products update" ON public.products;
CREATE POLICY "Products update" ON public.products FOR UPDATE USING (public.has_permission('products', 'update')) WITH CHECK (public.has_permission('products', 'update'));
DROP POLICY IF EXISTS "Products delete" ON public.products;
CREATE POLICY "Products delete" ON public.products FOR DELETE USING (public.has_permission('products', 'delete'));

DROP POLICY IF EXISTS "Variants read" ON public.product_variants;
CREATE POLICY "Variants read" ON public.product_variants FOR SELECT USING (public.has_permission('products', 'read'));
DROP POLICY IF EXISTS "Variants insert" ON public.product_variants;
CREATE POLICY "Variants insert" ON public.product_variants FOR INSERT WITH CHECK (public.has_permission('products', 'create') OR public.has_permission('products', 'update'));
DROP POLICY IF EXISTS "Variants update" ON public.product_variants;
CREATE POLICY "Variants update" ON public.product_variants FOR UPDATE USING (public.has_permission('products', 'update')) WITH CHECK (public.has_permission('products', 'update'));
DROP POLICY IF EXISTS "Variants delete" ON public.product_variants;
CREATE POLICY "Variants delete" ON public.product_variants FOR DELETE USING (public.has_permission('products', 'delete') OR public.has_permission('products', 'update'));

DROP POLICY IF EXISTS "Images read" ON public.product_images;
CREATE POLICY "Images read" ON public.product_images FOR SELECT USING (public.has_permission('products', 'read'));
DROP POLICY IF EXISTS "Images manage" ON public.product_images;
CREATE POLICY "Images manage" ON public.product_images FOR ALL
  USING (public.has_permission('products', 'update') OR public.has_permission('products', 'create'))
  WITH CHECK (public.has_permission('products', 'update') OR public.has_permission('products', 'create'));

-- Suppliers & Purchase Orders
DROP POLICY IF EXISTS "Suppliers read" ON public.suppliers;
CREATE POLICY "Suppliers read" ON public.suppliers FOR SELECT USING (public.has_permission('suppliers', 'read'));
DROP POLICY IF EXISTS "Suppliers insert" ON public.suppliers;
CREATE POLICY "Suppliers insert" ON public.suppliers FOR INSERT WITH CHECK (public.has_permission('suppliers', 'create'));
DROP POLICY IF EXISTS "Suppliers update" ON public.suppliers;
CREATE POLICY "Suppliers update" ON public.suppliers FOR UPDATE USING (public.has_permission('suppliers', 'update')) WITH CHECK (public.has_permission('suppliers', 'update'));
DROP POLICY IF EXISTS "Suppliers delete" ON public.suppliers;
CREATE POLICY "Suppliers delete" ON public.suppliers FOR DELETE USING (public.has_permission('suppliers', 'delete'));

DROP POLICY IF EXISTS "Supplier products read" ON public.supplier_products;
CREATE POLICY "Supplier products read" ON public.supplier_products FOR SELECT USING (public.has_permission('suppliers', 'read'));
DROP POLICY IF EXISTS "Supplier products manage" ON public.supplier_products;
CREATE POLICY "Supplier products manage" ON public.supplier_products FOR ALL
  USING (public.has_permission('suppliers', 'update')) WITH CHECK (public.has_permission('suppliers', 'update'));

DROP POLICY IF EXISTS "PO read" ON public.purchase_orders;
CREATE POLICY "PO read" ON public.purchase_orders FOR SELECT USING (public.has_permission('suppliers', 'read'));
DROP POLICY IF EXISTS "PO manage" ON public.purchase_orders;
CREATE POLICY "PO manage" ON public.purchase_orders FOR ALL
  USING (public.has_permission('suppliers', 'update') OR public.has_permission('suppliers', 'create'))
  WITH CHECK (public.has_permission('suppliers', 'update') OR public.has_permission('suppliers', 'create'));

DROP POLICY IF EXISTS "PO items read" ON public.purchase_order_items;
CREATE POLICY "PO items read" ON public.purchase_order_items FOR SELECT USING (public.has_permission('suppliers', 'read'));
DROP POLICY IF EXISTS "PO items manage" ON public.purchase_order_items;
CREATE POLICY "PO items manage" ON public.purchase_order_items FOR ALL
  USING (public.has_permission('suppliers', 'update') OR public.has_permission('suppliers', 'create'))
  WITH CHECK (public.has_permission('suppliers', 'update') OR public.has_permission('suppliers', 'create'));

-- Inventory (Direct writes restricted; stock changes go through adjust_inventory RPC)
DROP POLICY IF EXISTS "Inventory read" ON public.inventory;
CREATE POLICY "Inventory read" ON public.inventory FOR SELECT USING (public.has_permission('inventory', 'read'));
DROP POLICY IF EXISTS "Inventory threshold update" ON public.inventory;
CREATE POLICY "Inventory threshold update" ON public.inventory FOR UPDATE
  USING (public.has_permission('inventory', 'update')) WITH CHECK (public.has_permission('inventory', 'update'));
DROP POLICY IF EXISTS "Inventory movements read" ON public.inventory_movements;
CREATE POLICY "Inventory movements read" ON public.inventory_movements FOR SELECT USING (public.has_permission('inventory', 'read'));

-- Tax Configuration
DROP POLICY IF EXISTS "Tax classes read" ON public.tax_classes;
CREATE POLICY "Tax classes read" ON public.tax_classes FOR SELECT USING (public.has_permission('taxes', 'read') OR public.has_permission('products', 'read'));
DROP POLICY IF EXISTS "Tax classes manage" ON public.tax_classes;
CREATE POLICY "Tax classes manage" ON public.tax_classes FOR ALL
  USING (public.has_permission('taxes', 'update')) WITH CHECK (public.has_permission('taxes', 'update'));

DROP POLICY IF EXISTS "Tax rates read" ON public.tax_rates;
CREATE POLICY "Tax rates read" ON public.tax_rates FOR SELECT USING (public.has_permission('taxes', 'read') OR public.has_permission('products', 'read'));
DROP POLICY IF EXISTS "Tax rates manage" ON public.tax_rates;
CREATE POLICY "Tax rates manage" ON public.tax_rates FOR ALL
  USING (public.has_permission('taxes', 'update')) WITH CHECK (public.has_permission('taxes', 'update'));

DROP POLICY IF EXISTS "Business tax settings read" ON public.business_tax_settings;
CREATE POLICY "Business tax settings read" ON public.business_tax_settings FOR SELECT USING (public.has_permission('taxes', 'read'));
DROP POLICY IF EXISTS "Business tax settings update" ON public.business_tax_settings;
CREATE POLICY "Business tax settings update" ON public.business_tax_settings FOR UPDATE
  USING (public.has_permission('taxes', 'update')) WITH CHECK (public.has_permission('taxes', 'update'));

-- Coupons
DROP POLICY IF EXISTS "Coupons read" ON public.coupons;
CREATE POLICY "Coupons read" ON public.coupons FOR SELECT USING (public.has_permission('coupons', 'read'));
DROP POLICY IF EXISTS "Coupons insert" ON public.coupons;
CREATE POLICY "Coupons insert" ON public.coupons FOR INSERT WITH CHECK (public.has_permission('coupons', 'create'));
DROP POLICY IF EXISTS "Coupons update" ON public.coupons;
CREATE POLICY "Coupons update" ON public.coupons FOR UPDATE USING (public.has_permission('coupons', 'update')) WITH CHECK (public.has_permission('coupons', 'update'));
DROP POLICY IF EXISTS "Coupons delete" ON public.coupons;
CREATE POLICY "Coupons delete" ON public.coupons FOR DELETE USING (public.has_permission('coupons', 'delete'));

DROP POLICY IF EXISTS "Coupon products read" ON public.coupon_products;
CREATE POLICY "Coupon products read" ON public.coupon_products FOR SELECT USING (public.has_permission('coupons', 'read'));
DROP POLICY IF EXISTS "Coupon products manage" ON public.coupon_products;
CREATE POLICY "Coupon products manage" ON public.coupon_products FOR ALL
  USING (public.has_permission('coupons', 'update')) WITH CHECK (public.has_permission('coupons', 'update'));

DROP POLICY IF EXISTS "Coupon categories read" ON public.coupon_categories;
CREATE POLICY "Coupon categories read" ON public.coupon_categories FOR SELECT USING (public.has_permission('coupons', 'read'));
DROP POLICY IF EXISTS "Coupon categories manage" ON public.coupon_categories;
CREATE POLICY "Coupon categories manage" ON public.coupon_categories FOR ALL
  USING (public.has_permission('coupons', 'update')) WITH CHECK (public.has_permission('coupons', 'update'));

-- Customers (PII protected)
DROP POLICY IF EXISTS "Customers read" ON public.customer_profiles;
CREATE POLICY "Customers read" ON public.customer_profiles FOR SELECT USING (public.has_permission('customers', 'read'));
DROP POLICY IF EXISTS "Customers insert" ON public.customer_profiles;
CREATE POLICY "Customers insert" ON public.customer_profiles FOR INSERT WITH CHECK (public.has_permission('customers', 'update'));
DROP POLICY IF EXISTS "Customers update" ON public.customer_profiles;
CREATE POLICY "Customers update" ON public.customer_profiles FOR UPDATE USING (public.has_permission('customers', 'update')) WITH CHECK (public.has_permission('customers', 'update'));

DROP POLICY IF EXISTS "Customer addresses read" ON public.customer_addresses;
CREATE POLICY "Customer addresses read" ON public.customer_addresses FOR SELECT USING (public.has_permission('customers', 'read'));
DROP POLICY IF EXISTS "Customer addresses manage" ON public.customer_addresses;
CREATE POLICY "Customer addresses manage" ON public.customer_addresses FOR ALL
  USING (public.has_permission('customers', 'update')) WITH CHECK (public.has_permission('customers', 'update'));

-- Orders & Invoices (Historical records protected against tampering/deletion)
DROP POLICY IF EXISTS "Orders read" ON public.orders;
CREATE POLICY "Orders read" ON public.orders FOR SELECT USING (public.has_permission('orders', 'read'));
DROP POLICY IF EXISTS "Orders update status" ON public.orders;
CREATE POLICY "Orders update status" ON public.orders FOR UPDATE
  USING (public.has_permission('orders', 'update')) WITH CHECK (public.has_permission('orders', 'update'));

DROP POLICY IF EXISTS "Order items read" ON public.order_items;
CREATE POLICY "Order items read" ON public.order_items FOR SELECT USING (public.has_permission('orders', 'read'));

DROP POLICY IF EXISTS "Order status history read" ON public.order_status_history;
CREATE POLICY "Order status history read" ON public.order_status_history FOR SELECT USING (public.has_permission('orders', 'read'));

DROP POLICY IF EXISTS "Coupon redemptions read" ON public.coupon_redemptions;
CREATE POLICY "Coupon redemptions read" ON public.coupon_redemptions FOR SELECT USING (public.has_permission('coupons', 'read') OR public.has_permission('orders', 'read'));

DROP POLICY IF EXISTS "Invoices read" ON public.invoices;
CREATE POLICY "Invoices read" ON public.invoices FOR SELECT USING (public.has_permission('orders', 'read'));
DROP POLICY IF EXISTS "Invoice items read" ON public.invoice_items;
CREATE POLICY "Invoice items read" ON public.invoice_items FOR SELECT USING (public.has_permission('orders', 'read'));
DROP POLICY IF EXISTS "Invoice tax breakdowns read" ON public.invoice_tax_breakdowns;
CREATE POLICY "Invoice tax breakdowns read" ON public.invoice_tax_breakdowns FOR SELECT USING (public.has_permission('orders', 'read'));

-- Banners & Content
DROP POLICY IF EXISTS "Banners read" ON public.banners;
CREATE POLICY "Banners read" ON public.banners FOR SELECT USING (public.has_permission('banners', 'read'));
DROP POLICY IF EXISTS "Banners manage" ON public.banners;
DROP POLICY IF EXISTS "Banners insert" ON public.banners;
CREATE POLICY "Banners insert" ON public.banners FOR INSERT WITH CHECK (public.has_permission('banners', 'create'));
DROP POLICY IF EXISTS "Banners update" ON public.banners;
CREATE POLICY "Banners update" ON public.banners FOR UPDATE USING (public.has_permission('banners', 'update')) WITH CHECK (public.has_permission('banners', 'update'));
DROP POLICY IF EXISTS "Banners delete" ON public.banners;
CREATE POLICY "Banners delete" ON public.banners FOR DELETE USING (public.has_permission('banners', 'delete'));

DROP POLICY IF EXISTS "Content pages read" ON public.content_pages;
CREATE POLICY "Content pages read" ON public.content_pages FOR SELECT USING (public.has_permission('settings', 'read') OR public.has_permission('banners', 'read'));
DROP POLICY IF EXISTS "Content pages manage" ON public.content_pages;
CREATE POLICY "Content pages manage" ON public.content_pages FOR ALL
  USING (public.has_permission('settings', 'update')) WITH CHECK (public.has_permission('settings', 'update'));

-- Business & Shipping Settings
DROP POLICY IF EXISTS "Business settings read" ON public.business_settings;
CREATE POLICY "Business settings read" ON public.business_settings FOR SELECT USING (public.has_permission('settings', 'read'));
DROP POLICY IF EXISTS "Business settings update" ON public.business_settings;
CREATE POLICY "Business settings update" ON public.business_settings FOR UPDATE
  USING (public.has_permission('settings', 'update')) WITH CHECK (public.has_permission('settings', 'update'));

DROP POLICY IF EXISTS "Shipping settings read" ON public.shipping_settings;
CREATE POLICY "Shipping settings read" ON public.shipping_settings FOR SELECT USING (public.has_permission('settings', 'read'));
DROP POLICY IF EXISTS "Shipping settings update" ON public.shipping_settings;
CREATE POLICY "Shipping settings update" ON public.shipping_settings FOR UPDATE
  USING (public.has_permission('settings', 'update')) WITH CHECK (public.has_permission('settings', 'update'));

DROP POLICY IF EXISTS "Shipping zones read" ON public.shipping_zones;
CREATE POLICY "Shipping zones read" ON public.shipping_zones FOR SELECT USING (public.has_permission('settings', 'read'));
DROP POLICY IF EXISTS "Shipping zones manage" ON public.shipping_zones;
CREATE POLICY "Shipping zones manage" ON public.shipping_zones FOR ALL
  USING (public.has_permission('settings', 'update')) WITH CHECK (public.has_permission('settings', 'update'));

-- Notifications & Activity Logs
DROP POLICY IF EXISTS "Notifications read" ON public.admin_notifications;
CREATE POLICY "Notifications read" ON public.admin_notifications FOR SELECT
  USING (public.has_permission('notifications', 'read') AND (recipient_user_id IS NULL OR recipient_user_id = auth.uid()));
DROP POLICY IF EXISTS "Notifications insert" ON public.admin_notifications;
CREATE POLICY "Notifications insert" ON public.admin_notifications FOR INSERT
  WITH CHECK (public.is_admin() OR public.has_permission('notifications', 'create') OR public.has_permission('notifications', 'update'));
DROP POLICY IF EXISTS "Notifications update read state" ON public.admin_notifications;
CREATE POLICY "Notifications update read state" ON public.admin_notifications FOR UPDATE
  USING (public.has_permission('notifications', 'update') AND (recipient_user_id IS NULL OR recipient_user_id = auth.uid()))
  WITH CHECK (public.has_permission('notifications', 'update') AND (recipient_user_id IS NULL OR recipient_user_id = auth.uid()));

DROP POLICY IF EXISTS "Activity logs read" ON public.admin_activity_logs;
CREATE POLICY "Activity logs read" ON public.admin_activity_logs FOR SELECT USING (public.has_permission('activity_logs', 'read'));

-- Explicit PostgreSQL privileges for PostgREST (`authenticated` role; RLS still enforces row access)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT USAGE ON SCHEMA storage TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_permission(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_admin_context() TO authenticated;
GRANT EXECUTE ON FUNCTION public.log_admin_activity(TEXT, TEXT, TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.adjust_inventory(UUID, UUID, INT, public.stock_movement_reason_enum, TEXT, INT, TEXT, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.receive_purchase_order(UUID, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.validate_coupon_code(TEXT, NUMERIC, UUID, UUID[], UUID[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_order_status(UUID, public.order_status_enum, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_dashboard_summary() TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_user_role(UUID, TEXT, public.account_type_enum) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_product_pricing(UUID, UUID, NUMERIC, NUMERIC, BOOLEAN) TO authenticated;


-- ============================================================================
-- SECTION 23: STORAGE BUCKETS
-- ============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('product-images', 'product-images', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('brand-assets', 'brand-assets', TRUE, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml']),
  ('category-images', 'category-images', TRUE, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('banner-images', 'banner-images', TRUE, 5242880, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
  ('store-assets', 'store-assets', TRUE, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'])
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;


-- ============================================================================
-- SECTION 24: STORAGE OBJECT POLICIES
-- ============================================================================
-- Public read for catalog/brand/banner media; writes strictly restricted to authorized admins.
DROP POLICY IF EXISTS "Public read VISTORA media buckets" ON storage.objects;
CREATE POLICY "Public read VISTORA media buckets" ON storage.objects
  FOR SELECT USING (
    bucket_id IN ('product-images', 'brand-assets', 'category-images', 'banner-images', 'store-assets')
  );

DROP POLICY IF EXISTS "Admin upload product images" ON storage.objects;
CREATE POLICY "Admin upload product images" ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'product-images'
    AND (public.has_permission('products', 'create') OR public.has_permission('products', 'update'))
  );

DROP POLICY IF EXISTS "Admin update/delete product images" ON storage.objects;
CREATE POLICY "Admin update/delete product images" ON storage.objects
  FOR UPDATE USING (bucket_id = 'product-images' AND public.has_permission('products', 'update'));
DROP POLICY IF EXISTS "Admin delete product images" ON storage.objects;
CREATE POLICY "Admin delete product images" ON storage.objects
  FOR DELETE USING (bucket_id = 'product-images' AND (public.has_permission('products', 'delete') OR public.has_permission('products', 'update')));

DROP POLICY IF EXISTS "Admin manage brand assets" ON storage.objects;
CREATE POLICY "Admin manage brand assets" ON storage.objects
  FOR ALL USING (bucket_id = 'brand-assets' AND public.has_permission('brands', 'update'))
  WITH CHECK (bucket_id = 'brand-assets' AND (public.has_permission('brands', 'create') OR public.has_permission('brands', 'update')));

DROP POLICY IF EXISTS "Admin manage category images" ON storage.objects;
CREATE POLICY "Admin manage category images" ON storage.objects
  FOR ALL USING (bucket_id = 'category-images' AND public.has_permission('categories', 'update'))
  WITH CHECK (bucket_id = 'category-images' AND (public.has_permission('categories', 'create') OR public.has_permission('categories', 'update')));

DROP POLICY IF EXISTS "Admin manage banner images" ON storage.objects;
CREATE POLICY "Admin manage banner images" ON storage.objects
  FOR ALL USING (bucket_id = 'banner-images' AND public.has_permission('banners', 'update'))
  WITH CHECK (bucket_id = 'banner-images' AND (public.has_permission('banners', 'create') OR public.has_permission('banners', 'update')));

DROP POLICY IF EXISTS "Admin manage store assets" ON storage.objects;
CREATE POLICY "Admin manage store assets" ON storage.objects
  FOR ALL USING (bucket_id = 'store-assets' AND public.has_permission('settings', 'update'))
  WITH CHECK (bucket_id = 'store-assets' AND public.has_permission('settings', 'update'));


-- ============================================================================
-- SECTION 25: ESSENTIAL SEED DATA & SUPER ADMIN BOOTSTRAP PROCEDURE
-- ============================================================================
-- 25.1 Confirmed Beauty Categories (6) & Proposed Subcategories (33)
INSERT INTO public.categories (name, slug, icon_name, display_order, is_active) VALUES
  ('Skincare', 'skincare', 'droplets', 1, TRUE),
  ('Makeup and Cosmetics', 'makeup-and-cosmetics', 'sparkles', 2, TRUE),
  ('Haircare', 'haircare', 'flower-2', 3, TRUE),
  ('Body Care', 'body-care', 'heart-handshake', 4, TRUE),
  ('Perfumes and Fragrances', 'perfumes-and-fragrances', 'spray-can', 5, TRUE),
  ('Beauty Accessories', 'beauty-accessories', 'brush', 6, TRUE)
ON CONFLICT (slug) DO NOTHING;

WITH parent_cats AS (
  SELECT id, slug FROM public.categories WHERE parent_id IS NULL
)
INSERT INTO public.categories (parent_id, name, slug, display_order, is_active)
SELECT p.id, sub.name, sub.slug, sub.ord, TRUE
FROM parent_cats p
JOIN (VALUES
  ('skincare', 'Face Wash', 'face-wash', 1),
  ('skincare', 'Cleansers', 'cleansers', 2),
  ('skincare', 'Moisturizers', 'moisturizers', 3),
  ('skincare', 'Face Serums', 'face-serums', 4),
  ('skincare', 'Sunscreens', 'sunscreens', 5),
  ('skincare', 'Toners', 'toners', 6),
  ('skincare', 'Face Masks', 'face-masks', 7),
  ('makeup-and-cosmetics', 'Lipsticks', 'lipsticks', 1),
  ('makeup-and-cosmetics', 'Lip Gloss', 'lip-gloss', 2),
  ('makeup-and-cosmetics', 'Foundation', 'foundation', 3),
  ('makeup-and-cosmetics', 'Concealer', 'concealer', 4),
  ('makeup-and-cosmetics', 'Compact Powder', 'compact-powder', 5),
  ('makeup-and-cosmetics', 'Blush', 'blush', 6),
  ('makeup-and-cosmetics', 'Eyeliner', 'eyeliner', 7),
  ('makeup-and-cosmetics', 'Mascara', 'mascara', 8),
  ('haircare', 'Shampoo', 'shampoo', 1),
  ('haircare', 'Conditioner', 'conditioner', 2),
  ('haircare', 'Hair Oil', 'hair-oil', 3),
  ('haircare', 'Hair Masks', 'hair-masks', 4),
  ('haircare', 'Hair Serums', 'hair-serums', 5),
  ('body-care', 'Body Lotion', 'body-lotion', 1),
  ('body-care', 'Body Wash', 'body-wash', 2),
  ('body-care', 'Body Scrubs', 'body-scrubs', 3),
  ('body-care', 'Hand Cream', 'hand-cream', 4),
  ('body-care', 'Body Butter', 'body-butter', 5),
  ('perfumes-and-fragrances', 'Women''s Fragrances', 'womens-fragrances', 1),
  ('perfumes-and-fragrances', 'Men''s Fragrances', 'mens-fragrances', 2),
  ('perfumes-and-fragrances', 'Unisex Fragrances', 'unisex-fragrances', 3),
  ('perfumes-and-fragrances', 'Body Mists', 'body-mists', 4),
  ('beauty-accessories', 'Makeup Brushes', 'makeup-brushes', 1),
  ('beauty-accessories', 'Beauty Sponges', 'beauty-sponges', 2),
  ('beauty-accessories', 'Makeup Bags', 'makeup-bags', 3),
  ('beauty-accessories', 'Skincare Tools', 'skincare-tools', 4)
) AS sub(parent_slug, name, slug, ord)
ON p.slug = sub.parent_slug
ON CONFLICT (slug) DO NOTHING;

-- 25.2 System Roles (Admin + Future Staff Roles Foundation)
INSERT INTO public.roles (slug, name, description, is_system) VALUES
  ('super_admin', 'Super Admin', 'Unrestricted administrative and RBAC control over VISTORA', TRUE),
  ('admin', 'Admin', 'Store operations administrator with configurable permissions', TRUE),
  ('order_manager', 'Order Manager', 'Future staff role: process orders, cancellations, and returns', TRUE),
  ('product_manager', 'Product Manager', 'Future staff role: manage products, brands, categories, and variants', TRUE),
  ('inventory_manager', 'Inventory Manager', 'Future staff role: manage stock levels and adjustments', TRUE),
  ('customer_support', 'Customer Support Staff', 'Future staff role: customer profiles and order lookups', TRUE),
  ('delivery_manager', 'Delivery Manager', 'Future staff role: dispatch and shipping coordination', TRUE),
  ('accountant_finance', 'Accountant / Finance Staff', 'Future staff role: GST configuration, invoices, and reports', TRUE),
  ('marketing_manager', 'Marketing Manager', 'Future staff role: coupons, banners, and promotional flags', TRUE)
ON CONFLICT (slug) DO NOTHING;

-- 25.3 Granular Permissions Matrix
INSERT INTO public.permissions (resource, action, description) VALUES
  ('dashboard', 'read', 'View admin dashboard metrics'),
  ('products', 'read', 'View products, images, and variants'),
  ('products', 'create', 'Create products and variants'),
  ('products', 'update', 'Edit products, images, and variants'),
  ('products', 'delete', 'Archive or delete products'),
  ('brands', 'read', 'View beauty brands'),
  ('brands', 'create', 'Create beauty brands'),
  ('brands', 'update', 'Edit beauty brands'),
  ('brands', 'delete', 'Archive or delete beauty brands'),
  ('categories', 'read', 'View categories and subcategories'),
  ('categories', 'create', 'Create categories'),
  ('categories', 'update', 'Edit categories and display order'),
  ('categories', 'delete', 'Delete categories'),
  ('suppliers', 'read', 'View suppliers and purchase orders'),
  ('suppliers', 'create', 'Create suppliers and purchase orders'),
  ('suppliers', 'update', 'Edit suppliers and purchase orders'),
  ('suppliers', 'delete', 'Delete suppliers'),
  ('suppliers', 'approve', 'Receive purchase order stock'),
  ('inventory', 'read', 'View inventory and stock movement history'),
  ('inventory', 'update', 'Adjust stock quantities and thresholds'),
  ('inventory', 'export', 'Export inventory reports'),
  ('pricing', 'read', 'View product and variant pricing'),
  ('pricing', 'update', 'Update MRP and selling prices'),
  ('taxes', 'read', 'View GST tax classes, rates, and tax settings'),
  ('taxes', 'update', 'Manage GST tax classes, rates, and tax settings'),
  ('coupons', 'read', 'View coupons and promotion rules'),
  ('coupons', 'create', 'Create coupons'),
  ('coupons', 'update', 'Edit coupons and eligibility'),
  ('coupons', 'delete', 'Delete coupons'),
  ('orders', 'read', 'View orders, items, and status history'),
  ('orders', 'update', 'Update order statuses'),
  ('orders', 'export', 'Export order records'),
  ('customers', 'read', 'View customer profiles and addresses'),
  ('customers', 'update', 'Update customer status and notes'),
  ('banners', 'read', 'View promotional banners'),
  ('banners', 'create', 'Create banners'),
  ('banners', 'update', 'Edit banners'),
  ('banners', 'delete', 'Delete banners'),
  ('settings', 'read', 'View website and shipping settings'),
  ('settings', 'update', 'Update website and shipping settings'),
  ('notifications', 'read', 'View admin notifications'),
  ('notifications', 'create', 'Create admin notifications'),
  ('notifications', 'update', 'Mark notifications as read'),
  ('activity_logs', 'read', 'View admin activity audit logs'),
  ('admins', 'read', 'View administrator accounts and roles'),
  ('admins', 'create', 'Assign administrator roles'),
  ('admins', 'update', 'Manage administrator accounts and permissions'),
  ('admins', 'delete', 'Revoke administrator access')
ON CONFLICT (resource, action) DO NOTHING;

-- Assign default operational permissions to the 'admin' role (all except 'admins' super-admin controls)
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE r.slug = 'admin'
  AND p.resource <> 'admins'
ON CONFLICT DO NOTHING;

-- Assign all permissions explicitly to 'super_admin'
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE r.slug = 'super_admin'
ON CONFLICT DO NOTHING;

-- 25.4 Empty/Default Single-Row Settings (No fabricated GSTIN, shipping fees, products, or orders)
INSERT INTO public.business_settings (id, store_name, tagline, currency, website_status)
VALUES (1, 'VISTORA', 'Beauty, Confidence & You', 'INR', 'active')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.business_tax_settings (id, gst_registered, prices_include_gst, invoice_prefix)
VALUES (1, TRUE, TRUE, 'VIS')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.shipping_settings (id, shipping_enabled, cod_enabled)
VALUES (1, TRUE, FALSE)
ON CONFLICT (id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 25.5 MANUAL OWNER SUPER ADMIN BOOTSTRAP PROCEDURE
-- ----------------------------------------------------------------------------
-- DO NOT insert fake users into auth.users.
-- After creating your real admin account in Supabase Dashboard -> Authentication -> Users,
-- uncomment and run ONLY the block below in Supabase SQL Editor with your exact email:
--
-- DO $$
-- DECLARE
--   v_owner_email TEXT := '<YOUR_ADMIN_EMAIL>';
--   v_user_id UUID;
--   v_super_role_id UUID;
-- BEGIN
--   SELECT id INTO v_user_id FROM auth.users WHERE LOWER(email) = LOWER(v_owner_email);
--   IF v_user_id IS NULL THEN
--     RAISE EXCEPTION 'Auth user with email % not found. Create the user in Supabase Auth first.', v_owner_email;
--   END IF;
--
--   SELECT id INTO v_super_role_id FROM public.roles WHERE slug = 'super_admin';
--   IF v_super_role_id IS NULL THEN
--     RAISE EXCEPTION 'Role super_admin not found.';
--   END IF;
--
--   INSERT INTO public.profiles (id, email, full_name, account_type, is_active)
--   VALUES (v_user_id, v_owner_email, 'VISTORA Super Admin', 'admin', TRUE)
--   ON CONFLICT (id) DO UPDATE
--     SET account_type = 'admin', is_active = TRUE;
--
--   INSERT INTO public.user_roles (user_id, role_id, is_active)
--   VALUES (v_user_id, v_super_role_id, TRUE)
--   ON CONFLICT (user_id, role_id) DO UPDATE SET is_active = TRUE;
-- END
-- $$;


-- ============================================================================
-- SECTION 26: VERIFICATION QUERIES (RUN AFTER EXECUTION IN SQL EDITOR)
-- ============================================================================
-- 1. Verify all public tables exist and have RLS enabled:
SELECT schemaname, tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- 2. Verify seeded categories (expected: 6 parent + 33 child = 39):
SELECT
  COUNT(*) FILTER (WHERE parent_id IS NULL) AS parent_categories,
  COUNT(*) FILTER (WHERE parent_id IS NOT NULL) AS subcategories
FROM public.categories;

-- 3. Verify seeded roles & permission counts:
SELECT r.slug, r.name, COUNT(rp.permission_id) AS assigned_permissions
FROM public.roles r
LEFT JOIN public.role_permissions rp ON rp.role_id = r.id
GROUP BY r.id, r.slug, r.name
ORDER BY r.slug;

-- 4. Verify storage buckets:
SELECT id, name, public, file_size_limit
FROM storage.buckets
WHERE id IN ('product-images', 'brand-assets', 'category-images', 'banner-images', 'store-assets')
ORDER BY id;

-- 5. Verify Super Admin assignment (run after executing Section 25.5 bootstrap):
SELECT p.id, p.email, p.account_type, p.is_active, r.slug AS role_slug
FROM public.profiles p
JOIN public.user_roles ur ON ur.user_id = p.id AND ur.is_active = TRUE
JOIN public.roles r ON r.id = ur.role_id
WHERE r.slug = 'super_admin';
