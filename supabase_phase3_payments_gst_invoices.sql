-- ============================================================================
-- VISTORA E-COMMERCE PLATFORM — PHASE 3: RAZORPAY PAYMENTS, GST & INVOICES
-- ============================================================================
-- File:    supabase_phase3_payments_gst_invoices.sql
-- Purpose: Extends the Phase 1 & Phase 2 database without rebuilding existing
--          tables:
--          1. Payment gateway tables (payments, payment_attempts,
--             payment_refunds, payment_webhook_events).
--          2. Additive columns on orders, shipping_settings, business_settings,
--             and business_tax_settings (tracking, pincode serviceability,
--             Razorpay non-secret settings, invoice numbering & email toggles).
--          3. Permissions & least-privilege RLS policies for customer invoices
--             and payment visibility.
--          4. GST-accurate calculate_checkout_summary & place_customer_order
--             (proportional coupon allocation before GST, 0/5/12/18/28% rates,
--             shipping tax, pincode check, COD guard).
--          5. Idempotent SECURITY DEFINER RPCs: generate_order_invoice,
--             update_order_shipment, and cancel_unpaid_order.
--
-- Execution:
--   Review and execute in Supabase Dashboard -> SQL Editor -> New Query AFTER
--   database_setup.sql, supabase_fix_admin_permissions.sql, and
--   supabase_phase2_storefront.sql.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. PAYMENT & WEBHOOK TABLES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  customer_id UUID REFERENCES public.customer_profiles(id) ON DELETE RESTRICT,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  gateway TEXT NOT NULL DEFAULT 'razorpay',
  razorpay_order_id TEXT UNIQUE,
  razorpay_payment_id TEXT UNIQUE,
  razorpay_signature TEXT,
  payment_method_type TEXT,
  method_details JSONB NOT NULL DEFAULT '{}'::JSONB,
  amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  status TEXT NOT NULL DEFAULT 'created' CHECK (
    status IN (
      'created',
      'attempted',
      'authorized',
      'captured',
      'paid',
      'failed',
      'cancelled',
      'refunded',
      'partially_refunded'
    )
  ),
  verified_server_side BOOLEAN NOT NULL DEFAULT FALSE,
  failure_reason TEXT,
  raw_gateway_payload JSONB NOT NULL DEFAULT '{}'::JSONB,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payment_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID NOT NULL REFERENCES public.payments(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  attempt_number INT NOT NULL DEFAULT 1 CHECK (attempt_number > 0),
  status TEXT NOT NULL DEFAULT 'initiated',
  error_code TEXT,
  error_description TEXT,
  gateway_response JSONB NOT NULL DEFAULT '{}'::JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payment_refunds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID NOT NULL REFERENCES public.payments(id) ON DELETE RESTRICT,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  razorpay_refund_id TEXT UNIQUE,
  amount NUMERIC(12,2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'INR',
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processed', 'failed')),
  initiated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  gateway_payload JSONB NOT NULL DEFAULT '{}'::JSONB,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.payment_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gateway TEXT NOT NULL DEFAULT 'razorpay',
  event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  signature_verified BOOLEAN NOT NULL DEFAULT FALSE,
  processing_status TEXT NOT NULL DEFAULT 'received' CHECK (
    processing_status IN ('received', 'processed', 'ignored_duplicate', 'failed')
  ),
  payload JSONB NOT NULL DEFAULT '{}'::JSONB,
  error_message TEXT,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_payments_order_id ON public.payments(order_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_customer_id ON public.payments(customer_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON public.payments(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_attempts_payment_id ON public.payment_attempts(payment_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_refunds_payment_id ON public.payment_refunds(payment_id);
CREATE INDEX IF NOT EXISTS idx_payment_refunds_order_id ON public.payment_refunds(order_id);
CREATE INDEX IF NOT EXISTS idx_webhook_events_order ON public.payment_webhook_events(razorpay_order_id, received_at DESC);

-- Updated-at triggers for new mutable tables
DO $$
DECLARE
  tbl TEXT;
  p3_tables TEXT[] := ARRAY['payments', 'payment_refunds'];
BEGIN
  FOREACH tbl IN ARRAY p3_tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END
$$;


-- ----------------------------------------------------------------------------
-- 2. ADDITIVE ENHANCEMENTS TO EXISTING TABLES (NO DESTRUCTIVE REBUILDS)
-- ----------------------------------------------------------------------------
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS razorpay_order_id TEXT,
  ADD COLUMN IF NOT EXISTS razorpay_payment_id TEXT,
  ADD COLUMN IF NOT EXISTS paid_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS confirmed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS shipping_tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (shipping_tax_amount >= 0),
  ADD COLUMN IF NOT EXISTS shipping_method TEXT,
  ADD COLUMN IF NOT EXISTS courier_name TEXT,
  ADD COLUMN IF NOT EXISTS tracking_number TEXT,
  ADD COLUMN IF NOT EXISTS tracking_url TEXT,
  ADD COLUMN IF NOT EXISTS shipped_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ;

ALTER TABLE public.order_items
  ADD COLUMN IF NOT EXISTS taxable_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (taxable_amount >= 0);

ALTER TABLE public.shipping_settings
  ADD COLUMN IF NOT EXISTS pincode_check_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS allowed_pincodes TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS blocked_pincodes TEXT[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS default_shipping_tax_rate NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (default_shipping_tax_rate >= 0 AND default_shipping_tax_rate <= 28),
  ADD COLUMN IF NOT EXISTS shipping_methods JSONB NOT NULL DEFAULT '[{"code":"standard","label":"Standard Delivery","charge":null,"estimated_days":"3-6 business days"}]'::JSONB;

ALTER TABLE public.business_settings
  ADD COLUMN IF NOT EXISTS razorpay_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS razorpay_mode TEXT NOT NULL DEFAULT 'test' CHECK (razorpay_mode IN ('test', 'live')),
  ADD COLUMN IF NOT EXISTS auto_confirm_paid_orders BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS auto_generate_invoice_on_paid BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN IF NOT EXISTS email_notifications_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS sender_name TEXT DEFAULT 'VISTORA',
  ADD COLUMN IF NOT EXISTS sender_email TEXT;

ALTER TABLE public.business_tax_settings
  ADD COLUMN IF NOT EXISTS invoice_next_sequence INT NOT NULL DEFAULT 1 CHECK (invoice_next_sequence >= 1),
  ADD COLUMN IF NOT EXISTS invoice_financial_year TEXT,
  ADD COLUMN IF NOT EXISTS invoice_terms TEXT DEFAULT 'Goods once sold are subject to VISTORA return policy. All disputes subject to local jurisdiction.',
  ADD COLUMN IF NOT EXISTS invoice_footer_note TEXT DEFAULT 'This is a computer-generated GST tax invoice.';


-- ----------------------------------------------------------------------------
-- 3. GRANULAR PERMISSIONS, GRANTS & RLS POLICIES
-- ----------------------------------------------------------------------------
INSERT INTO public.permissions (resource, action, description) VALUES
  ('payments', 'read', 'View Razorpay transactions, attempts, and payment history'),
  ('payments', 'update', 'Reconcile payments and initiate refunds'),
  ('payments', 'export', 'Export payment transaction reports'),
  ('invoices', 'read', 'View and print GST tax invoices'),
  ('invoices', 'create', 'Generate GST tax invoices for orders'),
  ('invoices', 'export', 'Download/export GST invoice records')
ON CONFLICT (resource, action) DO NOTHING;

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM public.roles r
CROSS JOIN public.permissions p
WHERE r.slug IN ('admin', 'super_admin')
  AND p.resource IN ('payments', 'invoices')
ON CONFLICT DO NOTHING;

GRANT SELECT ON
  public.payments,
  public.payment_attempts,
  public.payment_refunds,
  public.invoices,
  public.invoice_items,
  public.invoice_tax_breakdowns
TO authenticated;

GRANT SELECT ON public.payment_webhook_events TO authenticated;

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhook_events ENABLE ROW LEVEL SECURITY;

-- Admin policies for new tables
DROP POLICY IF EXISTS "Admin read payments" ON public.payments;
CREATE POLICY "Admin read payments" ON public.payments
  FOR SELECT USING (public.has_permission('payments', 'read'));

DROP POLICY IF EXISTS "Admin read payment attempts" ON public.payment_attempts;
CREATE POLICY "Admin read payment attempts" ON public.payment_attempts
  FOR SELECT USING (public.has_permission('payments', 'read'));

DROP POLICY IF EXISTS "Admin read payment refunds" ON public.payment_refunds;
CREATE POLICY "Admin read payment refunds" ON public.payment_refunds
  FOR SELECT USING (public.has_permission('payments', 'read'));

DROP POLICY IF EXISTS "Admin read webhook events" ON public.payment_webhook_events;
CREATE POLICY "Admin read webhook events" ON public.payment_webhook_events
  FOR SELECT USING (public.has_permission('payments', 'read'));

-- Customer self-service read policies (scoped strictly to own orders/customer_profile)
DROP POLICY IF EXISTS "Customer read own payments" ON public.payments;
CREATE POLICY "Customer read own payments" ON public.payments
  FOR SELECT USING (
    user_id = auth.uid()
    OR EXISTS (
      SELECT 1 FROM public.customer_profiles cp
      WHERE cp.id = customer_id AND cp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Customer read own refunds" ON public.payment_refunds;
CREATE POLICY "Customer read own refunds" ON public.payment_refunds
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.customer_profiles cp ON cp.id = o.customer_id
      WHERE o.id = order_id AND cp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Customer read own invoices" ON public.invoices;
CREATE POLICY "Customer read own invoices" ON public.invoices
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.customer_profiles cp ON cp.id = o.customer_id
      WHERE o.id = order_id AND cp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Customer read own invoice items" ON public.invoice_items;
CREATE POLICY "Customer read own invoice items" ON public.invoice_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.invoices inv
      JOIN public.orders o ON o.id = inv.order_id
      JOIN public.customer_profiles cp ON cp.id = o.customer_id
      WHERE inv.id = invoice_id AND cp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Customer read own invoice tax breakdowns" ON public.invoice_tax_breakdowns;
CREATE POLICY "Customer read own invoice tax breakdowns" ON public.invoice_tax_breakdowns
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.invoices inv
      JOIN public.orders o ON o.id = inv.order_id
      JOIN public.customer_profiles cp ON cp.id = o.customer_id
      WHERE inv.id = invoice_id AND cp.user_id = auth.uid()
    )
  );


-- ----------------------------------------------------------------------------
-- 4. GST-ACCURATE CHECKOUT SUMMARY & ORDER PLACEMENT (PROPORTIONAL COUPON TAX)
-- ----------------------------------------------------------------------------
DROP FUNCTION IF EXISTS public.calculate_checkout_summary(JSONB, TEXT, TEXT);
DROP FUNCTION IF EXISTS public.calculate_checkout_summary(JSONB, TEXT, TEXT, TEXT);

CREATE OR REPLACE FUNCTION public.calculate_checkout_summary(
  p_items JSONB,
  p_coupon_code TEXT DEFAULT NULL,
  p_delivery_state TEXT DEFAULT NULL,
  p_delivery_pincode TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_entry JSONB;
  v_prod public.products;
  v_var public.product_variants;
  v_brand_name TEXT;
  v_tax_class public.tax_classes;
  v_tax_rate NUMERIC(5,2) := 0;
  v_biz_tax public.business_tax_settings;
  v_ship_settings public.shipping_settings;
  v_ship_zone public.shipping_zones;
  v_qty INT;
  v_avail INT;
  v_mrp NUMERIC(12,2);
  v_sell NUMERIC(12,2);
  v_line_mrp NUMERIC(12,2);
  v_line_sell NUMERIC(12,2);
  v_is_intra_state BOOLEAN := TRUE;
  v_subtotal NUMERIC(12,2) := 0;
  v_mrp_total NUMERIC(12,2) := 0;
  v_taxable_total NUMERIC(12,2) := 0;
  v_cgst_total NUMERIC(12,2) := 0;
  v_sgst_total NUMERIC(12,2) := 0;
  v_igst_total NUMERIC(12,2) := 0;
  v_tax_total NUMERIC(12,2) := 0;
  v_discount NUMERIC(12,2) := 0;
  v_shipping NUMERIC(12,2) := 0;
  v_ship_tax_rate NUMERIC(5,2) := 0;
  v_ship_taxable NUMERIC(12,2) := 0;
  v_ship_tax NUMERIC(12,2) := 0;
  v_ship_cgst NUMERIC(12,2) := 0;
  v_ship_sgst NUMERIC(12,2) := 0;
  v_ship_igst NUMERIC(12,2) := 0;
  v_free_threshold NUMERIC(12,2) := NULL;
  v_final_amount NUMERIC(12,2) := 0;
  v_coupon public.coupons;
  v_coupon_valid BOOLEAN := FALSE;
  v_coupon_message TEXT := NULL;
  v_eligible_subtotal NUMERIC(12,2) := 0;
  v_customer_id UUID := NULL;
  v_customer_uses INT := 0;
  v_raw_lines JSONB := '[]'::JSONB;
  v_lines JSONB := '[]'::JSONB;
  v_idx INT := 0;
  v_eligible_count INT := 0;
  v_eligible_seen INT := 0;
  v_remaining_discount NUMERIC(12,2) := 0;
  v_line_discount NUMERIC(12,2) := 0;
  v_line_net NUMERIC(12,2) := 0;
  v_line_taxable NUMERIC(12,2) := 0;
  v_line_tax NUMERIC(12,2) := 0;
  v_line_cgst NUMERIC(12,2) := 0;
  v_line_sgst NUMERIC(12,2) := 0;
  v_line_igst NUMERIC(12,2) := 0;
  v_line_total NUMERIC(12,2) := 0;
  v_is_eligible BOOLEAN := FALSE;
  v_clean_pin TEXT := TRIM(COALESCE(p_delivery_pincode, ''));
  v_serviceable BOOLEAN := TRUE;
  v_serviceability_msg TEXT := NULL;
BEGIN
  SELECT * INTO v_biz_tax FROM public.business_tax_settings WHERE id = 1;
  SELECT * INTO v_ship_settings FROM public.shipping_settings WHERE id = 1;

  IF p_delivery_state IS NOT NULL AND TRIM(p_delivery_state) <> '' AND v_biz_tax.registered_state IS NOT NULL AND TRIM(v_biz_tax.registered_state) <> '' THEN
    v_is_intra_state := LOWER(TRIM(p_delivery_state)) = LOWER(TRIM(v_biz_tax.registered_state));
  END IF;

  -- Optional pincode serviceability evaluation
  IF COALESCE(v_ship_settings.pincode_check_enabled, FALSE) AND v_clean_pin <> '' THEN
    IF v_clean_pin !~ '^[0-9]{6}$' THEN
      v_serviceable := FALSE;
      v_serviceability_msg := 'Please enter a valid 6-digit Indian pincode.';
    ELSIF ARRAY_LENGTH(v_ship_settings.blocked_pincodes, 1) > 0 AND v_clean_pin = ANY(v_ship_settings.blocked_pincodes) THEN
      v_serviceable := FALSE;
      v_serviceability_msg := format('Delivery is currently unavailable for pincode %s.', v_clean_pin);
    ELSIF ARRAY_LENGTH(v_ship_settings.allowed_pincodes, 1) > 0 AND NOT (v_clean_pin = ANY(v_ship_settings.allowed_pincodes)) THEN
      v_serviceable := FALSE;
      v_serviceability_msg := format('Delivery is not yet supported for pincode %s.', v_clean_pin);
    END IF;
  END IF;

  IF auth.uid() IS NOT NULL THEN
    SELECT id INTO v_customer_id FROM public.customer_profiles WHERE user_id = auth.uid();
  END IF;

  -- Pass 1: validate stock, resolve active prices & GST rates per line
  FOR v_entry IN SELECT * FROM jsonb_array_elements(COALESCE(p_items, '[]'::JSONB)) LOOP
    v_qty := GREATEST(1, COALESCE((v_entry ->> 'quantity')::INT, 1));

    SELECT * INTO v_prod
    FROM public.products
    WHERE id = (v_entry ->> 'product_id')::UUID
      AND is_active = TRUE
      AND is_archived = FALSE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'One or more products in your cart are no longer available.';
    END IF;

    SELECT name INTO v_brand_name FROM public.brands WHERE id = v_prod.brand_id;

    v_var := NULL;
    IF (v_entry ->> 'variant_id') IS NOT NULL AND (v_entry ->> 'variant_id') <> '' THEN
      SELECT * INTO v_var
      FROM public.product_variants
      WHERE id = (v_entry ->> 'variant_id')::UUID
        AND product_id = v_prod.id
        AND is_active = TRUE;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'Selected variant for % is no longer available.', v_prod.name;
      END IF;
    END IF;

    SELECT COALESCE(stock_quantity - reserved_quantity, 0) INTO v_avail
    FROM public.inventory
    WHERE product_id = v_prod.id
      AND ((v_var.id IS NULL AND variant_id IS NULL) OR variant_id = v_var.id);

    v_avail := COALESCE(v_avail, 0);
    IF v_avail < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for % (available: %, requested: %).', v_prod.name, v_avail, v_qty;
    END IF;

    v_mrp := COALESCE(v_var.mrp, v_prod.mrp);
    v_sell := COALESCE(v_var.selling_price, v_prod.selling_price);
    v_line_mrp := ROUND(v_mrp * v_qty, 2);
    v_line_sell := ROUND(v_sell * v_qty, 2);

    v_tax_rate := 0;
    v_tax_class := NULL;
    IF COALESCE(v_prod.tax_class_id, v_biz_tax.default_tax_class_id) IS NOT NULL THEN
      SELECT * INTO v_tax_class
      FROM public.tax_classes
      WHERE id = COALESCE(v_prod.tax_class_id, v_biz_tax.default_tax_class_id)
        AND is_active = TRUE;
      IF FOUND THEN
        SELECT total_gst_rate INTO v_tax_rate
        FROM public.tax_rates
        WHERE tax_class_id = v_tax_class.id
          AND is_active = TRUE
          AND effective_from <= CURRENT_DATE
          AND (effective_to IS NULL OR effective_to >= CURRENT_DATE)
        ORDER BY effective_from DESC
        LIMIT 1;
        v_tax_rate := COALESCE(v_tax_rate, 0);
      END IF;
    END IF;

    v_mrp_total := v_mrp_total + v_line_mrp;
    v_subtotal := v_subtotal + v_line_sell;

    v_raw_lines := v_raw_lines || jsonb_build_array(jsonb_build_object(
      'product_id', v_prod.id,
      'variant_id', v_var.id,
      'product_name', v_prod.name,
      'brand_name', COALESCE(v_brand_name, ''),
      'sku', COALESCE(v_var.sku, v_prod.sku),
      'variant_label', COALESCE(v_var.variant_label, ''),
      'category_id', v_prod.category_id,
      'subcategory_id', v_prod.subcategory_id,
      'quantity', v_qty,
      'available_stock', v_avail,
      'mrp', v_mrp,
      'selling_price', v_sell,
      'line_sell', v_line_sell,
      'hsn_code', v_tax_class.hsn_code,
      'tax_class_name', v_tax_class.name,
      'gst_rate', v_tax_rate
    ));
  END LOOP;

  -- Coupon validation & discount calculation
  IF p_coupon_code IS NOT NULL AND TRIM(p_coupon_code) <> '' THEN
    SELECT * INTO v_coupon FROM public.coupons WHERE UPPER(code) = UPPER(TRIM(p_coupon_code));
    IF NOT FOUND THEN
      v_coupon_message := 'Coupon code not found.';
    ELSIF NOT v_coupon.is_active OR NOW() < v_coupon.starts_at OR (v_coupon.expires_at IS NOT NULL AND NOW() > v_coupon.expires_at) THEN
      v_coupon_message := 'Coupon is not currently active.';
    ELSIF v_subtotal < v_coupon.min_order_amount THEN
      v_coupon_message := format('Minimum order of INR %s required for %s.', v_coupon.min_order_amount, v_coupon.code);
    ELSIF v_coupon.usage_limit IS NOT NULL AND v_coupon.used_count >= v_coupon.usage_limit THEN
      v_coupon_message := 'Coupon usage limit reached.';
    ELSE
      IF v_customer_id IS NOT NULL THEN
        SELECT COUNT(*) INTO v_customer_uses FROM public.coupon_redemptions WHERE coupon_id = v_coupon.id AND customer_id = v_customer_id;
      END IF;
      IF v_customer_uses >= v_coupon.per_customer_limit THEN
        v_coupon_message := 'You have already reached the usage limit for this coupon.';
      ELSE
        IF v_coupon.applies_to_all_products THEN
          v_eligible_subtotal := v_subtotal;
          v_eligible_count := jsonb_array_length(v_raw_lines);
        ELSE
          SELECT
            COALESCE(SUM((elem ->> 'line_sell')::NUMERIC), 0),
            COUNT(*)
          INTO v_eligible_subtotal, v_eligible_count
          FROM jsonb_array_elements(v_raw_lines) AS elem
          WHERE EXISTS (
            SELECT 1 FROM public.coupon_products cp WHERE cp.coupon_id = v_coupon.id AND cp.product_id = (elem ->> 'product_id')::UUID
          ) OR EXISTS (
            SELECT 1 FROM public.coupon_categories cc
            WHERE cc.coupon_id = v_coupon.id
              AND (cc.category_id = (elem ->> 'category_id')::UUID OR cc.category_id = NULLIF(elem ->> 'subcategory_id', '')::UUID)
          );
        END IF;

        IF v_eligible_subtotal <= 0 THEN
          v_coupon_message := 'Coupon is not applicable to items in your cart.';
        ELSE
          IF v_coupon.discount_type = 'percentage' THEN
            v_discount := ROUND((v_eligible_subtotal * v_coupon.discount_value) / 100.0, 2);
            IF v_coupon.max_discount_amount IS NOT NULL AND v_discount > v_coupon.max_discount_amount THEN
              v_discount := v_coupon.max_discount_amount;
            END IF;
          ELSE
            v_discount := LEAST(v_coupon.discount_value, v_eligible_subtotal);
          END IF;
          v_coupon_valid := TRUE;
          v_coupon_message := format('Coupon %s applied.', v_coupon.code);
        END IF;
      END IF;
    END IF;
  END IF;

  -- Pass 2: allocate coupon discount proportionally before computing line GST
  v_remaining_discount := v_discount;
  FOR v_idx IN 0 .. GREATEST(-1, jsonb_array_length(v_raw_lines) - 1) LOOP
    v_entry := v_raw_lines -> v_idx;
    v_line_sell := (v_entry ->> 'line_sell')::NUMERIC;
    v_tax_rate := (v_entry ->> 'gst_rate')::NUMERIC;

    v_is_eligible := FALSE;
    IF v_discount > 0 AND v_eligible_subtotal > 0 THEN
      IF v_coupon.applies_to_all_products THEN
        v_is_eligible := TRUE;
      ELSE
        v_is_eligible := EXISTS (
          SELECT 1 FROM public.coupon_products cp WHERE cp.coupon_id = v_coupon.id AND cp.product_id = (v_entry ->> 'product_id')::UUID
        ) OR EXISTS (
          SELECT 1 FROM public.coupon_categories cc
          WHERE cc.coupon_id = v_coupon.id
            AND (cc.category_id = (v_entry ->> 'category_id')::UUID OR cc.category_id = NULLIF(v_entry ->> 'subcategory_id', '')::UUID)
        );
      END IF;
    END IF;

    IF v_is_eligible THEN
      v_eligible_seen := v_eligible_seen + 1;
      IF v_eligible_seen = v_eligible_count THEN
        v_line_discount := LEAST(v_line_sell, v_remaining_discount);
      ELSE
        v_line_discount := LEAST(v_line_sell, ROUND((v_discount * v_line_sell) / v_eligible_subtotal, 2));
      END IF;
      v_remaining_discount := GREATEST(0, v_remaining_discount - v_line_discount);
    ELSE
      v_line_discount := 0;
    END IF;

    v_line_net := GREATEST(0, ROUND(v_line_sell - v_line_discount, 2));

    IF COALESCE(v_biz_tax.gst_registered, TRUE) AND v_tax_rate > 0 THEN
      IF COALESCE(v_biz_tax.prices_include_gst, TRUE) THEN
        v_line_taxable := ROUND(v_line_net / (1 + v_tax_rate / 100.0), 2);
        v_line_tax := ROUND(v_line_net - v_line_taxable, 2);
        v_line_total := v_line_net;
      ELSE
        v_line_taxable := v_line_net;
        v_line_tax := ROUND(v_line_net * (v_tax_rate / 100.0), 2);
        v_line_total := ROUND(v_line_net + v_line_tax, 2);
      END IF;
    ELSE
      v_line_taxable := v_line_net;
      v_line_tax := 0;
      v_line_total := v_line_net;
    END IF;

    IF v_is_intra_state THEN
      v_line_cgst := ROUND(v_line_tax / 2.0, 2);
      v_line_sgst := ROUND(v_line_tax - v_line_cgst, 2);
      v_line_igst := 0;
    ELSE
      v_line_cgst := 0;
      v_line_sgst := 0;
      v_line_igst := v_line_tax;
    END IF;

    v_taxable_total := v_taxable_total + v_line_taxable;
    v_cgst_total := v_cgst_total + v_line_cgst;
    v_sgst_total := v_sgst_total + v_line_sgst;
    v_igst_total := v_igst_total + v_line_igst;
    v_tax_total := v_tax_total + v_line_tax;

    v_lines := v_lines || jsonb_build_array(
      v_entry || jsonb_build_object(
        'discount_amount', v_line_discount,
        'net_amount', v_line_net,
        'taxable_amount', v_line_taxable,
        'cgst_amount', v_line_cgst,
        'sgst_amount', v_line_sgst,
        'igst_amount', v_line_igst,
        'line_total', v_line_total
      )
    );
  END LOOP;

  -- Shipping & shipping GST evaluation
  IF COALESCE(v_ship_settings.shipping_enabled, TRUE) AND v_subtotal > 0 THEN
    v_shipping := COALESCE(v_ship_settings.default_shipping_charge, 0);
    v_free_threshold := v_ship_settings.free_shipping_threshold;

    IF p_delivery_state IS NOT NULL AND TRIM(p_delivery_state) <> '' THEN
      SELECT * INTO v_ship_zone
      FROM public.shipping_zones
      WHERE is_active = TRUE
        AND EXISTS (
          SELECT 1 FROM UNNEST(states) st WHERE LOWER(TRIM(st)) = LOWER(TRIM(p_delivery_state))
        )
      LIMIT 1;
      IF FOUND THEN
        v_shipping := v_ship_zone.shipping_charge;
        v_free_threshold := COALESCE(v_ship_zone.free_shipping_threshold, v_free_threshold);
      END IF;
    END IF;

    IF v_free_threshold IS NOT NULL AND (v_subtotal - v_discount) >= v_free_threshold THEN
      v_shipping := 0;
    END IF;

    v_ship_tax_rate := COALESCE(v_ship_settings.default_shipping_tax_rate, 0);
    IF v_shipping > 0 AND COALESCE(v_biz_tax.gst_registered, TRUE) AND v_ship_tax_rate > 0 THEN
      IF COALESCE(v_biz_tax.prices_include_gst, TRUE) THEN
        v_ship_taxable := ROUND(v_shipping / (1 + v_ship_tax_rate / 100.0), 2);
        v_ship_tax := ROUND(v_shipping - v_ship_taxable, 2);
      ELSE
        v_ship_taxable := v_shipping;
        v_ship_tax := ROUND(v_shipping * (v_ship_tax_rate / 100.0), 2);
      END IF;

      IF v_is_intra_state THEN
        v_ship_cgst := ROUND(v_ship_tax / 2.0, 2);
        v_ship_sgst := ROUND(v_ship_tax - v_ship_cgst, 2);
      ELSE
        v_ship_igst := v_ship_tax;
      END IF;

      v_taxable_total := v_taxable_total + v_ship_taxable;
      v_cgst_total := v_cgst_total + v_ship_cgst;
      v_sgst_total := v_sgst_total + v_ship_sgst;
      v_igst_total := v_igst_total + v_ship_igst;
      v_tax_total := v_tax_total + v_ship_tax;
    END IF;
  END IF;

  IF COALESCE(v_biz_tax.prices_include_gst, TRUE) THEN
    v_final_amount := GREATEST(0, ROUND(v_subtotal - v_discount + v_shipping, 2));
  ELSE
    v_final_amount := GREATEST(0, ROUND(v_subtotal - v_discount + v_tax_total + v_shipping, 2));
  END IF;

  RETURN jsonb_build_object(
    'items', v_lines,
    'mrp_total', v_mrp_total,
    'product_savings', GREATEST(0, v_mrp_total - v_subtotal),
    'subtotal', v_subtotal,
    'discount_amount', v_discount,
    'coupon_code', CASE WHEN v_coupon_valid THEN v_coupon.code ELSE NULL END,
    'coupon_valid', v_coupon_valid,
    'coupon_message', v_coupon_message,
    'shipping_charge', v_shipping,
    'shipping_tax_amount', v_ship_tax,
    'free_shipping_threshold', v_free_threshold,
    'cod_enabled', COALESCE(v_ship_settings.cod_enabled, FALSE),
    'serviceable', v_serviceable,
    'serviceability_message', v_serviceability_msg,
    'is_intra_state', v_is_intra_state,
    'gst_registered', COALESCE(v_biz_tax.gst_registered, TRUE),
    'prices_include_gst', COALESCE(v_biz_tax.prices_include_gst, TRUE),
    'taxable_amount', v_taxable_total,
    'cgst_amount', v_cgst_total,
    'sgst_amount', v_sgst_total,
    'igst_amount', v_igst_total,
    'tax_amount', v_tax_total,
    'final_amount', v_final_amount,
    'currency', 'INR'
  );
END;
$$;

-- Update place_customer_order to enforce COD / pincode checks, store taxable_amount & shipping_tax_amount,
-- and keep online carts intact until Razorpay verification succeeds.
CREATE OR REPLACE FUNCTION public.place_customer_order(
  p_items JSONB,
  p_billing_address JSONB,
  p_delivery_address JSONB,
  p_coupon_code TEXT DEFAULT NULL,
  p_payment_method public.payment_method_enum DEFAULT 'online',
  p_guest_email TEXT DEFAULT NULL,
  p_guest_phone TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_customer public.customer_profiles;
  v_summary JSONB;
  v_line JSONB;
  v_inv public.inventory;
  v_qty INT;
  v_prev_qty INT;
  v_new_qty INT;
  v_order_number TEXT;
  v_order_id UUID;
  v_coupon_id UUID;
  v_customer_name TEXT;
  v_customer_email TEXT;
  v_customer_phone TEXT;
  v_delivery_state TEXT;
  v_delivery_pin TEXT;
  v_line_discount NUMERIC(12,2);
  v_line_mrp_savings NUMERIC(12,2);
BEGIN
  IF jsonb_array_length(COALESCE(p_items, '[]'::JSONB)) = 0 THEN
    RAISE EXCEPTION 'Your shopping cart is empty.';
  END IF;

  v_delivery_state := COALESCE(p_delivery_address ->> 'state', '');
  v_delivery_pin := COALESCE(p_delivery_address ->> 'pincode', '');
  v_summary := public.calculate_checkout_summary(p_items, p_coupon_code, v_delivery_state, v_delivery_pin);

  IF NOT COALESCE((v_summary ->> 'serviceable')::BOOLEAN, TRUE) THEN
    RAISE EXCEPTION '%', COALESCE(v_summary ->> 'serviceability_message', 'Delivery is unavailable at this pincode.');
  END IF;

  IF p_payment_method = 'cod' AND NOT COALESCE((v_summary ->> 'cod_enabled')::BOOLEAN, FALSE) THEN
    RAISE EXCEPTION 'Cash on Delivery is currently disabled.';
  END IF;

  IF p_coupon_code IS NOT NULL AND TRIM(p_coupon_code) <> '' AND NOT (v_summary ->> 'coupon_valid')::BOOLEAN THEN
    RAISE EXCEPTION '%', COALESCE(v_summary ->> 'coupon_message', 'Invalid coupon code.');
  END IF;

  IF v_uid IS NOT NULL THEN
    v_customer := public.ensure_customer_profile(
      p_delivery_address ->> 'recipient_name',
      p_delivery_address ->> 'phone'
    );
    v_customer_name := v_customer.full_name;
    v_customer_email := v_customer.email;
    v_customer_phone := COALESCE(NULLIF(TRIM(p_delivery_address ->> 'phone'), ''), v_customer.phone);
  ELSE
    v_customer_email := LOWER(TRIM(COALESCE(p_guest_email, '')));
    v_customer_phone := TRIM(COALESCE(p_guest_phone, p_delivery_address ->> 'phone', ''));
    v_customer_name := TRIM(COALESCE(p_delivery_address ->> 'recipient_name', 'Guest Customer'));
    IF v_customer_email = '' OR v_customer_email !~* '^[^\s@]+@[^\s@]+\.[^\s@]+$' THEN
      RAISE EXCEPTION 'A valid email address is required for guest checkout.';
    END IF;

    SELECT * INTO v_customer FROM public.customer_profiles WHERE LOWER(email) = v_customer_email;
    IF NOT FOUND THEN
      INSERT INTO public.customer_profiles (user_id, full_name, email, phone, status)
      VALUES (NULL, v_customer_name, v_customer_email, NULLIF(v_customer_phone, ''), 'active')
      RETURNING * INTO v_customer;
    END IF;
  END IF;

  IF v_customer.status = 'blocked' THEN
    RAISE EXCEPTION 'This customer account is restricted from placing orders.';
  END IF;

  v_order_number := 'VIS-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 6));

  INSERT INTO public.orders (
    order_number,
    customer_id,
    customer_name_snapshot,
    customer_email_snapshot,
    customer_phone_snapshot,
    billing_address_snapshot,
    delivery_address_snapshot,
    order_status,
    payment_status,
    payment_method,
    subtotal,
    discount_amount,
    coupon_code_snapshot,
    shipping_charge,
    shipping_tax_amount,
    taxable_amount,
    cgst_amount,
    sgst_amount,
    igst_amount,
    tax_amount,
    final_amount,
    currency,
    notes
  ) VALUES (
    v_order_number,
    v_customer.id,
    v_customer_name,
    v_customer_email,
    NULLIF(v_customer_phone, ''),
    COALESCE(p_billing_address, p_delivery_address),
    p_delivery_address,
    'placed',
    'pending',
    p_payment_method,
    (v_summary ->> 'subtotal')::NUMERIC,
    (v_summary ->> 'discount_amount')::NUMERIC,
    v_summary ->> 'coupon_code',
    (v_summary ->> 'shipping_charge')::NUMERIC,
    COALESCE((v_summary ->> 'shipping_tax_amount')::NUMERIC, 0),
    (v_summary ->> 'taxable_amount')::NUMERIC,
    (v_summary ->> 'cgst_amount')::NUMERIC,
    (v_summary ->> 'sgst_amount')::NUMERIC,
    (v_summary ->> 'igst_amount')::NUMERIC,
    (v_summary ->> 'tax_amount')::NUMERIC,
    (v_summary ->> 'final_amount')::NUMERIC,
    'INR',
    NULLIF(TRIM(COALESCE(p_notes, '')), '')
  )
  RETURNING id INTO v_order_id;

  FOR v_line IN SELECT * FROM jsonb_array_elements(v_summary -> 'items') LOOP
    v_qty := (v_line ->> 'quantity')::INT;

    IF NULLIF(v_line ->> 'variant_id', '') IS NOT NULL THEN
      SELECT * INTO v_inv FROM public.inventory WHERE variant_id = (v_line ->> 'variant_id')::UUID FOR UPDATE;
    ELSE
      SELECT * INTO v_inv FROM public.inventory WHERE product_id = (v_line ->> 'product_id')::UUID AND variant_id IS NULL FOR UPDATE;
    END IF;

    IF NOT FOUND OR (v_inv.stock_quantity - v_inv.reserved_quantity) < v_qty THEN
      RAISE EXCEPTION 'Insufficient stock for %.', v_line ->> 'product_name';
    END IF;

    v_prev_qty := v_inv.stock_quantity;
    v_new_qty := v_prev_qty - v_qty;
    UPDATE public.inventory SET stock_quantity = v_new_qty WHERE id = v_inv.id;

    INSERT INTO public.inventory_movements (
      inventory_id, product_id, variant_id, change_amount, previous_qty, new_qty,
      reason, notes, reference_type, reference_id, actor_id
    ) VALUES (
      v_inv.id,
      (v_line ->> 'product_id')::UUID,
      NULLIF(v_line ->> 'variant_id', '')::UUID,
      -v_qty,
      v_prev_qty,
      v_new_qty,
      'order_placed',
      format('Order %s placed (%s)', v_order_number, p_payment_method),
      'order',
      v_order_id,
      v_uid
    );

    v_line_discount := COALESCE((v_line ->> 'discount_amount')::NUMERIC, 0);
    v_line_mrp_savings := GREATEST(0, ((v_line ->> 'mrp')::NUMERIC - (v_line ->> 'selling_price')::NUMERIC) * v_qty);

    INSERT INTO public.order_items (
      order_id, product_id, variant_id,
      product_name_snapshot, brand_name_snapshot, sku_snapshot, variant_description_snapshot,
      hsn_code_snapshot, tax_class_snapshot, quantity,
      mrp_snapshot, selling_price_snapshot, discount_snapshot, taxable_amount,
      applied_tax_rate, cgst_amount, sgst_amount, igst_amount, line_total
    ) VALUES (
      v_order_id,
      (v_line ->> 'product_id')::UUID,
      NULLIF(v_line ->> 'variant_id', '')::UUID,
      v_line ->> 'product_name',
      COALESCE(v_line ->> 'brand_name', ''),
      COALESCE(v_line ->> 'sku', ''),
      COALESCE(v_line ->> 'variant_label', ''),
      v_line ->> 'hsn_code',
      v_line ->> 'tax_class_name',
      v_qty,
      (v_line ->> 'mrp')::NUMERIC,
      (v_line ->> 'selling_price')::NUMERIC,
      v_line_mrp_savings + v_line_discount,
      COALESCE((v_line ->> 'taxable_amount')::NUMERIC, 0),
      (v_line ->> 'gst_rate')::NUMERIC,
      (v_line ->> 'cgst_amount')::NUMERIC,
      (v_line ->> 'sgst_amount')::NUMERIC,
      (v_line ->> 'igst_amount')::NUMERIC,
      (v_line ->> 'line_total')::NUMERIC
    );
  END LOOP;

  IF (v_summary ->> 'coupon_valid')::BOOLEAN AND (v_summary ->> 'coupon_code') IS NOT NULL THEN
    SELECT id INTO v_coupon_id FROM public.coupons WHERE code = v_summary ->> 'coupon_code' FOR UPDATE;
    IF FOUND THEN
      UPDATE public.coupons SET used_count = used_count + 1 WHERE id = v_coupon_id;
      INSERT INTO public.coupon_redemptions (coupon_id, order_id, customer_id, discount_applied)
      VALUES (v_coupon_id, v_order_id, v_customer.id, (v_summary ->> 'discount_amount')::NUMERIC);
    END IF;
  END IF;

  INSERT INTO public.order_status_history (order_id, previous_status, new_status, comment, changed_by)
  VALUES (
    v_order_id,
    NULL,
    'placed',
    CASE
      WHEN p_payment_method = 'cod' THEN 'COD order placed via VISTORA Storefront'
      ELSE 'Order initiated via VISTORA Storefront (awaiting Razorpay verification)'
    END,
    v_uid
  );

  INSERT INTO public.admin_notifications (title, message, severity, entity_type, entity_id)
  VALUES (
    'New Customer Order',
    format('Order %s (%s) placed for INR %s.', v_order_number, UPPER(p_payment_method::TEXT), v_summary ->> 'final_amount'),
    'info',
    'order',
    v_order_id::TEXT
  );

  -- Clear authenticated cart immediately only for COD; online carts are cleared upon payment verification
  IF v_uid IS NOT NULL AND p_payment_method = 'cod' THEN
    DELETE FROM public.cart_items
    WHERE cart_id IN (SELECT id FROM public.carts WHERE user_id = v_uid);
  END IF;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'final_amount', (v_summary ->> 'final_amount')::NUMERIC,
    'payment_status', 'pending',
    'order_status', 'placed',
    'payment_method', p_payment_method
  );
END;
$$;


-- ----------------------------------------------------------------------------
-- 5. IDEMPOTENT GST INVOICE GENERATION & SHIPMENT TRACKING RPCs
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.generate_order_invoice(p_order_id UUID)
RETURNS public.invoices
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.orders;
  v_existing public.invoices;
  v_biz public.business_settings;
  v_tax public.business_tax_settings;
  v_seq INT;
  v_fy TEXT;
  v_prefix TEXT;
  v_invoice_number TEXT;
  v_invoice public.invoices;
  v_item public.order_items;
  v_buyer_state TEXT;
  v_taxable NUMERIC(12,2);
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  -- Enforce ownership/permission when called directly by an authenticated user (service_role has auth.uid() IS NULL)
  IF auth.uid() IS NOT NULL THEN
    IF NOT (
      public.has_permission('invoices', 'create')
      OR public.has_permission('orders', 'read')
      OR EXISTS (
        SELECT 1 FROM public.customer_profiles cp
        WHERE cp.id = v_order.customer_id AND cp.user_id = auth.uid()
      )
    ) THEN
      RAISE EXCEPTION 'Unauthorized: cannot generate invoice for this order.';
    END IF;
  END IF;

  -- Idempotent: return existing invoice if already issued
  SELECT * INTO v_existing FROM public.invoices WHERE order_id = p_order_id;
  IF FOUND THEN
    RETURN v_existing;
  END IF;

  SELECT * INTO v_biz FROM public.business_settings WHERE id = 1;
  SELECT * INTO v_tax FROM public.business_tax_settings WHERE id = 1 FOR UPDATE;

  v_seq := COALESCE(v_tax.invoice_next_sequence, 1);
  v_prefix := COALESCE(NULLIF(TRIM(v_tax.invoice_prefix), ''), 'VIS');
  v_fy := COALESCE(
    NULLIF(TRIM(v_tax.invoice_financial_year), ''),
    CASE
      WHEN EXTRACT(MONTH FROM NOW()) >= 4
        THEN TO_CHAR(NOW(), 'YY') || '-' || TO_CHAR(NOW() + INTERVAL '1 year', 'YY')
      ELSE TO_CHAR(NOW() - INTERVAL '1 year', 'YY') || '-' || TO_CHAR(NOW(), 'YY')
    END
  );

  v_invoice_number := format('%s-%s-%s', v_prefix, v_fy, LPAD(v_seq::TEXT, 5, '0'));
  UPDATE public.business_tax_settings SET invoice_next_sequence = v_seq + 1 WHERE id = 1;

  v_buyer_state := COALESCE(
    NULLIF(TRIM(v_order.billing_address_snapshot ->> 'state'), ''),
    NULLIF(TRIM(v_order.delivery_address_snapshot ->> 'state'), ''),
    ''
  );

  INSERT INTO public.invoices (
    order_id,
    invoice_number,
    seller_legal_name,
    seller_gstin,
    seller_state,
    buyer_name,
    buyer_state,
    billing_address_snapshot,
    delivery_address_snapshot,
    subtotal,
    discount_amount,
    shipping_charge,
    taxable_amount,
    total_tax,
    final_amount
  ) VALUES (
    v_order.id,
    v_invoice_number,
    COALESCE(NULLIF(TRIM(v_tax.legal_name), ''), v_biz.store_name, 'VISTORA'),
    COALESCE(v_tax.gstin, ''),
    COALESCE(NULLIF(TRIM(v_tax.registered_state), ''), v_biz.state, ''),
    v_order.customer_name_snapshot,
    v_buyer_state,
    v_order.billing_address_snapshot,
    v_order.delivery_address_snapshot,
    v_order.subtotal,
    v_order.discount_amount,
    v_order.shipping_charge,
    v_order.taxable_amount,
    v_order.tax_amount,
    v_order.final_amount
  )
  RETURNING * INTO v_invoice;

  FOR v_item IN SELECT * FROM public.order_items WHERE order_id = v_order.id LOOP
    v_taxable := CASE
      WHEN v_item.taxable_amount > 0 THEN v_item.taxable_amount
      ELSE GREATEST(0, v_item.line_total - (v_item.cgst_amount + v_item.sgst_amount + v_item.igst_amount))
    END;

    INSERT INTO public.invoice_items (
      invoice_id,
      order_item_id,
      product_name_snapshot,
      sku_snapshot,
      variant_description_snapshot,
      hsn_code_snapshot,
      tax_class_snapshot,
      quantity,
      mrp_snapshot,
      selling_price_snapshot,
      discount_snapshot,
      applied_tax_rate,
      taxable_value,
      cgst_amount,
      sgst_amount,
      igst_amount,
      line_total
    ) VALUES (
      v_invoice.id,
      v_item.id,
      v_item.product_name_snapshot,
      v_item.sku_snapshot,
      v_item.variant_description_snapshot,
      v_item.hsn_code_snapshot,
      v_item.tax_class_snapshot,
      v_item.quantity,
      v_item.mrp_snapshot,
      v_item.selling_price_snapshot,
      v_item.discount_snapshot,
      v_item.applied_tax_rate,
      v_taxable,
      v_item.cgst_amount,
      v_item.sgst_amount,
      v_item.igst_amount,
      v_item.line_total
    );
  END LOOP;

  INSERT INTO public.invoice_tax_breakdowns (
    invoice_id,
    tax_class_name,
    hsn_code,
    applied_tax_rate,
    taxable_amount,
    cgst_amount,
    sgst_amount,
    igst_amount
  )
  SELECT
    v_invoice.id,
    MAX(ii.tax_class_snapshot),
    COALESCE(ii.hsn_code_snapshot, 'NA'),
    ii.applied_tax_rate,
    SUM(ii.taxable_value),
    SUM(ii.cgst_amount),
    SUM(ii.sgst_amount),
    SUM(ii.igst_amount)
  FROM public.invoice_items ii
  WHERE ii.invoice_id = v_invoice.id
  GROUP BY COALESCE(ii.hsn_code_snapshot, 'NA'), ii.applied_tax_rate;

  RETURN v_invoice;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_order_shipment(
  p_order_id UUID,
  p_courier_name TEXT DEFAULT NULL,
  p_tracking_number TEXT DEFAULT NULL,
  p_tracking_url TEXT DEFAULT NULL,
  p_shipping_method TEXT DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.orders;
BEGIN
  IF NOT public.has_permission('orders', 'update') THEN
    RAISE EXCEPTION 'Unauthorized: order update permission required.';
  END IF;

  UPDATE public.orders
  SET
    courier_name = COALESCE(NULLIF(TRIM(p_courier_name), ''), courier_name),
    tracking_number = COALESCE(NULLIF(TRIM(p_tracking_number), ''), tracking_number),
    tracking_url = COALESCE(NULLIF(TRIM(p_tracking_url), ''), tracking_url),
    shipping_method = COALESCE(NULLIF(TRIM(p_shipping_method), ''), shipping_method),
    shipped_at = CASE WHEN NULLIF(TRIM(p_tracking_number), '') IS NOT NULL AND shipped_at IS NULL THEN NOW() ELSE shipped_at END
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;

  PERFORM public.log_admin_activity(
    'order_shipment_updated',
    'order',
    p_order_id::TEXT,
    format('Updated shipment tracking for order %s', v_order.order_number),
    jsonb_build_object(
      'courier_name', v_order.courier_name,
      'tracking_number', v_order.tracking_number,
      'tracking_url', v_order.tracking_url
    )
  );

  RETURN v_order;
END;
$$;

-- Include shipment & Razorpay reference info in public track_order_status
CREATE OR REPLACE FUNCTION public.track_order_status(
  p_order_number TEXT,
  p_contact TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_order public.orders;
  v_items JSONB;
  v_history JSONB;
  v_invoice public.invoices;
  v_clean_phone TEXT := RIGHT(REGEXP_REPLACE(COALESCE(p_contact, ''), '\D', '', 'g'), 10);
BEGIN
  SELECT * INTO v_order
  FROM public.orders
  WHERE UPPER(order_number) = UPPER(TRIM(COALESCE(p_order_number, '')))
    AND (
      LOWER(customer_email_snapshot) = LOWER(TRIM(COALESCE(p_contact, '')))
      OR (
        v_clean_phone <> ''
        AND LENGTH(v_clean_phone) >= 8
        AND RIGHT(REGEXP_REPLACE(COALESCE(customer_phone_snapshot, ''), '\D', '', 'g'), 10) = v_clean_phone
      )
    );

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT * INTO v_invoice FROM public.invoices WHERE order_id = v_order.id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'product_name', product_name_snapshot,
    'brand_name', brand_name_snapshot,
    'variant_description', variant_description_snapshot,
    'quantity', quantity,
    'selling_price', selling_price_snapshot,
    'line_total', line_total
  )), '[]'::JSONB) INTO v_items
  FROM public.order_items
  WHERE order_id = v_order.id;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'previous_status', previous_status,
    'new_status', new_status,
    'comment', comment,
    'created_at', created_at
  ) ORDER BY created_at ASC), '[]'::JSONB) INTO v_history
  FROM public.order_status_history
  WHERE order_id = v_order.id;

  RETURN jsonb_build_object(
    'order_id', v_order.id,
    'order_number', v_order.order_number,
    'ordered_at', v_order.ordered_at,
    'order_status', v_order.order_status,
    'payment_status', v_order.payment_status,
    'payment_method', v_order.payment_method,
    'razorpay_payment_id', v_order.razorpay_payment_id,
    'subtotal', v_order.subtotal,
    'discount_amount', v_order.discount_amount,
    'shipping_charge', v_order.shipping_charge,
    'tax_amount', v_order.tax_amount,
    'final_amount', v_order.final_amount,
    'courier_name', v_order.courier_name,
    'tracking_number', v_order.tracking_number,
    'tracking_url', v_order.tracking_url,
    'invoice_number', v_invoice.invoice_number,
    'delivery_city', v_order.delivery_address_snapshot ->> 'city',
    'delivery_state', v_order.delivery_address_snapshot ->> 'state',
    'items', v_items,
    'history', v_history
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.calculate_checkout_summary(JSONB, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.generate_order_invoice(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.update_order_shipment(UUID, TEXT, TEXT, TEXT, TEXT) TO authenticated;
