-- ============================================================================
-- VISTORA E-COMMERCE PLATFORM — PHASE 2: CUSTOMER STOREFRONT MIGRATION
-- ============================================================================
-- File:    supabase_phase2_storefront.sql
-- Purpose: Extends the Phase 1 database cleanly for the customer-facing website:
--          1. Customer storefront tables (wishlists, carts, product_reviews,
--             newsletter_subscriptions, contact_inquiries, skin_quiz_submissions).
--          2. Public read GRANTS & least-privilege RLS policies for active catalog,
--             banners, tax rules, shipping settings, published content, and offers.
--          3. Customer-scoped RLS for customer_profiles, customer_addresses, and
--             customer order visibility (without exposing admin-only tables).
--          4. Trusted SECURITY DEFINER RPCs for server-side checkout pricing/GST,
--             atomic order placement & stock decrement, order tracking, order
--             cancellation, and verified-purchase reviews.
--
-- Execution:
--   Run manually in Supabase Dashboard -> SQL Editor -> New Query AFTER
--   database_setup.sql and supabase_fix_admin_permissions.sql.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. CUSTOMER STOREFRONT TABLES
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.wishlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.wishlist_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wishlist_id UUID NOT NULL REFERENCES public.wishlists(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_wishlist_item_default
  ON public.wishlist_items (wishlist_id, product_id) WHERE variant_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_wishlist_item_variant
  ON public.wishlist_items (wishlist_id, product_id, variant_id) WHERE variant_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  guest_token TEXT UNIQUE,
  coupon_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_carts_owner CHECK (user_id IS NOT NULL OR guest_token IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS public.cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id UUID NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id UUID REFERENCES public.product_variants(id) ON DELETE CASCADE,
  quantity INT NOT NULL CHECK (quantity > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_cart_item_default
  ON public.cart_items (cart_id, product_id) WHERE variant_id IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_cart_item_variant
  ON public.cart_items (cart_id, product_id, variant_id) WHERE variant_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.product_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
  reviewer_name TEXT NOT NULL DEFAULT 'VISTORA Customer',
  rating INT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  title TEXT,
  comment TEXT NOT NULL,
  is_verified_purchase BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'approved' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_product_reviews_product_user UNIQUE (product_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.newsletter_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  subscribed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.contact_inquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  subject TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.skin_quiz_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  answers JSONB NOT NULL DEFAULT '{}'::JSONB,
  detected_skin_type TEXT NOT NULL,
  concerns TEXT[] NOT NULL DEFAULT '{}',
  recommended_product_ids UUID[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wishlist_items_wishlist ON public.wishlist_items(wishlist_id);
CREATE INDEX IF NOT EXISTS idx_cart_items_cart ON public.cart_items(cart_id);
CREATE INDEX IF NOT EXISTS idx_product_reviews_product_status ON public.product_reviews(product_id, status, created_at DESC);

-- Updated-at triggers for new Phase 2 tables
DO $$
DECLARE
  tbl TEXT;
  p2_tables TEXT[] := ARRAY['wishlists', 'carts', 'cart_items', 'product_reviews', 'contact_inquiries'];
BEGIN
  FOREACH tbl IN ARRAY p2_tables LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I;', tbl, tbl);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();',
      tbl, tbl
    );
  END LOOP;
END
$$;

-- Trigger to keep products.avg_rating and products.review_count accurate
CREATE OR REPLACE FUNCTION public.refresh_product_review_stats()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_product_id UUID;
BEGIN
  v_product_id := COALESCE(NEW.product_id, OLD.product_id);
  UPDATE public.products
  SET
    avg_rating = COALESCE((
      SELECT ROUND(AVG(rating)::NUMERIC, 2)
      FROM public.product_reviews
      WHERE product_id = v_product_id AND status = 'approved'
    ), 0),
    review_count = (
      SELECT COUNT(*)
      FROM public.product_reviews
      WHERE product_id = v_product_id AND status = 'approved'
    )
  WHERE id = v_product_id;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_product_reviews_stats ON public.product_reviews;
CREATE TRIGGER trg_product_reviews_stats
  AFTER INSERT OR UPDATE OR DELETE ON public.product_reviews
  FOR EACH ROW EXECUTE FUNCTION public.refresh_product_review_stats();


-- ----------------------------------------------------------------------------
-- 2. GRANTS FOR ANON & AUTHENTICATED ROLES (RLS STILL ENFORCES ACCESS)
-- ----------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated;

GRANT SELECT ON
  public.brands,
  public.categories,
  public.products,
  public.product_variants,
  public.product_images,
  public.inventory,
  public.tax_classes,
  public.tax_rates,
  public.business_tax_settings,
  public.banners,
  public.content_pages,
  public.business_settings,
  public.shipping_settings,
  public.shipping_zones,
  public.coupons,
  public.coupon_products,
  public.coupon_categories,
  public.product_reviews
TO anon, authenticated;

GRANT INSERT ON
  public.newsletter_subscriptions,
  public.contact_inquiries,
  public.skin_quiz_submissions
TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.wishlists,
  public.wishlist_items,
  public.carts,
  public.cart_items,
  public.customer_profiles,
  public.customer_addresses,
  public.product_reviews,
  public.skin_quiz_submissions
TO authenticated;

GRANT SELECT ON public.orders, public.order_items, public.order_status_history TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;


-- ----------------------------------------------------------------------------
-- 3. RLS ENABLEMENT & PUBLIC / CUSTOMER POLICIES
-- ----------------------------------------------------------------------------
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlist_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_inquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skin_quiz_submissions ENABLE ROW LEVEL SECURITY;

-- Public Storefront Read Policies (additive alongside existing Admin policies)
DROP POLICY IF EXISTS "Storefront read active brands" ON public.brands;
CREATE POLICY "Storefront read active brands" ON public.brands
  FOR SELECT USING (is_active = TRUE AND is_archived = FALSE);

DROP POLICY IF EXISTS "Storefront read active categories" ON public.categories;
CREATE POLICY "Storefront read active categories" ON public.categories
  FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Storefront read active products" ON public.products;
CREATE POLICY "Storefront read active products" ON public.products
  FOR SELECT USING (is_active = TRUE AND is_archived = FALSE);

DROP POLICY IF EXISTS "Storefront read active variants" ON public.product_variants;
CREATE POLICY "Storefront read active variants" ON public.product_variants
  FOR SELECT USING (
    is_active = TRUE
    AND EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND p.is_active = TRUE AND p.is_archived = FALSE
    )
  );

DROP POLICY IF EXISTS "Storefront read product images" ON public.product_images;
CREATE POLICY "Storefront read product images" ON public.product_images
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND p.is_active = TRUE AND p.is_archived = FALSE
    )
  );

DROP POLICY IF EXISTS "Storefront read product inventory" ON public.inventory;
CREATE POLICY "Storefront read product inventory" ON public.inventory
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.products p
      WHERE p.id = product_id AND p.is_active = TRUE AND p.is_archived = FALSE
    )
  );

DROP POLICY IF EXISTS "Storefront read tax classes" ON public.tax_classes;
CREATE POLICY "Storefront read tax classes" ON public.tax_classes
  FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Storefront read tax rates" ON public.tax_rates;
CREATE POLICY "Storefront read tax rates" ON public.tax_rates
  FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Storefront read tax settings" ON public.business_tax_settings;
CREATE POLICY "Storefront read tax settings" ON public.business_tax_settings
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Storefront read active banners" ON public.banners;
CREATE POLICY "Storefront read active banners" ON public.banners
  FOR SELECT USING (
    is_active = TRUE
    AND (starts_at IS NULL OR starts_at <= NOW())
    AND (ends_at IS NULL OR ends_at >= NOW())
  );

DROP POLICY IF EXISTS "Storefront read published pages" ON public.content_pages;
CREATE POLICY "Storefront read published pages" ON public.content_pages
  FOR SELECT USING (is_published = TRUE);

DROP POLICY IF EXISTS "Storefront read business settings" ON public.business_settings;
CREATE POLICY "Storefront read business settings" ON public.business_settings
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Storefront read shipping settings" ON public.shipping_settings;
CREATE POLICY "Storefront read shipping settings" ON public.shipping_settings
  FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Storefront read active shipping zones" ON public.shipping_zones;
CREATE POLICY "Storefront read active shipping zones" ON public.shipping_zones
  FOR SELECT USING (is_active = TRUE);

DROP POLICY IF EXISTS "Storefront read active coupons" ON public.coupons;
CREATE POLICY "Storefront read active coupons" ON public.coupons
  FOR SELECT USING (
    is_active = TRUE
    AND starts_at <= NOW()
    AND (expires_at IS NULL OR expires_at >= NOW())
  );

DROP POLICY IF EXISTS "Storefront read coupon products" ON public.coupon_products;
CREATE POLICY "Storefront read coupon products" ON public.coupon_products
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.coupons c
      WHERE c.id = coupon_id AND c.is_active = TRUE
        AND c.starts_at <= NOW() AND (c.expires_at IS NULL OR c.expires_at >= NOW())
    )
  );

DROP POLICY IF EXISTS "Storefront read coupon categories" ON public.coupon_categories;
CREATE POLICY "Storefront read coupon categories" ON public.coupon_categories
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.coupons c
      WHERE c.id = coupon_id AND c.is_active = TRUE
        AND c.starts_at <= NOW() AND (c.expires_at IS NULL OR c.expires_at >= NOW())
    )
  );

-- Customer Self-Service Policies
DROP POLICY IF EXISTS "Customer read own profile" ON public.customer_profiles;
CREATE POLICY "Customer read own profile" ON public.customer_profiles
  FOR SELECT USING (user_id = auth.uid());

DROP POLICY IF EXISTS "Customer insert own profile" ON public.customer_profiles;
CREATE POLICY "Customer insert own profile" ON public.customer_profiles
  FOR INSERT WITH CHECK (user_id = auth.uid() AND status = 'active');

DROP POLICY IF EXISTS "Customer update own profile" ON public.customer_profiles;
CREATE POLICY "Customer update own profile" ON public.customer_profiles
  FOR UPDATE USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Customer manage own addresses" ON public.customer_addresses;
CREATE POLICY "Customer manage own addresses" ON public.customer_addresses
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM public.customer_profiles cp
      WHERE cp.id = customer_id AND cp.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.customer_profiles cp
      WHERE cp.id = customer_id AND cp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Customer read own orders" ON public.orders;
CREATE POLICY "Customer read own orders" ON public.orders
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.customer_profiles cp
      WHERE cp.id = customer_id AND cp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Customer read own order items" ON public.order_items;
CREATE POLICY "Customer read own order items" ON public.order_items
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.customer_profiles cp ON cp.id = o.customer_id
      WHERE o.id = order_id AND cp.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "Customer read own order history" ON public.order_status_history;
CREATE POLICY "Customer read own order history" ON public.order_status_history
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      JOIN public.customer_profiles cp ON cp.id = o.customer_id
      WHERE o.id = order_id AND cp.user_id = auth.uid()
    )
  );

-- Wishlists, Carts, Reviews, Newsletter, Inquiries, Skin Quiz
DROP POLICY IF EXISTS "Users manage own wishlist" ON public.wishlists;
CREATE POLICY "Users manage own wishlist" ON public.wishlists
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users manage own wishlist items" ON public.wishlist_items;
CREATE POLICY "Users manage own wishlist items" ON public.wishlist_items
  FOR ALL
  USING (EXISTS (SELECT 1 FROM public.wishlists w WHERE w.id = wishlist_id AND w.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.wishlists w WHERE w.id = wishlist_id AND w.user_id = auth.uid()));

DROP POLICY IF EXISTS "Users manage own cart" ON public.carts;
CREATE POLICY "Users manage own cart" ON public.carts
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS "Users manage own cart items" ON public.cart_items;
CREATE POLICY "Users manage own cart items" ON public.cart_items
  FOR ALL
  USING (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.carts c WHERE c.id = cart_id AND c.user_id = auth.uid()));

DROP POLICY IF EXISTS "Storefront read approved reviews" ON public.product_reviews;
CREATE POLICY "Storefront read approved reviews" ON public.product_reviews
  FOR SELECT USING (status = 'approved' OR user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Public subscribe newsletter" ON public.newsletter_subscriptions;
CREATE POLICY "Public subscribe newsletter" ON public.newsletter_subscriptions
  FOR INSERT WITH CHECK (email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$');

DROP POLICY IF EXISTS "Admin read newsletter" ON public.newsletter_subscriptions;
CREATE POLICY "Admin read newsletter" ON public.newsletter_subscriptions
  FOR SELECT USING (public.is_admin());

DROP POLICY IF EXISTS "Public create contact inquiry" ON public.contact_inquiries;
CREATE POLICY "Public create contact inquiry" ON public.contact_inquiries
  FOR INSERT WITH CHECK (email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$');

DROP POLICY IF EXISTS "Users or admin read contact inquiries" ON public.contact_inquiries;
CREATE POLICY "Users or admin read contact inquiries" ON public.contact_inquiries
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin());

DROP POLICY IF EXISTS "Public create skin quiz submission" ON public.skin_quiz_submissions;
CREATE POLICY "Public create skin quiz submission" ON public.skin_quiz_submissions
  FOR INSERT WITH CHECK (user_id IS NULL OR user_id = auth.uid());

DROP POLICY IF EXISTS "Users read own skin quiz submissions" ON public.skin_quiz_submissions;
CREATE POLICY "Users read own skin quiz submissions" ON public.skin_quiz_submissions
  FOR SELECT USING (user_id = auth.uid() OR public.is_admin());


-- ----------------------------------------------------------------------------
-- 4. TRUSTED SERVER-SIDE CUSTOMER RPCs (NO CLIENT PRICE/TAX/STOCK TRUST)
-- ----------------------------------------------------------------------------

-- 4.1 Ensure authenticated customer has a linked customer_profiles row
CREATE OR REPLACE FUNCTION public.ensure_customer_profile(
  p_full_name TEXT DEFAULT NULL,
  p_phone TEXT DEFAULT NULL
)
RETURNS public.customer_profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT;
  v_name TEXT;
  v_customer public.customer_profiles;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT u.email, COALESCE(NULLIF(TRIM(p_full_name), ''), NULLIF(p.full_name, ''), NULLIF(u.raw_user_meta_data ->> 'full_name', ''), SPLIT_PART(u.email, '@', 1))
  INTO v_email, v_name
  FROM auth.users u
  LEFT JOIN public.profiles p ON p.id = u.id
  WHERE u.id = v_uid;

  IF v_email IS NULL THEN
    RAISE EXCEPTION 'Authenticated user not found.';
  END IF;

  -- Ensure profiles row exists
  INSERT INTO public.profiles (id, email, full_name, phone, account_type, is_active)
  VALUES (v_uid, v_email, v_name, NULLIF(TRIM(p_phone), ''), 'customer', TRUE)
  ON CONFLICT (id) DO UPDATE
    SET full_name = COALESCE(NULLIF(TRIM(p_full_name), ''), public.profiles.full_name),
        phone = COALESCE(NULLIF(TRIM(p_phone), ''), public.profiles.phone);

  SELECT * INTO v_customer FROM public.customer_profiles WHERE user_id = v_uid;
  IF FOUND THEN
    IF p_full_name IS NOT NULL OR p_phone IS NOT NULL THEN
      UPDATE public.customer_profiles
      SET full_name = COALESCE(NULLIF(TRIM(p_full_name), ''), full_name),
          phone = COALESCE(NULLIF(TRIM(p_phone), ''), phone)
      WHERE id = v_customer.id
      RETURNING * INTO v_customer;
    END IF;
    RETURN v_customer;
  END IF;

  -- Link existing guest customer record by email if unlinked, else insert new
  SELECT * INTO v_customer FROM public.customer_profiles WHERE LOWER(email) = LOWER(v_email) AND user_id IS NULL;
  IF FOUND THEN
    UPDATE public.customer_profiles
    SET user_id = v_uid,
        full_name = COALESCE(NULLIF(TRIM(p_full_name), ''), full_name),
        phone = COALESCE(NULLIF(TRIM(p_phone), ''), phone)
    WHERE id = v_customer.id
    RETURNING * INTO v_customer;
    RETURN v_customer;
  END IF;

  INSERT INTO public.customer_profiles (user_id, full_name, email, phone, status)
  VALUES (v_uid, v_name, LOWER(v_email), NULLIF(TRIM(p_phone), ''), 'active')
  RETURNING * INTO v_customer;

  RETURN v_customer;
END;
$$;

-- 4.2 Server-authoritative Cart / Checkout Summary (Prices, GST, Shipping, Coupon)
CREATE OR REPLACE FUNCTION public.calculate_checkout_summary(
  p_items JSONB,
  p_coupon_code TEXT DEFAULT NULL,
  p_delivery_state TEXT DEFAULT NULL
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
  v_line_taxable NUMERIC(12,2);
  v_line_tax NUMERIC(12,2);
  v_line_cgst NUMERIC(12,2);
  v_line_sgst NUMERIC(12,2);
  v_line_igst NUMERIC(12,2);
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
  v_free_threshold NUMERIC(12,2) := NULL;
  v_final_amount NUMERIC(12,2) := 0;
  v_coupon public.coupons;
  v_coupon_valid BOOLEAN := FALSE;
  v_coupon_message TEXT := NULL;
  v_product_ids UUID[] := '{}';
  v_category_ids UUID[] := '{}';
  v_lines JSONB := '[]'::JSONB;
  v_eligible_subtotal NUMERIC(12,2) := 0;
  v_customer_id UUID := NULL;
  v_customer_uses INT := 0;
BEGIN
  SELECT * INTO v_biz_tax FROM public.business_tax_settings WHERE id = 1;
  SELECT * INTO v_ship_settings FROM public.shipping_settings WHERE id = 1;

  IF p_delivery_state IS NOT NULL AND TRIM(p_delivery_state) <> '' AND v_biz_tax.registered_state IS NOT NULL THEN
    v_is_intra_state := LOWER(TRIM(p_delivery_state)) = LOWER(TRIM(v_biz_tax.registered_state));
  END IF;

  IF auth.uid() IS NOT NULL THEN
    SELECT id INTO v_customer_id FROM public.customer_profiles WHERE user_id = auth.uid();
  END IF;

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

    -- Resolve applicable active GST rate
    v_tax_rate := 0;
    v_tax_class := NULL;
    IF COALESCE(v_prod.tax_class_id, v_biz_tax.default_tax_class_id) IS NOT NULL THEN
      SELECT * INTO v_tax_class FROM public.tax_classes WHERE id = COALESCE(v_prod.tax_class_id, v_biz_tax.default_tax_class_id) AND is_active = TRUE;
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

    IF COALESCE(v_biz_tax.gst_registered, TRUE) AND v_tax_rate > 0 THEN
      IF COALESCE(v_biz_tax.prices_include_gst, TRUE) THEN
        v_line_taxable := ROUND(v_line_sell / (1 + v_tax_rate / 100.0), 2);
        v_line_tax := ROUND(v_line_sell - v_line_taxable, 2);
      ELSE
        v_line_taxable := v_line_sell;
        v_line_tax := ROUND(v_line_sell * (v_tax_rate / 100.0), 2);
      END IF;
    ELSE
      v_line_taxable := v_line_sell;
      v_line_tax := 0;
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

    v_mrp_total := v_mrp_total + v_line_mrp;
    v_subtotal := v_subtotal + v_line_sell;
    v_taxable_total := v_taxable_total + v_line_taxable;
    v_cgst_total := v_cgst_total + v_line_cgst;
    v_sgst_total := v_sgst_total + v_line_sgst;
    v_igst_total := v_igst_total + v_line_igst;
    v_tax_total := v_tax_total + v_line_tax;

    v_product_ids := array_append(v_product_ids, v_prod.id);
    v_category_ids := array_append(v_category_ids, v_prod.category_id);
    IF v_prod.subcategory_id IS NOT NULL THEN
      v_category_ids := array_append(v_category_ids, v_prod.subcategory_id);
    END IF;

    v_lines := v_lines || jsonb_build_array(jsonb_build_object(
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
      'hsn_code', v_tax_class.hsn_code,
      'tax_class_name', v_tax_class.name,
      'gst_rate', v_tax_rate,
      'cgst_amount', v_line_cgst,
      'sgst_amount', v_line_sgst,
      'igst_amount', v_line_igst,
      'line_total', CASE WHEN COALESCE(v_biz_tax.prices_include_gst, TRUE) THEN v_line_sell ELSE v_line_sell + v_line_tax END
    ));
  END LOOP;

  -- Coupon validation & discount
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
        ELSE
          SELECT COALESCE(SUM((elem ->> 'selling_price')::NUMERIC * (elem ->> 'quantity')::INT), 0)
          INTO v_eligible_subtotal
          FROM jsonb_array_elements(v_lines) AS elem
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

  -- Shipping evaluation (zone override -> default charge -> free threshold)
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
    'free_shipping_threshold', v_free_threshold,
    'cod_enabled', COALESCE(v_ship_settings.cod_enabled, FALSE),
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

-- 4.3 Atomic Order Placement (No payment gateway execution; records pending payment)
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
BEGIN
  IF jsonb_array_length(COALESCE(p_items, '[]'::JSONB)) = 0 THEN
    RAISE EXCEPTION 'Your shopping cart is empty.';
  END IF;

  v_delivery_state := COALESCE(p_delivery_address ->> 'state', '');
  v_summary := public.calculate_checkout_summary(p_items, p_coupon_code, v_delivery_state);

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

  -- Lock inventory rows, decrement stock, record movements and immutable order_items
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
      format('Order %s placed', v_order_number),
      'order',
      v_order_id,
      v_uid
    );

    INSERT INTO public.order_items (
      order_id, product_id, variant_id,
      product_name_snapshot, brand_name_snapshot, sku_snapshot, variant_description_snapshot,
      hsn_code_snapshot, tax_class_snapshot, quantity,
      mrp_snapshot, selling_price_snapshot, discount_snapshot,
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
      GREATEST(0, ((v_line ->> 'mrp')::NUMERIC - (v_line ->> 'selling_price')::NUMERIC) * v_qty),
      (v_line ->> 'gst_rate')::NUMERIC,
      (v_line ->> 'cgst_amount')::NUMERIC,
      (v_line ->> 'sgst_amount')::NUMERIC,
      (v_line ->> 'igst_amount')::NUMERIC,
      (v_line ->> 'line_total')::NUMERIC
    );
  END LOOP;

  -- Record coupon redemption if used
  IF (v_summary ->> 'coupon_valid')::BOOLEAN AND (v_summary ->> 'coupon_code') IS NOT NULL THEN
    SELECT id INTO v_coupon_id FROM public.coupons WHERE code = v_summary ->> 'coupon_code' FOR UPDATE;
    IF FOUND THEN
      UPDATE public.coupons SET used_count = used_count + 1 WHERE id = v_coupon_id;
      INSERT INTO public.coupon_redemptions (coupon_id, order_id, customer_id, discount_applied)
      VALUES (v_coupon_id, v_order_id, v_customer.id, (v_summary ->> 'discount_amount')::NUMERIC);
    END IF;
  END IF;

  INSERT INTO public.order_status_history (order_id, previous_status, new_status, comment, changed_by)
  VALUES (v_order_id, NULL, 'placed', 'Order placed via VISTORA Storefront (payment pending integration)', v_uid);

  INSERT INTO public.admin_notifications (title, message, severity, entity_type, entity_id)
  VALUES ('New Customer Order', format('Order %s placed for INR %s.', v_order_number, v_summary ->> 'final_amount'), 'info', 'order', v_order_id::TEXT);

  -- Clear authenticated user's persistent cart items
  IF v_uid IS NOT NULL THEN
    DELETE FROM public.cart_items
    WHERE cart_id IN (SELECT id FROM public.carts WHERE user_id = v_uid);
  END IF;

  RETURN jsonb_build_object(
    'order_id', v_order_id,
    'order_number', v_order_number,
    'final_amount', (v_summary ->> 'final_amount')::NUMERIC,
    'payment_status', 'pending',
    'order_status', 'placed'
  );
END;
$$;

-- 4.4 Public / Customer Order Tracking Lookup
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
    'order_number', v_order.order_number,
    'ordered_at', v_order.ordered_at,
    'order_status', v_order.order_status,
    'payment_status', v_order.payment_status,
    'payment_method', v_order.payment_method,
    'subtotal', v_order.subtotal,
    'discount_amount', v_order.discount_amount,
    'shipping_charge', v_order.shipping_charge,
    'tax_amount', v_order.tax_amount,
    'final_amount', v_order.final_amount,
    'delivery_city', v_order.delivery_address_snapshot ->> 'city',
    'delivery_state', v_order.delivery_address_snapshot ->> 'state',
    'items', v_items,
    'history', v_history
  );
END;
$$;

-- 4.5 Customer Self-Service Order Cancellation (early-stage orders only)
CREATE OR REPLACE FUNCTION public.request_order_cancellation(
  p_order_id UUID,
  p_reason TEXT DEFAULT 'Cancelled by customer'
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_order public.orders;
  v_item public.order_items;
  v_inv public.inventory;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required.';
  END IF;

  SELECT o.* INTO v_order
  FROM public.orders o
  JOIN public.customer_profiles cp ON cp.id = o.customer_id
  WHERE o.id = p_order_id AND cp.user_id = v_uid
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found for your account.';
  END IF;

  IF v_order.order_status NOT IN ('placed', 'confirmed') THEN
    RAISE EXCEPTION 'Orders in status "%" cannot be cancelled online.', v_order.order_status;
  END IF;

  UPDATE public.orders
  SET order_status = 'cancelled'
  WHERE id = v_order.id
  RETURNING * INTO v_order;

  -- Restore stock atomically
  FOR v_item IN SELECT * FROM public.order_items WHERE order_id = v_order.id LOOP
    IF v_item.product_id IS NULL THEN CONTINUE; END IF;
    IF v_item.variant_id IS NOT NULL THEN
      SELECT * INTO v_inv FROM public.inventory WHERE variant_id = v_item.variant_id FOR UPDATE;
    ELSE
      SELECT * INTO v_inv FROM public.inventory WHERE product_id = v_item.product_id AND variant_id IS NULL FOR UPDATE;
    END IF;
    IF FOUND THEN
      UPDATE public.inventory SET stock_quantity = stock_quantity + v_item.quantity WHERE id = v_inv.id;
      INSERT INTO public.inventory_movements (
        inventory_id, product_id, variant_id, change_amount, previous_qty, new_qty,
        reason, notes, reference_type, reference_id, actor_id
      ) VALUES (
        v_inv.id, v_item.product_id, v_item.variant_id, v_item.quantity,
        v_inv.stock_quantity, v_inv.stock_quantity + v_item.quantity,
        'order_cancelled', format('Customer cancelled order %s', v_order.order_number), 'order', v_order.id, v_uid
      );
    END IF;
  END LOOP;

  INSERT INTO public.order_status_history (order_id, previous_status, new_status, comment, changed_by)
  VALUES (v_order.id, 'placed', 'cancelled', COALESCE(NULLIF(TRIM(p_reason), ''), 'Cancelled by customer'), v_uid);

  INSERT INTO public.admin_notifications (title, message, severity, entity_type, entity_id)
  VALUES ('Order Cancelled', format('Customer cancelled order %s.', v_order.order_number), 'warning', 'order', v_order.id::TEXT);

  RETURN v_order;
END;
$$;

-- 4.6 Verified Product Review Submission
CREATE OR REPLACE FUNCTION public.submit_product_review(
  p_product_id UUID,
  p_rating INT,
  p_title TEXT DEFAULT NULL,
  p_comment TEXT DEFAULT ''
)
RETURNS public.product_reviews
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_customer public.customer_profiles;
  v_order_id UUID := NULL;
  v_review public.product_reviews;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Please sign in to submit a review.';
  END IF;
  IF p_rating < 1 OR p_rating > 5 THEN
    RAISE EXCEPTION 'Rating must be between 1 and 5.';
  END IF;
  IF TRIM(COALESCE(p_comment, '')) = '' THEN
    RAISE EXCEPTION 'Review comment is required.';
  END IF;

  v_customer := public.ensure_customer_profile();

  SELECT o.id INTO v_order_id
  FROM public.orders o
  JOIN public.order_items oi ON oi.order_id = o.id
  WHERE o.customer_id = v_customer.id
    AND oi.product_id = p_product_id
    AND o.order_status <> 'cancelled'
  ORDER BY o.ordered_at DESC
  LIMIT 1;

  INSERT INTO public.product_reviews (
    product_id, user_id, order_id, reviewer_name, rating, title, comment, is_verified_purchase, status
  ) VALUES (
    p_product_id, v_uid, v_order_id, COALESCE(NULLIF(v_customer.full_name, ''), 'VISTORA Customer'),
    p_rating, NULLIF(TRIM(COALESCE(p_title, '')), ''), TRIM(p_comment), (v_order_id IS NOT NULL), 'approved'
  )
  ON CONFLICT (product_id, user_id) DO UPDATE
    SET rating = EXCLUDED.rating,
        title = EXCLUDED.title,
        comment = EXCLUDED.comment,
        order_id = COALESCE(EXCLUDED.order_id, public.product_reviews.order_id),
        is_verified_purchase = (public.product_reviews.is_verified_purchase OR EXCLUDED.is_verified_purchase),
        status = 'approved'
  RETURNING * INTO v_review;

  RETURN v_review;
END;
$$;

-- Function EXECUTE grants
GRANT EXECUTE ON FUNCTION public.calculate_checkout_summary(JSONB, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.place_customer_order(JSONB, JSONB, JSONB, TEXT, public.payment_method_enum, TEXT, TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.track_order_status(TEXT, TEXT) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ensure_customer_profile(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.request_order_cancellation(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_product_review(UUID, INT, TEXT, TEXT) TO authenticated;
