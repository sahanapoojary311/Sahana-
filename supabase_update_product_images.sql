-- ============================================================================
-- VISTORA — UPDATE REALISTIC EDITORIAL PRODUCT PHOTOGRAPHY (17 ITEMS)
-- ============================================================================
-- Updates primary product_images rows for all 17 products currently
-- saved with 3:4 editorial studio photography (/images/products/*.jpg).
-- Safe & idempotent: re-running updates these 17 slugs cleanly.
-- Run in Supabase Dashboard -> SQL Editor AFTER pushing client/public/images/products/*.jpg.
-- ============================================================================

WITH new_photos (slug, image_url, storage_path, alt_text) AS (
  VALUES
    (
      'aloe-hyaluronic-oil-free-gel-cream',
      '/images/products/aloe-hyaluronic-oil-free-gel-cream.jpg',
      'public/images/products/aloe-hyaluronic-oil-free-gel-cream.jpg',
      'Veda Botanics Aloe & Hyaluronic Oil-Free Gel Cream editorial studio photo'
    ),
    (
      'arabica-coffee-brown-sugar-polishing-scrub',
      '/images/products/arabica-coffee-brown-sugar-polishing-scrub.jpg',
      'public/images/products/arabica-coffee-brown-sugar-polishing-scrub.jpg',
      'Sora Body Atelier Arabica Coffee & Brown Sugar Polishing Scrub editorial studio photo'
    ),
    (
      'argan-oat-milk-moisture-shampoo',
      '/images/products/argan-oat-milk-moisture-shampoo.jpg',
      'public/images/products/argan-oat-milk-moisture-shampoo.jpg',
      'Silk & Root Argan & Oat Milk Moisture Shampoo editorial studio photo'
    ),
    (
      'bhringraj-rosemary-gentle-scalp-shampoo',
      '/images/products/bhringraj-rosemary-gentle-scalp-shampoo.jpg',
      'public/images/products/bhringraj-rosemary-gentle-scalp-shampoo.jpg',
      'Silk & Root Bhringraj & Rosemary Gentle Scalp Shampoo editorial studio photo'
    ),
    (
      'camellia-melting-cleansing-balm',
      '/images/products/camellia-melting-cleansing-balm.jpg',
      'public/images/products/camellia-melting-cleansing-balm.jpg',
      'Kora Minimal Camellia Melting Cleansing Balm editorial studio photo'
    ),
    (
      'centella-micellar-cleansing-water',
      '/images/products/centella-micellar-cleansing-water.jpg',
      'public/images/products/centella-micellar-cleansing-water.jpg',
      'Lumiere Pure Centella Micellar Cleansing Water editorial studio photo'
    ),
    (
      'ceramide-squalane-barrier-cream',
      '/images/products/ceramide-squalane-barrier-cream.jpg',
      'public/images/products/ceramide-squalane-barrier-cream.jpg',
      'Lumiere Pure Ceramide + Squalane Barrier Cream editorial studio photo'
    ),
    (
      'heartleaf-77-soothing-barrier-toner',
      '/images/products/heartleaf-77-soothing-barrier-toner.jpg',
      'public/images/products/heartleaf-77-soothing-barrier-toner.jpg',
      'Kora Minimal Heartleaf 77% Soothing Barrier Toner editorial studio photo'
    ),
    (
      'invisible-dew-spf-50-fluid-sunscreen',
      '/images/products/invisible-dew-spf-50-fluid-sunscreen.jpg',
      'public/images/products/invisible-dew-spf-50-fluid-sunscreen.jpg',
      'Lumiere Pure Invisible Dew SPF 50 PA++++ Fluid Sunscreen editorial studio photo'
    ),
    (
      'kannauj-rosewater-pha-mist-toner',
      '/images/products/kannauj-rosewater-pha-mist-toner.jpg',
      'public/images/products/kannauj-rosewater-pha-mist-toner.jpg',
      'Veda Botanics Kannauj Rosewater & PHA Mist Toner editorial studio photo'
    ),
    (
      'kaolin-saffron-glow-clay-mask',
      '/images/products/kaolin-saffron-glow-clay-mask.jpg',
      'public/images/products/kaolin-saffron-glow-clay-mask.jpg',
      'Veda Botanics Kaolin & Saffron Glow Clay Mask editorial studio photo'
    ),
    (
      'matte-shield-spf-50-mineral-gel-sunscreen',
      '/images/products/matte-shield-spf-50-mineral-gel-sunscreen.jpg',
      'public/images/products/matte-shield-spf-50-mineral-gel-sunscreen.jpg',
      'Kora Minimal Matte Shield SPF 50 Mineral Gel Sunscreen editorial studio photo'
    ),
    (
      'niacinamide-10-zinc-clarifying-serum',
      '/images/products/niacinamide-10-zinc-clarifying-serum.jpg',
      'public/images/products/niacinamide-10-zinc-clarifying-serum.jpg',
      'Lumiere Pure 10% Niacinamide + Zinc Clarifying Serum editorial studio photo'
    ),
    (
      'niacinamide-5-kojic-even-tone-body-lotion',
      '/images/products/niacinamide-5-kojic-even-tone-body-lotion.jpg',
      'public/images/products/niacinamide-5-kojic-even-tone-body-lotion.jpg',
      'Sora Body Atelier 5% Niacinamide + Kojic Even-Tone Body Lotion editorial studio photo'
    ),
    (
      'oat-amino-acid-soothing-face-wash',
      '/images/products/oat-amino-acid-soothing-face-wash.jpg',
      'public/images/products/oat-amino-acid-soothing-face-wash.jpg',
      'Kora Minimal Oat Amino Acid Soothing Face Wash editorial studio photo'
    ),
    (
      'tulsi-neem-purifying-gel-face-wash',
      '/images/products/tulsi-neem-purifying-gel-face-wash.jpg',
      'public/images/products/tulsi-neem-purifying-gel-face-wash.jpg',
      'Veda Botanics Tulsi & Neem Purifying Gel Face Wash editorial studio photo'
    ),
    (
      'vitamin-c-15-ferulic-radiance-serum',
      '/images/products/vitamin-c-15-ferulic-radiance-serum.jpg',
      'public/images/products/vitamin-c-15-ferulic-radiance-serum.jpg',
      'Lumiere Pure 15% Vitamin C + Ferulic Radiance Serum editorial studio photo'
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
