-- ============================================================================
-- VISTORA E-COMMERCE PLATFORM — CATALOG SEED SCRIPT (BRANDS, 50 PRODUCTS, VARIANTS & STOCK)
-- ============================================================================
-- File:    supabase_seed_catalog.sql
-- Purpose: Populates multi-brand beauty products across ALL 6 confirmed categories
--          and ALL 33 subcategories seeded in database_setup.sql Section 25.1,
--          along with variants (shades/sizes) and initial inventory + ledger entries.
--
-- Notes:
--   - Idempotent: safe to re-run without duplicating brands, products, variants, or stock.
--   - Does NOT insert fabricated reviews, ratings, GST rates, or fake image URLs.
--   - Upload product photography via Admin Panel (/admin/products -> Images tab).
--
-- Execution:
--   Run in Supabase Dashboard -> SQL Editor -> New Query AFTER database_setup.sql.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. SEED PARTNER BEAUTY BRANDS (8)
-- ----------------------------------------------------------------------------
INSERT INTO public.brands (name, slug, description, country_of_origin, is_active, is_archived) VALUES
  ('Veda Botanics', 'veda-botanics', 'Plant-powered daily skincare and haircare essentials crafted for Indian weather.', 'India', TRUE, FALSE),
  ('Lumiere Pure', 'lumiere-pure', 'Ingredient-focused serums, sunscreens, and barrier-support skincare.', 'India', TRUE, FALSE),
  ('Velvet Rose Cosmetics', 'velvet-rose-cosmetics', 'Richly pigmented lipsticks, cheek tints, and complexion essentials.', 'India', TRUE, FALSE),
  ('Silk & Root', 'silk-and-root', 'Nourishing botanical hair oils, shampoos, and repair masks.', 'India', TRUE, FALSE),
  ('Sora Body Atelier', 'sora-body-atelier', 'Whipped body butters, gentle cleansers, and exfoliating body care.', 'India', TRUE, FALSE),
  ('Maison Noa', 'maison-noa', 'Fine eau de parfum and everyday aromatic mists.', 'France', TRUE, FALSE),
  ('Aura Pro Tools', 'aura-pro-tools', 'Cruelty-free makeup brushes, sponges, and facial care tools.', 'India', TRUE, FALSE),
  ('Kora Minimal', 'kora-minimal', 'Gentle, fragrance-free formulas for sensitive and balanced skin.', 'South Korea', TRUE, FALSE)
ON CONFLICT (slug) DO NOTHING;


-- ----------------------------------------------------------------------------
-- 2. SEED 50 PRODUCTS ACROSS ALL 6 CATEGORIES & 33 SUBCATEGORIES
-- ----------------------------------------------------------------------------
WITH catalog_seed (
  brand_slug, category_slug, subcategory_slug, name, slug, sku,
  short_description, description, skin_types, concerns, specifications,
  mrp, selling_price, has_variants, is_featured, is_best_seller, is_new_arrival, initial_stock
) AS (
  VALUES
  -- === SKINCARE (12 products across 7 subcategories) ===
  ('veda-botanics', 'skincare', 'face-wash', 'Tulsi & Neem Purifying Gel Face Wash', 'tulsi-neem-purifying-gel-face-wash', 'VIS-SKN-FW-001',
   'Gentle foaming gel cleanser for daily oil and impurity removal.',
   'Formulated with tulsi extract, neem leaf water, and glycerin to cleanse excess sebum without stripping natural moisture.',
   ARRAY['oily', 'combination', 'acne-prone'], ARRAY['Oil Control & Pores', 'Blemishes & Breakouts'],
   '{"volume": "100 ml", "formulation": "Gel", "shelf_life": "24 months"}'::JSONB,
   349.00, 299.00, FALSE, FALSE, TRUE, FALSE, 40),

  ('kora-minimal', 'skincare', 'face-wash', 'Oat Amino Acid Soothing Face Wash', 'oat-amino-acid-soothing-face-wash', 'VIS-SKN-FW-002',
   'pH-balanced low-foam face wash for dry and sensitive skin.',
   'Fragrance-free amino acid cleanser enriched with colloidal oat to leave skin soft and comfortable after rinsing.',
   ARRAY['dry', 'sensitive', 'normal'], ARRAY['Redness & Sensitivity', 'Hydration & Dryness'],
   '{"volume": "120 ml", "formulation": "Cream Gel", "fragrance_free": "Yes"}'::JSONB,
   499.00, 425.00, FALSE, TRUE, FALSE, FALSE, 32),

  ('kora-minimal', 'skincare', 'cleansers', 'Camellia Melting Cleansing Balm', 'camellia-melting-cleansing-balm', 'VIS-SKN-CL-003',
   'Oil-to-milk balm that dissolves sunscreen and long-wear makeup.',
   'Silky balm enriched with camellia seed oil and vitamin E that emulsifies cleanly with lukewarm water.',
   ARRAY['dry', 'normal', 'combination', 'sensitive'], ARRAY['Hydration & Dryness'],
   '{"weight": "80 g", "formulation": "Balm", "step": "First Cleanse"}'::JSONB,
   899.00, 749.00, FALSE, TRUE, FALSE, TRUE, 25),

  ('lumiere-pure', 'skincare', 'cleansers', 'Centella Micellar Cleansing Water', 'centella-micellar-cleansing-water', 'VIS-SKN-CL-004',
   'No-rinse micellar cleanser with centella asiatica extract.',
   'Removes daily grime and light makeup gently while supporting skin comfort.',
   ARRAY['sensitive', 'normal', 'combination'], ARRAY['Redness & Sensitivity'],
   '{"volume": "200 ml", "formulation": "Water"}'::JSONB,
   449.00, 379.00, FALSE, FALSE, FALSE, FALSE, 35),

  ('lumiere-pure', 'skincare', 'moisturizers', 'Ceramide + Squalane Barrier Cream', 'ceramide-squalane-barrier-cream', 'VIS-SKN-MO-005',
   'Rich daily moisturizer with ceramides and plant squalane.',
   'Cushioning moisturizer designed to lock in hydration and support the moisture barrier day and night.',
   ARRAY['dry', 'sensitive', 'normal'], ARRAY['Hydration & Dryness', 'Redness & Sensitivity'],
   '{"weight": "50 g", "formulation": "Rich Cream"}'::JSONB,
   799.00, 679.00, TRUE, TRUE, TRUE, FALSE, 30),

  ('veda-botanics', 'skincare', 'moisturizers', 'Aloe & Hyaluronic Oil-Free Gel Cream', 'aloe-hyaluronic-oil-free-gel-cream', 'VIS-SKN-MO-006',
   'Featherlight water-gel moisturizer for humid climates.',
   'Fast-absorbing gel cream with hyaluronic acid and organic aloe juice for shine-free hydration.',
   ARRAY['oily', 'combination', 'acne-prone'], ARRAY['Hydration & Dryness', 'Oil Control & Pores'],
   '{"weight": "50 g", "formulation": "Water Gel"}'::JSONB,
   549.00, 449.00, FALSE, FALSE, TRUE, FALSE, 45),

  ('lumiere-pure', 'skincare', 'face-serums', '10% Niacinamide + Zinc Clarifying Serum', 'niacinamide-10-zinc-clarifying-serum', 'VIS-SKN-SR-007',
   'Lightweight serum to balance visible oiliness and refine texture.',
   'Daily water-based serum pairing 10% niacinamide with zinc PCA for clearer-looking, balanced skin.',
   ARRAY['oily', 'combination', 'acne-prone'], ARRAY['Oil Control & Pores', 'Blemishes & Breakouts', 'Dullness & Uneven Tone'],
   '{"volume": "30 ml", "key_active": "10% Niacinamide"}'::JSONB,
   699.00, 599.00, TRUE, TRUE, TRUE, FALSE, 50),

  ('lumiere-pure', 'skincare', 'face-serums', '15% Vitamin C + Ferulic Radiance Serum', 'vitamin-c-15-ferulic-radiance-serum', 'VIS-SKN-SR-008',
   'Morning antioxidant serum for brighter, even-toned skin.',
   'Stabilized ethyl ascorbic acid with ferulic acid and vitamin E to boost daily radiance.',
   ARRAY['normal', 'dry', 'combination'], ARRAY['Dullness & Uneven Tone'],
   '{"volume": "30 ml", "key_active": "15% Vitamin C"}'::JSONB,
   999.00, 849.00, FALSE, TRUE, TRUE, TRUE, 35),

  ('lumiere-pure', 'skincare', 'sunscreens', 'Invisible Dew SPF 50 PA++++ Fluid Sunscreen', 'invisible-dew-spf-50-fluid-sunscreen', 'VIS-SKN-SS-009',
   'Zero-white-cast broad-spectrum fluid sunscreen.',
   'Weightless UV protection enriched with hyaluronic acid and panthenol for comfortable everyday wear under makeup.',
   ARRAY['normal', 'dry', 'combination', 'sensitive'], ARRAY['Sun Protection', 'Hydration & Dryness'],
   '{"volume": "50 ml", "spf": "SPF 50 PA++++", "finish": "Natural Dew"}'::JSONB,
   649.00, 549.00, FALSE, TRUE, TRUE, FALSE, 60),

  ('kora-minimal', 'skincare', 'sunscreens', 'Matte Shield SPF 50 Mineral Gel Sunscreen', 'matte-shield-spf-50-mineral-gel-sunscreen', 'VIS-SKN-SS-010',
   'Velvet-matte sunscreen tailored for oily and combination skin.',
   'Non-comedogenic sun gel that sets quickly to a soft matte finish without greasy residue.',
   ARRAY['oily', 'combination', 'acne-prone'], ARRAY['Sun Protection', 'Oil Control & Pores'],
   '{"volume": "50 g", "spf": "SPF 50 PA+++", "finish": "Soft Matte"}'::JSONB,
   699.00, 589.00, FALSE, FALSE, FALSE, TRUE, 40),

  ('veda-botanics', 'skincare', 'toners', 'Kannauj Rosewater & PHA Mist Toner', 'kannauj-rosewater-pha-mist-toner', 'VIS-SKN-TN-011',
   'Alcohol-free hydrating mist toner with gentle PHA.',
   'Steam-distilled rose hydrosol paired with 2% gluconolactone to refresh and lightly smooth skin.',
   ARRAY['normal', 'dry', 'combination', 'sensitive'], ARRAY['Hydration & Dryness', 'Dullness & Uneven Tone'],
   '{"volume": "100 ml", "alcohol_free": "Yes"}'::JSONB,
   449.00, 369.00, FALSE, FALSE, FALSE, FALSE, 30),

  ('veda-botanics', 'skincare', 'face-masks', 'Kaolin & Saffron Glow Clay Mask', 'kaolin-saffron-glow-clay-mask', 'VIS-SKN-FM-012',
   'Creamy non-drying clay mask for weekly pore care.',
   'French pink and white kaolin clay blended with saffron extract and sweet almond oil.',
   ARRAY['normal', 'oily', 'combination'], ARRAY['Oil Control & Pores', 'Dullness & Uneven Tone'],
   '{"weight": "75 g", "usage": "1-2 times weekly"}'::JSONB,
   599.00, 499.00, FALSE, FALSE, FALSE, TRUE, 28),

  -- === MAKEUP AND COSMETICS (12 products across 8 subcategories) ===
  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'lipsticks', 'Velvet Matte Crème Lipstick', 'velvet-matte-creme-lipstick', 'VIS-MKP-LP-013',
   'One-stroke satin-matte lipstick infused with jojoba oil.',
   'Weightless, buildable lip colour engineered for Indian skin undertones without drying out lips.',
   ARRAY['normal', 'dry', 'combination'], ARRAY['Hydration & Dryness'],
   '{"weight": "4.2 g", "finish": "Soft Matte"}'::JSONB,
   699.00, 599.00, TRUE, TRUE, TRUE, FALSE, 60),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'lipsticks', 'Sheer Moisture Lip Crayon', 'sheer-moisture-lip-crayon', 'VIS-MKP-LP-014',
   'Retractable hydrating tint crayon with shea butter.',
   'Effortless everyday lip tint offering soft colour and comfortable balm-like wear.',
   ARRAY['dry', 'normal', 'sensitive'], ARRAY['Hydration & Dryness'],
   '{"weight": "2.8 g", "finish": "Satin Balm"}'::JSONB,
   499.00, 399.00, TRUE, FALSE, FALSE, TRUE, 45),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'lip-gloss', 'Glass Peptide Lip Glaze', 'glass-peptide-lip-glaze', 'VIS-MKP-LG-015',
   'Non-sticky cushioned lip gloss with squalane.',
   'High-shine tinted gloss that leaves lips visibly plump and conditioned.',
   ARRAY['dry', 'normal'], ARRAY['Hydration & Dryness'],
   '{"volume": "6 ml", "finish": "High Shine"}'::JSONB,
   549.00, 469.00, TRUE, TRUE, FALSE, TRUE, 40),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'foundation', 'Second-Skin Luminous Serum Foundation', 'second-skin-luminous-serum-foundation', 'VIS-MKP-FN-016',
   'Medium buildable coverage foundation with skin-like finish.',
   'Breathable liquid foundation enriched with niacinamide across warm, neutral, and golden Indian undertones.',
   ARRAY['normal', 'dry', 'combination'], ARRAY['Dullness & Uneven Tone'],
   '{"volume": "30 ml", "coverage": "Medium Buildable", "finish": "Natural Satin"}'::JSONB,
   1299.00, 1099.00, TRUE, TRUE, TRUE, FALSE, 45),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'foundation', 'Soft-Blur Matte Skin Tint', 'soft-blur-matte-skin-tint', 'VIS-MKP-FN-017',
   'Light-to-medium oil-balancing complexion tint.',
   'Humidity-resistant skin tint that evens skin tone with a breathable soft-matte finish.',
   ARRAY['oily', 'combination'], ARRAY['Oil Control & Pores'],
   '{"volume": "30 ml", "coverage": "Light-Medium", "finish": "Soft Matte"}'::JSONB,
   899.00, 749.00, TRUE, FALSE, FALSE, FALSE, 35),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'concealer', 'Crease-Proof Brightening Liquid Concealer', 'crease-proof-brightening-liquid-concealer', 'VIS-MKP-CN-018',
   'Flexible high-coverage concealer for under-eyes and blemishes.',
   'Lightweight formula infused with caffeine and vitamin E to brighten without settling into fine lines.',
   ARRAY['normal', 'dry', 'oily', 'combination'], ARRAY['Dullness & Uneven Tone'],
   '{"volume": "6.5 ml", "finish": "Natural"}'::JSONB,
   649.00, 549.00, TRUE, FALSE, TRUE, FALSE, 40),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'compact-powder', 'Silk Veil Oil-Control Compact Powder', 'silk-veil-oil-control-compact-powder', 'VIS-MKP-CP-019',
   'Micro-milled pressed powder for soft-focus setting.',
   'Talc-free setting compact with rice starch to minimize mid-day shine without cakiness.',
   ARRAY['oily', 'combination', 'normal'], ARRAY['Oil Control & Pores'],
   '{"weight": "9 g", "mirror_included": "Yes"}'::JSONB,
   599.00, 499.00, TRUE, FALSE, FALSE, FALSE, 35),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'blush', 'Petal Cloud Cream-to-Powder Blush', 'petal-cloud-cream-to-powder-blush', 'VIS-MKP-BL-020',
   'Buildable velvet cheek tint with a soft-focus finish.',
   'Finger- or brush-friendly blush that melts seamlessly onto bare skin or foundation.',
   ARRAY['normal', 'dry', 'combination', 'oily'], ARRAY['Dullness & Uneven Tone'],
   '{"weight": "5 g", "finish": "Velvet Flush"}'::JSONB,
   649.00, 529.00, TRUE, TRUE, FALSE, TRUE, 42),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'eyeliner', 'Precision Waterproof Ink Eyeliner', 'precision-waterproof-ink-eyeliner', 'VIS-MKP-EL-021',
   'Intense matte black brush-tip liquid liner.',
   'Smudge-resistant, fast-drying formula for sharp wings or tightlining.',
   ARRAY['normal', 'oily', 'combination'], ARRAY[]::TEXT[],
   '{"volume": "1.2 ml", "shade": "Carbon Black", "waterproof": "Yes"}'::JSONB,
   449.00, 379.00, FALSE, FALSE, TRUE, FALSE, 50),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'eyeliner', 'Smudge-Proof Kohl Kajal Pencil', 'smudge-proof-kohl-kajal-pencil', 'VIS-MKP-EL-022',
   'Creamy botanical kajal safe for waterline wear.',
   'Enriched with castor oil and vitamin E for smooth one-glide pigment.',
   ARRAY['sensitive', 'normal', 'dry'], ARRAY[]::TEXT[],
   '{"weight": "0.35 g", "shade": "Deep Kohl"}'::JSONB,
   299.00, 249.00, FALSE, FALSE, FALSE, FALSE, 60),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'mascara', 'Lash Lift Tubing Volumizing Mascara', 'lash-lift-tubing-volumizing-mascara', 'VIS-MKP-MS-023',
   'Flake-free tubing mascara that rinses off with warm water.',
   'Lifts, separates, and lengthens lashes with zero panda-eye smudging in humid weather.',
   ARRAY['sensitive', 'normal', 'oily'], ARRAY[]::TEXT[],
   '{"volume": "8 ml", "removal": "Warm water tubing"}'::JSONB,
   699.00, 579.00, FALSE, TRUE, TRUE, TRUE, 38),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'blush', 'Rose Quartz Liquid Cheek & Lip Tint', 'rose-quartz-liquid-cheek-lip-tint', 'VIS-MKP-BL-024',
   'Dewy multi-use watercolor tint for cheeks and lips.',
   'Lightweight botanical stain providing a natural flush.',
   ARRAY['normal', 'dry', 'combination'], ARRAY['Dullness & Uneven Tone'],
   '{"volume": "10 ml", "finish": "Dewy Tint"}'::JSONB,
   549.00, 449.00, TRUE, FALSE, FALSE, TRUE, 34),

  -- === HAIRCARE (8 products across 5 subcategories) ===
  ('silk-and-root', 'haircare', 'shampoo', 'Bhringraj & Rosemary Gentle Scalp Shampoo', 'bhringraj-rosemary-gentle-scalp-shampoo', 'VIS-HAR-SH-025',
   'Sulfate-free clarifying shampoo for balanced scalp care.',
   'Gently removes product buildup and excess oil while supporting fuller-looking hair.',
   ARRAY['normal', 'oily', 'combination'], ARRAY['Oil Control & Pores'],
   '{"volume": "250 ml", "sulfate_free": "Yes"}'::JSONB,
   549.00, 469.00, FALSE, TRUE, TRUE, FALSE, 40),

  ('silk-and-root', 'haircare', 'shampoo', 'Argan & Oat Milk Moisture Shampoo', 'argan-oat-milk-moisture-shampoo', 'VIS-HAR-SH-026',
   'Nourishing cream shampoo for dry, frizzy, or colour-treated hair.',
   'Replenishes softness and shine without heavy silicones.',
   ARRAY['dry', 'sensitive'], ARRAY['Hydration & Dryness'],
   '{"volume": "250 ml", "sulfate_free": "Yes"}'::JSONB,
   599.00, 499.00, FALSE, FALSE, FALSE, FALSE, 30),

  ('silk-and-root', 'haircare', 'conditioner', 'Moroccan Argan & Keratin Smooth Conditioner', 'moroccan-argan-keratin-smooth-conditioner', 'VIS-HAR-CD-027',
   'Detangling daily conditioner for frizz control and softness.',
   'Smooths hair cuticles with cold-pressed argan oil and plant keratin.',
   ARRAY['dry', 'normal', 'combination'], ARRAY['Hydration & Dryness'],
   '{"volume": "250 ml", "paraben_free": "Yes"}'::JSONB,
   579.00, 489.00, FALSE, FALSE, TRUE, FALSE, 36),

  ('silk-and-root', 'haircare', 'hair-oil', 'Cold-Pressed Amla, Hibiscus & Rosemary Hair Oil', 'amla-hibiscus-rosemary-hair-oil', 'VIS-HAR-HO-028',
   'Traditional pre-wash botanical scalp and length oil.',
   'Infused in cold-pressed sesame and coconut oils for weekly scalp massage rituals.',
   ARRAY['dry', 'normal', 'combination'], ARRAY['Hydration & Dryness'],
   '{"volume": "150 ml", "extraction": "Cold-Pressed"}'::JSONB,
   649.00, 549.00, FALSE, TRUE, TRUE, FALSE, 44),

  ('silk-and-root', 'haircare', 'hair-oil', 'Light Jojoba & Rosehip Hair & Scalp Elixir', 'light-jojoba-rosehip-hair-elixir', 'VIS-HAR-HO-029',
   'Fast-absorbing lightweight oil for fine hair.',
   'Nourishes dry ends without weighing down fine strands.',
   ARRAY['oily', 'normal'], ARRAY[]::TEXT[],
   '{"volume": "100 ml", "texture": "Lightweight"}'::JSONB,
   699.00, 599.00, FALSE, FALSE, FALSE, TRUE, 25),

  ('silk-and-root', 'haircare', 'hair-masks', 'Shea & Rice Water Deep Repair Hair Mask', 'shea-rice-water-deep-repair-hair-mask', 'VIS-HAR-HM-030',
   'Intensive weekly conditioning mask for dry or heat-styled hair.',
   'Fermented rice water proteins and raw shea butter restore bounce and manageability.',
   ARRAY['dry', 'normal'], ARRAY['Hydration & Dryness'],
   '{"weight": "200 g", "usage": "Once a week"}'::JSONB,
   749.00, 629.00, FALSE, TRUE, FALSE, FALSE, 28),

  ('silk-and-root', 'haircare', 'hair-serums', 'Silk Shine Frizz-Control Hair Serum', 'silk-shine-frizz-control-hair-serum', 'VIS-HAR-HS-031',
   'Heat-protecting shine serum for smooth, flyaway-free styling.',
   'Enriched with camellia oil and vitamin E to tame humidity frizz.',
   ARRAY['dry', 'normal', 'combination'], ARRAY[]::TEXT[],
   '{"volume": "50 ml", "finish": "Weightless Gloss"}'::JSONB,
   499.00, 419.00, FALSE, FALSE, TRUE, FALSE, 42),

  ('veda-botanics', 'haircare', 'conditioner', 'Tea Tree & Mint Balancing Conditioner', 'tea-tree-mint-balancing-conditioner', 'VIS-HAR-CD-032',
   'Cooling lightweight conditioner for oily roots and dry tips.',
   'Leaves hair airy, clean, and lightly scented with peppermint.',
   ARRAY['oily', 'combination'], ARRAY[]::TEXT[],
   '{"volume": "200 ml"}'::JSONB,
   479.00, 399.00, FALSE, FALSE, FALSE, TRUE, 24),

  -- === BODY CARE (6 products across 5 subcategories) ===
  ('sora-body-atelier', 'body-care', 'body-lotion', 'Ceramide & Almond Milk Daily Body Lotion', 'ceramide-almond-milk-daily-body-lotion', 'VIS-BDY-BL-033',
   '24-hour non-greasy moisturizing body lotion.',
   'Softly absorbs into damp skin to keep arms and legs supple all day.',
   ARRAY['dry', 'normal', 'sensitive'], ARRAY['Hydration & Dryness'],
   '{"volume": "300 ml", "pump_bottle": "Yes"}'::JSONB,
   499.00, 425.00, FALSE, TRUE, TRUE, FALSE, 45),

  ('sora-body-atelier', 'body-care', 'body-wash', 'French Lavender & Chamomile Relaxing Body Wash', 'lavender-chamomile-relaxing-body-wash', 'VIS-BDY-BW-034',
   'Soap-free conditioning shower gel for gentle daily cleansing.',
   'Creates a creamy lather that cleanses without leaving skin tight.',
   ARRAY['normal', 'dry', 'sensitive'], ARRAY['Redness & Sensitivity'],
   '{"volume": "300 ml", "sulfate_free": "Yes"}'::JSONB,
   449.00, 379.00, FALSE, FALSE, TRUE, FALSE, 50),

  ('sora-body-atelier', 'body-care', 'body-scrubs', 'Arabica Coffee & Brown Sugar Polishing Scrub', 'arabica-coffee-brown-sugar-polishing-scrub', 'VIS-BDY-BS-035',
   'Exfoliating body polish infused with sweet almond oil.',
   'Buffs away dry surface dullness to reveal smoother-feeling skin.',
   ARRAY['normal', 'combination', 'dry'], ARRAY['Dullness & Uneven Tone'],
   '{"weight": "200 g", "exfoliant": "Fine Sugar & Coffee"}'::JSONB,
   599.00, 499.00, FALSE, TRUE, FALSE, TRUE, 30),

  ('sora-body-atelier', 'body-care', 'hand-cream', 'Rose & Shea Velvet Hand & Nail Cream', 'rose-shea-velvet-hand-nail-cream', 'VIS-BDY-HC-036',
   'Pocket-friendly fast-absorbing hand cream.',
   'Softens dry knuckles and cuticles with 15% shea butter and rosehip oil.',
   ARRAY['dry', 'normal', 'sensitive'], ARRAY['Hydration & Dryness'],
   '{"weight": "50 g", "travel_friendly": "Yes"}'::JSONB,
   299.00, 249.00, FALSE, FALSE, FALSE, FALSE, 55),

  ('sora-body-atelier', 'body-care', 'body-butter', 'Whipped Vanilla Bean & Kokum Body Butter', 'whipped-vanilla-bean-kokum-body-butter', 'VIS-BDY-BB-037',
   'Ultra-rich whipped body butter for very dry skin.',
   'Melts on skin contact with Indian kokum butter, cocoa butter, and warm vanilla.',
   ARRAY['dry', 'normal'], ARRAY['Hydration & Dryness'],
   '{"weight": "200 g", "texture": "Whipped Butter"}'::JSONB,
   699.00, 579.00, FALSE, TRUE, FALSE, FALSE, 32),

  ('veda-botanics', 'body-care', 'body-wash', 'Citrus Vetiver Refreshing Shower Gel', 'citrus-vetiver-refreshing-shower-gel', 'VIS-BDY-BW-038',
   'Energizing botanical body wash with vetiver and mandarin.',
   'Crisp aromatic cleanser ideal for morning routines and post-workout showers.',
   ARRAY['oily', 'normal', 'combination'], ARRAY[]::TEXT[],
   '{"volume": "250 ml"}'::JSONB,
   399.00, 329.00, FALSE, FALSE, FALSE, TRUE, 38),

  -- === PERFUMES AND FRAGRANCES (6 products across 4 subcategories) ===
  ('maison-noa', 'perfumes-and-fragrances', 'womens-fragrances', 'Blush Peony & White Musk Eau de Parfum', 'blush-peony-white-musk-edp', 'VIS-FRG-WF-039',
   'Romantic floral-musk fragrance with soft pear top notes.',
   'Crafted with peony petals, Bulgarian rose heart, and a warm white musk dry-down.',
   ARRAY['normal'], ARRAY[]::TEXT[],
   '{"concentration": "Eau de Parfum", "notes": "Pear, Peony, Rose, White Musk"}'::JSONB,
   2199.00, 1899.00, TRUE, TRUE, TRUE, FALSE, 30),

  ('maison-noa', 'perfumes-and-fragrances', 'womens-fragrances', 'Velvet Tuberose & Vanilla Eau de Parfum', 'velvet-tuberose-vanilla-edp', 'VIS-FRG-WF-040',
   'Warm evening floral with roasted Madagascar vanilla.',
   'Rich white floral bouquet balanced by amberwood and creamy vanilla.',
   ARRAY['normal'], ARRAY[]::TEXT[],
   '{"concentration": "Eau de Parfum", "notes": "Mandarin, Tuberose, Vanilla, Amber"}'::JSONB,
   2499.00, 2149.00, TRUE, FALSE, FALSE, TRUE, 22),

  ('maison-noa', 'perfumes-and-fragrances', 'mens-fragrances', 'Cedarwood & Bergamot Noir Eau de Parfum', 'cedarwood-bergamot-noir-edp', 'VIS-FRG-MF-041',
   'Crisp woody-citrus scent for day and evening wear.',
   'Opens with Calabrian bergamot and black pepper over a smooth cedarwood and vetiver base.',
   ARRAY['normal'], ARRAY[]::TEXT[],
   '{"concentration": "Eau de Parfum", "notes": "Bergamot, Pepper, Cedarwood, Vetiver"}'::JSONB,
   2299.00, 1949.00, TRUE, TRUE, TRUE, FALSE, 28),

  ('maison-noa', 'perfumes-and-fragrances', 'unisex-fragrances', 'Santal & Cardamom Reserve Eau de Parfum', 'santal-cardamom-reserve-edp', 'VIS-FRG-UF-042',
   'Spiced sandalwood signature scent for all genders.',
   'Creamy Mysore-inspired sandalwood layered with green cardamom, fig leaf, and iris.',
   ARRAY['normal'], ARRAY[]::TEXT[],
   '{"concentration": "Eau de Parfum", "notes": "Cardamom, Fig Leaf, Iris, Sandalwood"}'::JSONB,
   2699.00, 2299.00, TRUE, TRUE, FALSE, TRUE, 24),

  ('sora-body-atelier', 'perfumes-and-fragrances', 'body-mists', 'Peach Blossom & Honeydew Body Mist', 'peach-blossom-honeydew-body-mist', 'VIS-FRG-BM-043',
   'Refreshing everyday fruity-floral body mist.',
   'Light mist enriched with aloe water for layering after showers.',
   ARRAY['normal', 'sensitive'], ARRAY[]::TEXT[],
   '{"volume": "150 ml", "type": "Body Mist"}'::JSONB,
   499.00, 399.00, FALSE, FALSE, TRUE, FALSE, 45),

  ('sora-body-atelier', 'perfumes-and-fragrances', 'body-mists', 'Oceanic Neroli & Sea Salt Body Mist', 'oceanic-neroli-sea-salt-body-mist', 'VIS-FRG-BM-044',
   'Breezy citrus-marine mist for warm Indian summers.',
   'Clean neroli blossom paired with crisp sea-salt accord.',
   ARRAY['normal'], ARRAY[]::TEXT[],
   '{"volume": "150 ml", "type": "Body Mist"}'::JSONB,
   499.00, 419.00, FALSE, FALSE, FALSE, TRUE, 40),

  -- === BEAUTY ACCESSORIES (6 products across 4 subcategories) ===
  ('aura-pro-tools', 'beauty-accessories', 'makeup-brushes', 'Rose Gold 8-Piece Essential Makeup Brush Set', 'rose-gold-8-piece-makeup-brush-set', 'VIS-ACC-MB-045',
   'Ultra-soft synthetic Taklon brushes for face and eyes.',
   'Includes powder, foundation, angled blush, concealer, and 4 eye blending brushes in rose-gold ferrules.',
   ARRAY['normal', 'sensitive'], ARRAY[]::TEXT[],
   '{"pieces": "8 brushes", "bristles": "Cruelty-free Synthetic Taklon"}'::JSONB,
   1299.00, 999.00, FALSE, TRUE, TRUE, FALSE, 30),

  ('aura-pro-tools', 'beauty-accessories', 'makeup-brushes', 'Kabuki Flat-Top Liquid Foundation Brush', 'kabuki-flat-top-foundation-brush', 'VIS-ACC-MB-046',
   'Dense streak-free buffing brush for liquid & cream foundations.',
   'Ergonomic handle with tightly packed velvety synthetic bristles.',
   ARRAY['normal'], ARRAY[]::TEXT[],
   '{"pieces": "1 brush", "best_for": "Liquid & Cream Complexion"}'::JSONB,
   499.00, 399.00, FALSE, FALSE, FALSE, FALSE, 36),

  ('aura-pro-tools', 'beauty-accessories', 'beauty-sponges', 'Teardrop Latex-Free Blending Sponge Duo', 'teardrop-latex-free-blending-sponge-duo', 'VIS-ACC-BS-047',
   'Plush water-activated sponges for seamless foundation blending.',
   'Expands when damp to bounce concealer and foundation evenly with minimal product absorption.',
   ARRAY['normal', 'sensitive'], ARRAY[]::TEXT[],
   '{"pack": "2 sponges", "latex_free": "Yes"}'::JSONB,
   399.00, 329.00, FALSE, FALSE, TRUE, FALSE, 55),

  ('aura-pro-tools', 'beauty-accessories', 'makeup-bags', 'Quilted Ivory Vegan Leather Vanity Pouch', 'quilted-ivory-vegan-leather-vanity-pouch', 'VIS-ACC-BG-048',
   'Spacious wipe-clean travel organizer with brush slots.',
   'Structured cosmetic bag in warm ivory vegan leather with rose-gold zipper hardware.',
   ARRAY['normal'], ARRAY[]::TEXT[],
   '{"material": "Vegan PU Leather", "dimensions": "22 x 14 x 11 cm"}'::JSONB,
   899.00, 749.00, FALSE, TRUE, FALSE, TRUE, 25),

  ('aura-pro-tools', 'beauty-accessories', 'skincare-tools', 'Rose Quartz Gua Sha & Facial Roller Set', 'rose-quartz-gua-sha-facial-roller-set', 'VIS-ACC-ST-049',
   'Hand-polished stone facial massage tools for skincare rituals.',
   'Pairs smoothly with facial oils or sheet masks for a cooling, relaxing facial massage.',
   ARRAY['normal', 'dry', 'sensitive'], ARRAY[]::TEXT[],
   '{"material": "Natural Rose Quartz", "includes": "Dual Roller + Gua Sha"}'::JSONB,
   999.00, 799.00, FALSE, TRUE, FALSE, FALSE, 28),

  ('aura-pro-tools', 'beauty-accessories', 'skincare-tools', 'Reusable Bamboo & Organic Cotton Cleansing Pads (10 Pack)', 'reusable-bamboo-cotton-cleansing-pads', 'VIS-ACC-ST-050',
   'Washable ultra-soft rounds with mesh laundry bag.',
   'Gentle alternative to single-use cotton pads for micellar water and toners.',
   ARRAY['sensitive', 'normal', 'dry'], ARRAY['Redness & Sensitivity'],
   '{"pack": "10 pads + mesh bag", "material": "70% Bamboo / 30% Cotton"}'::JSONB,
   349.00, 279.00, FALSE, FALSE, FALSE, TRUE, 50)
)
INSERT INTO public.products (
  brand_id, category_id, subcategory_id, product_type,
  name, slug, sku, short_description, description,
  skin_types, concerns, specifications,
  mrp, selling_price, has_variants, is_featured, is_best_seller, is_new_arrival,
  is_active, is_archived
)
SELECT
  b.id,
  cat.id,
  sub.id,
  'physical'::public.product_type_enum,
  cs.name,
  cs.slug,
  cs.sku,
  cs.short_description,
  cs.description,
  cs.skin_types,
  cs.concerns,
  cs.specifications,
  cs.mrp,
  cs.selling_price,
  cs.has_variants,
  cs.is_featured,
  cs.is_best_seller,
  cs.is_new_arrival,
  TRUE,
  FALSE
FROM catalog_seed cs
JOIN public.brands b ON b.slug = cs.brand_slug
JOIN public.categories cat ON cat.slug = cs.category_slug AND cat.parent_id IS NULL
JOIN public.categories sub ON sub.slug = cs.subcategory_slug AND sub.parent_id = cat.id
ON CONFLICT (slug) DO NOTHING;


-- ----------------------------------------------------------------------------
-- 3. SEED VARIANTS FOR MULTI-OPTION PRODUCTS (SHADES / SIZES / VOLUMES)
-- ----------------------------------------------------------------------------
WITH variant_seed (
  product_slug, sku, variant_label, size_label, volume_label, colour_name, colour_hex, shade_name, skin_type_tag, mrp, selling_price
) AS (
  VALUES
  ('ceramide-squalane-barrier-cream', 'VIS-SKN-MO-005-50G', '50 g Jar', '50 g', NULL, NULL, NULL, NULL, 'Dry & Sensitive', 799.00, 679.00),
  ('ceramide-squalane-barrier-cream', 'VIS-SKN-MO-005-100G', '100 g Value Jar', '100 g', NULL, NULL, NULL, NULL, 'Dry & Sensitive', 1399.00, 1149.00),

  ('niacinamide-10-zinc-clarifying-serum', 'VIS-SKN-SR-007-15ML', '15 ml Travel', NULL, '15 ml', NULL, NULL, NULL, 'Oily & Combination', 399.00, 349.00),
  ('niacinamide-10-zinc-clarifying-serum', 'VIS-SKN-SR-007-30ML', '30 ml Standard', NULL, '30 ml', NULL, NULL, NULL, 'Oily & Combination', 699.00, 599.00),

  ('velvet-matte-creme-lipstick', 'VIS-MKP-LP-013-01', '01 Rosewood Nude', NULL, NULL, 'Rosewood Nude', '#B76E79', 'Rosewood Nude', NULL, 699.00, 599.00),
  ('velvet-matte-creme-lipstick', 'VIS-MKP-LP-013-02', '02 Spiced Chai', NULL, NULL, 'Spiced Chai', '#9E5B4E', 'Spiced Chai', NULL, 699.00, 599.00),
  ('velvet-matte-creme-lipstick', 'VIS-MKP-LP-013-03', '03 Crimson Velvet', NULL, NULL, 'Crimson Velvet', '#9B2335', 'Crimson Velvet', NULL, 699.00, 599.00),
  ('velvet-matte-creme-lipstick', 'VIS-MKP-LP-013-04', '04 Berry Plum', NULL, NULL, 'Berry Plum', '#6E2E4A', 'Berry Plum', NULL, 699.00, 599.00),

  ('sheer-moisture-lip-crayon', 'VIS-MKP-LP-014-01', 'Blush Petal', NULL, NULL, 'Blush Petal', '#D88D96', 'Blush Petal', NULL, 499.00, 399.00),
  ('sheer-moisture-lip-crayon', 'VIS-MKP-LP-014-02', 'Warm Caramel', NULL, NULL, 'Warm Caramel', '#A96B52', 'Warm Caramel', NULL, 499.00, 399.00),

  ('glass-peptide-lip-glaze', 'VIS-MKP-LG-015-01', 'Clear Quartz', NULL, '6 ml', 'Clear Quartz', '#F6E2E5', 'Clear Quartz', NULL, 549.00, 469.00),
  ('glass-peptide-lip-glaze', 'VIS-MKP-LG-015-02', 'Toasted Fig', NULL, '6 ml', 'Toasted Fig', '#A55B63', 'Toasted Fig', NULL, 549.00, 469.00),

  ('second-skin-luminous-serum-foundation', 'VIS-MKP-FN-016-110', '110 Fair Ivory', NULL, '30 ml', 'Fair Ivory', '#F1D4BF', '110 Fair Ivory', NULL, 1299.00, 1099.00),
  ('second-skin-luminous-serum-foundation', 'VIS-MKP-FN-016-220', '220 Warm Sand', NULL, '30 ml', 'Warm Sand', '#D9AD8B', '220 Warm Sand', NULL, 1299.00, 1099.00),
  ('second-skin-luminous-serum-foundation', 'VIS-MKP-FN-016-310', '310 Golden Honey', NULL, '30 ml', 'Golden Honey', '#B9835D', '310 Golden Honey', NULL, 1299.00, 1099.00),
  ('second-skin-luminous-serum-foundation', 'VIS-MKP-FN-016-410', '410 Deep Espresso', NULL, '30 ml', 'Deep Espresso', '#7F4F38', '410 Deep Espresso', NULL, 1299.00, 1099.00),

  ('soft-blur-matte-skin-tint', 'VIS-MKP-FN-017-L', 'Light Neutral', NULL, '30 ml', 'Light Neutral', '#E5BC9E', 'Light Neutral', NULL, 899.00, 749.00),
  ('soft-blur-matte-skin-tint', 'VIS-MKP-FN-017-M', 'Medium Warm', NULL, '30 ml', 'Medium Warm', '#C5936F', 'Medium Warm', NULL, 899.00, 749.00),
  ('soft-blur-matte-skin-tint', 'VIS-MKP-FN-017-D', 'Deep Rich', NULL, '30 ml', 'Deep Rich', '#8B5940', 'Deep Rich', NULL, 899.00, 749.00),

  ('crease-proof-brightening-liquid-concealer', 'VIS-MKP-CN-018-01', 'Light Almond', NULL, '6.5 ml', 'Light Almond', '#E7C1A4', 'Light Almond', NULL, 649.00, 549.00),
  ('crease-proof-brightening-liquid-concealer', 'VIS-MKP-CN-018-02', 'Medium Peach', NULL, '6.5 ml', 'Medium Peach', '#CC9673', 'Medium Peach', NULL, 649.00, 549.00),

  ('silk-veil-oil-control-compact-powder', 'VIS-MKP-CP-019-01', 'Translucent Ivory', '9 g', NULL, 'Translucent Ivory', '#F3DFCF', 'Translucent Ivory', NULL, 599.00, 499.00),
  ('silk-veil-oil-control-compact-powder', 'VIS-MKP-CP-019-02', 'Warm Buff', '9 g', NULL, 'Warm Buff', '#D4AC8B', 'Warm Buff', NULL, 599.00, 499.00),

  ('petal-cloud-cream-to-powder-blush', 'VIS-MKP-BL-020-01', 'Soft Peony', '5 g', NULL, 'Soft Peony', '#DF8A97', 'Soft Peony', NULL, 649.00, 529.00),
  ('petal-cloud-cream-to-powder-blush', 'VIS-MKP-BL-020-02', 'Sunlit Coral', '5 g', NULL, 'Sunlit Coral', '#D97B6C', 'Sunlit Coral', NULL, 649.00, 529.00),

  ('rose-quartz-liquid-cheek-lip-tint', 'VIS-MKP-BL-024-01', 'Rose Pink', NULL, '10 ml', 'Rose Pink', '#D87C8B', 'Rose Pink', NULL, 549.00, 449.00),
  ('rose-quartz-liquid-cheek-lip-tint', 'VIS-MKP-BL-024-02', 'Terracotta Flush', NULL, '10 ml', 'Terracotta Flush', '#B86254', 'Terracotta Flush', NULL, 549.00, 449.00),

  ('blush-peony-white-musk-edp', 'VIS-FRG-WF-039-30', '30 ml Eau de Parfum', NULL, '30 ml', NULL, NULL, NULL, NULL, 1499.00, 1299.00),
  ('blush-peony-white-musk-edp', 'VIS-FRG-WF-039-50', '50 ml Eau de Parfum', NULL, '50 ml', NULL, NULL, NULL, NULL, 2199.00, 1899.00),

  ('velvet-tuberose-vanilla-edp', 'VIS-FRG-WF-040-50', '50 ml Eau de Parfum', NULL, '50 ml', NULL, NULL, NULL, NULL, 2499.00, 2149.00),
  ('velvet-tuberose-vanilla-edp', 'VIS-FRG-WF-040-100', '100 ml Eau de Parfum', NULL, '100 ml', NULL, NULL, NULL, NULL, 3499.00, 2999.00),

  ('cedarwood-bergamot-noir-edp', 'VIS-FRG-MF-041-50', '50 ml Eau de Parfum', NULL, '50 ml', NULL, NULL, NULL, NULL, 2299.00, 1949.00),
  ('cedarwood-bergamot-noir-edp', 'VIS-FRG-MF-041-100', '100 ml Eau de Parfum', NULL, '100 ml', NULL, NULL, NULL, NULL, 3299.00, 2799.00),

  ('santal-cardamom-reserve-edp', 'VIS-FRG-UF-042-50', '50 ml Eau de Parfum', NULL, '50 ml', NULL, NULL, NULL, NULL, 2699.00, 2299.00),
  ('santal-cardamom-reserve-edp', 'VIS-FRG-UF-042-100', '100 ml Eau de Parfum', NULL, '100 ml', NULL, NULL, NULL, NULL, 3799.00, 3249.00)
)
INSERT INTO public.product_variants (
  product_id, sku, variant_label, size_label, volume_label, colour_name, colour_hex, shade_name, skin_type_tag, mrp, selling_price, is_active
)
SELECT
  p.id,
  vs.sku,
  vs.variant_label,
  vs.size_label,
  vs.volume_label,
  vs.colour_name,
  vs.colour_hex,
  vs.shade_name,
  vs.skin_type_tag,
  vs.mrp,
  vs.selling_price,
  TRUE
FROM variant_seed vs
JOIN public.products p ON p.slug = vs.product_slug
ON CONFLICT (sku) DO NOTHING;


-- ----------------------------------------------------------------------------
-- 4. INITIALIZE INVENTORY & LEDGER MOVEMENTS (STANDALONE & VARIANT PRODUCTS)
-- ----------------------------------------------------------------------------
-- 4.1 Standalone products (has_variants = FALSE -> variant_id IS NULL)
WITH inserted_prod_inv AS (
  INSERT INTO public.inventory (product_id, variant_id, stock_quantity, reserved_quantity, low_stock_threshold)
  SELECT p.id, NULL, 35, 0, 5
  FROM public.products p
  WHERE p.has_variants = FALSE
    AND NOT EXISTS (
      SELECT 1 FROM public.inventory inv WHERE inv.product_id = p.id AND inv.variant_id IS NULL
    )
  RETURNING id, product_id, stock_quantity
)
INSERT INTO public.inventory_movements (
  inventory_id, product_id, variant_id, change_amount, previous_qty, new_qty, reason, notes
)
SELECT
  ipi.id,
  ipi.product_id,
  NULL,
  ipi.stock_quantity,
  0,
  ipi.stock_quantity,
  'initial_stock'::public.stock_movement_reason_enum,
  'Initial catalog seed stock'
FROM inserted_prod_inv ipi;

-- 4.2 Variant products (variant_id IS NOT NULL)
WITH inserted_var_inv AS (
  INSERT INTO public.inventory (product_id, variant_id, stock_quantity, reserved_quantity, low_stock_threshold)
  SELECT pv.product_id, pv.id, 25, 0, 5
  FROM public.product_variants pv
  WHERE NOT EXISTS (
    SELECT 1 FROM public.inventory inv WHERE inv.variant_id = pv.id
  )
  RETURNING id, product_id, variant_id, stock_quantity
)
INSERT INTO public.inventory_movements (
  inventory_id, product_id, variant_id, change_amount, previous_qty, new_qty, reason, notes
)
SELECT
  ivi.id,
  ivi.product_id,
  ivi.variant_id,
  ivi.stock_quantity,
  0,
  ivi.stock_quantity,
  'initial_stock'::public.stock_movement_reason_enum,
  'Initial variant catalog seed stock'
FROM inserted_var_inv ivi;


-- ----------------------------------------------------------------------------
-- 5. VERIFICATION SUMMARY
-- ----------------------------------------------------------------------------
SELECT
  c.name AS category,
  (SELECT COUNT(*) FROM public.products p WHERE p.category_id = c.id) AS product_count,
  (
    SELECT COUNT(*)
    FROM public.product_variants pv
    JOIN public.products p ON p.id = pv.product_id
    WHERE p.category_id = c.id
  ) AS variant_count,
  (
    SELECT COALESCE(SUM(inv.stock_quantity), 0)
    FROM public.inventory inv
    JOIN public.products p ON p.id = inv.product_id
    WHERE p.category_id = c.id
  ) AS total_units_in_stock
FROM public.categories c
WHERE c.parent_id IS NULL
ORDER BY c.display_order;
