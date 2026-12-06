-- VISTORA Phase 1 Reference Seed Data
-- Seeds confirmed categories, proposed subcategories, RBAC roles/permissions, and unconfigured settings placeholder.
-- Does NOT fabricate GSTIN, shipping fees, products, or fake customer reviews.

-- 1. Confirmed Main Categories (6)
INSERT INTO public.categories (name, slug, icon_name, display_order, is_active) VALUES
  ('Skincare', 'skincare', 'droplets', 1, TRUE),
  ('Makeup and Cosmetics', 'makeup-and-cosmetics', 'sparkles', 2, TRUE),
  ('Haircare', 'haircare', 'flower-2', 3, TRUE),
  ('Body Care', 'body-care', 'heart-handshake', 4, TRUE),
  ('Perfumes and Fragrances', 'perfumes-and-fragrances', 'spray-can', 5, TRUE),
  ('Beauty Accessories', 'beauty-accessories', 'brush', 6, TRUE)
ON CONFLICT (slug) DO NOTHING;

-- 2. Proposed Subcategories (from PROJECT_OVERVIEW.md §4.2)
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

-- 3. System Roles
INSERT INTO public.roles (slug, name, description, is_system) VALUES
  ('super_admin', 'Super Admin', 'Full administrative control over all VISTORA modules', TRUE),
  ('order_manager', 'Order Manager', 'Process customer orders, cancellations, and returns', TRUE),
  ('product_manager', 'Product Manager', 'Manage products, brands, categories, and variations', TRUE),
  ('inventory_manager', 'Inventory Manager', 'Manage stock levels, thresholds, and adjustments', TRUE),
  ('customer_support', 'Customer Support Staff', 'Handle customer support inquiries and order status lookups', TRUE),
  ('delivery_manager', 'Delivery Manager', 'Coordinate dispatch, shipments, and tracking updates', TRUE),
  ('accountant_finance', 'Accountant / Finance Staff', 'Manage payments, refunds, GST invoices, and financial reports', TRUE),
  ('marketing_manager', 'Marketing Manager', 'Manage coupons, banners, featured flags, and content pages', TRUE)
ON CONFLICT (slug) DO NOTHING;

-- 4. Empty Business Settings Row (values left NULL until owner configures real GST/shipping/legal details)
INSERT INTO public.business_settings (id, store_name, tagline, currency, cod_enabled, invoice_prefix)
VALUES (1, 'VISTORA', 'Beauty, Confidence & You', 'INR', FALSE, 'VIS')
ON CONFLICT (id) DO NOTHING;
