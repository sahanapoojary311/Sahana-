-- ============================================================================
-- VISTORA — UPDATE REALISTIC EDITORIAL PRODUCT PHOTOGRAPHY (12 SKINCARE ITEMS)
-- ============================================================================
-- Updates primary product_images rows for the 12 Skincare products generated
-- with editorial studio photography (served from /images/products/*.jpg).
-- Safe & idempotent: re-running updates these 12 slugs to their local .jpg path.
-- Run in Supabase Dashboard -> SQL Editor AFTER pushing client/public/images/products/*.jpg.
-- ============================================================================

WITH new_photos (slug, image_url, storage_path, alt_text) AS (
  VALUES
    (
      'niacinamide-10-zinc-clarifying-serum',
      '/images/products/niacinamide-10-zinc-clarifying-serum.jpg',
      'public/images/products/niacinamide-10-zinc-clarifying-serum.jpg',
      'Lumiere Pure 10% Niacinamide + Zinc Clarifying Serum studio bottle'
    ),
    (
      'vitamin-c-15-ferulic-radiance-serum',
      '/images/products/vitamin-c-15-ferulic-radiance-serum.jpg',
      'public/images/products/vitamin-c-15-ferulic-radiance-serum.jpg',
      'Lumiere Pure 15% Vitamin C + Ferulic Radiance Serum amber dropper bottle'
    ),
    (
      'aloe-hyaluronic-oil-free-gel-cream',
      '/images/products/aloe-hyaluronic-oil-free-gel-cream.jpg',
      'public/images/products/aloe-hyaluronic-oil-free-gel-cream.jpg',
      'Veda Botanics Aloe & Hyaluronic Oil-Free Gel Cream frosted jar'
    ),
    (
      'heartleaf-77-soothing-barrier-toner',
      '/images/products/heartleaf-77-soothing-barrier-toner.jpg',
      'public/images/products/heartleaf-77-soothing-barrier-toner.jpg',
      'Kora Minimal Heartleaf 77% Soothing Barrier Toner bottle'
    ),
    (
      'camellia-melting-cleansing-balm',
      '/images/products/camellia-melting-cleansing-balm.jpg',
      'public/images/products/camellia-melting-cleansing-balm.jpg',
      'Kora Minimal Camellia Melting Cleansing Balm ceramic jar'
    ),
    (
      'centella-micellar-cleansing-water',
      '/images/products/centella-micellar-cleansing-water.jpg',
      'public/images/products/centella-micellar-cleansing-water.jpg',
      'Lumiere Pure Centella Micellar Cleansing Water bottle'
    ),
    (
      'ceramide-squalane-barrier-cream',
      '/images/products/ceramide-squalane-barrier-cream.jpg',
      'public/images/products/ceramide-squalane-barrier-cream.jpg',
      'Lumiere Pure Ceramide + Squalane Barrier Cream frosted jar'
    ),
    (
      'invisible-dew-spf-50-fluid-sunscreen',
      '/images/products/invisible-dew-spf-50-fluid-sunscreen.jpg',
      'public/images/products/invisible-dew-spf-50-fluid-sunscreen.jpg',
      'Lumiere Pure Invisible Dew SPF 50 Fluid Sunscreen bottle'
    ),
    (
      'kannauj-rosewater-pha-mist-toner',
      '/images/products/kannauj-rosewater-pha-mist-toner.jpg',
      'public/images/products/kannauj-rosewater-pha-mist-toner.jpg',
      'Veda Botanics Kannauj Rosewater & PHA Mist Toner bottle'
    ),
    (
      'kaolin-saffron-glow-clay-mask',
      '/images/products/kaolin-saffron-glow-clay-mask.jpg',
      'public/images/products/kaolin-saffron-glow-clay-mask.jpg',
      'Veda Botanics Kaolin & Saffron Glow Clay Mask frosted jar'
    ),
    (
      'matte-shield-spf-50-mineral-gel-sunscreen',
      '/images/products/matte-shield-spf-50-mineral-gel-sunscreen.jpg',
      'public/images/products/matte-shield-spf-50-mineral-gel-sunscreen.jpg',
      'Kora Minimal Matte Shield SPF 50 Mineral Gel Sunscreen tube'
    ),
    (
      'oat-amino-acid-soothing-face-wash',
      '/images/products/oat-amino-acid-soothing-face-wash.jpg',
      'public/images/products/oat-amino-acid-soothing-face-wash.jpg',
      'Kora Minimal Oat Amino Acid Soothing Face Wash cleanser tube'
    )
)
UPDATE public.product_images pi
SET
  image_url = np.image_url,
  storage_path = np.storage_path,
  alt_text = np.alt_text
FROM new_photos np
JOIN public.products p ON p.slug = np.slug
WHERE pi.product_id = p.id
  AND pi.is_primary = TRUE;
