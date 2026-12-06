-- ============================================================================
-- VISTORA E-COMMERCE PLATFORM — PHASE 2 CATALOG SEED SCRIPT
-- (INDIAN GST CLASSES & RATES, 111 NEW PRODUCTS, VARIANTS & STOCK)
-- ============================================================================
-- File:    supabase_seed_catalog_phase2.sql
-- Purpose: Populates GST tax classes/rates and 3-4 rich new products across ALL
--          33 subcategories (without duplicating the 50 products already seeded
--          in supabase_seed_catalog.sql), along with product variants,
--          per-SKU inventory, and initial_stock ledger movements.
--
-- Notes:
--   - Idempotent: uses ON CONFLICT (code) / (slug) / (sku) DO NOTHING and
--     NOT EXISTS guards. Safe to re-run.
--   - Does NOT insert fabricated reviews, ratings, certifications, or image URLs.
--   - Upload product photography via Admin Panel (/admin/products -> Images tab).
--   - GST rates reflect CBIC Notification No. 09/2025-CT(Rate), effective
--     22 Sep 2025. Review the TODO note on BEAUTY_ACCESSORIES (skincare-tools)
--     with your tax advisor if separate HSN sub-headings are required.
--
-- Execution:
--   Run in Supabase Dashboard -> SQL Editor -> New Query AFTER
--   database_setup.sql and supabase_seed_catalog.sql.
-- ============================================================================


-- ----------------------------------------------------------------------------
-- 1. SEED INDIAN GST TAX CLASSES & TAX RATES
-- ----------------------------------------------------------------------------
INSERT INTO public.tax_classes (name, code, hsn_code, description, is_active) VALUES
  (
    'Skincare & Body Care (18% GST)',
    'SKINCARE_BODY',
    '3304',
    'Beauty, skincare, sunscreen, and body care preparations under HSN 3304 (18% GST).',
    TRUE
  ),
  (
    'Makeup & Cosmetics (18% GST)',
    'MAKEUP',
    '3304',
    'Lipsticks, lip gloss, foundations, concealers, blushes, eyeliners, and mascaras under HSN 3304 (18% GST).',
    TRUE
  ),
  (
    'Face & Compact Powders (5% GST)',
    'MAKEUP_POWDER',
    '330491',
    'Compact and face powders under HSN 3304 91 (5% merit GST rate effective 22 Sep 2025).',
    TRUE
  ),
  (
    'Haircare Essentials - Shampoo & Oil (5% GST)',
    'HAIRCARE_ESSENTIALS',
    '3305',
    'Shampoos and hair oils under HSN 3305 (5% merit GST rate effective 22 Sep 2025).',
    TRUE
  ),
  (
    'Haircare Treatments - Conditioners, Masks & Serums (18% GST)',
    'HAIRCARE_TREATMENTS',
    '3305',
    'Conditioners, hair masks, and hair serums under HSN 3305 (18% GST).',
    TRUE
  ),
  (
    'Perfumes & Fragrances (18% GST)',
    'PERFUMES',
    '3303',
    'Eau de parfum and aromatic body mists under HSN 3303 / 3307 (18% GST).',
    TRUE
  ),
  (
    'Beauty Accessories (18% GST)',
    'ACCESSORIES',
    '9603',
    -- TODO: Sponges fall under HSN 9616 (18%), cosmetic bags under HSN 4202 (18%),
    -- and manual facial massage tools (gua sha / rollers) under HSN 9019 (verify 12% vs 18%
    -- by material/tariff sub-heading if splitting skincare-tools into a separate class).
    'Cosmetic brushes (9603), beauty sponges (9616), makeup bags (4202), and beauty tools at 18% GST.',
    TRUE
  )
ON CONFLICT (code) DO NOTHING;

WITH rate_seed (class_code, rate_name, total_gst_rate, cgst_rate, sgst_rate, igst_rate) AS (
  VALUES
    ('SKINCARE_BODY',       'GST 18% (Skincare & Body Care)',    18.00, 9.00, 9.00, 18.00),
    ('MAKEUP',              'GST 18% (Makeup & Cosmetics)',      18.00, 9.00, 9.00, 18.00),
    ('MAKEUP_POWDER',       'GST 5% (Face & Compact Powders)',    5.00, 2.50, 2.50,  5.00),
    ('HAIRCARE_ESSENTIALS', 'GST 5% (Shampoos & Hair Oils)',      5.00, 2.50, 2.50,  5.00),
    ('HAIRCARE_TREATMENTS', 'GST 18% (Hair Treatments)',         18.00, 9.00, 9.00, 18.00),
    ('PERFUMES',            'GST 18% (Perfumes & Mists)',        18.00, 9.00, 9.00, 18.00),
    ('ACCESSORIES',         'GST 18% (Beauty Accessories)',      18.00, 9.00, 9.00, 18.00)
)
INSERT INTO public.tax_rates (
  tax_class_id, rate_name, total_gst_rate, cgst_rate, sgst_rate, igst_rate, effective_from, is_active
)
SELECT
  tc.id,
  rs.rate_name,
  rs.total_gst_rate,
  rs.cgst_rate,
  rs.sgst_rate,
  rs.igst_rate,
  DATE '2025-09-22',
  TRUE
FROM rate_seed rs
JOIN public.tax_classes tc ON tc.code = rs.class_code
WHERE NOT EXISTS (
  SELECT 1
  FROM public.tax_rates tr
  WHERE tr.tax_class_id = tc.id
    AND tr.rate_name = rs.rate_name
    AND tr.is_active = TRUE
);


-- ----------------------------------------------------------------------------
-- 2. SEED 111 NEW PRODUCTS ACROSS ALL 6 CATEGORIES & 33 SUBCATEGORIES
-- ----------------------------------------------------------------------------
WITH catalog_seed (
  brand_slug, category_slug, subcategory_slug, tax_class_code, name, slug, sku,
  short_description, description, skin_types, concerns, specifications,
  mrp, selling_price, has_variants, is_featured, is_best_seller, is_new_arrival, initial_stock
) AS (
  VALUES
  -- === SKINCARE (25 new products across 7 subcategories) ===
  -- face-wash (4)
  ('lumiere-pure', 'skincare', 'face-wash', 'SKINCARE_BODY',
   '2% Salicylic Acid & Green Tea Clarifying Face Wash', 'salicylic-2-green-tea-clarifying-face-wash', 'VIS-SKN-FW-051',
   'Soap-free BHA gel wash to keep congested pores clean and balanced.',
   'Formulated with 2% encapsulated salicylic acid, green tea polyphenols, and panthenol to lift surface oil without tight residue. Ideal for humid climates and blemish-prone routines.',
   ARRAY['oily', 'combination', 'acne-prone'], ARRAY['Oil Control & Pores', 'Blemishes & Breakouts'],
   '{"volume": "100 ml", "key_actives": "2% Salicylic Acid, Green Tea, Panthenol", "finish": "Fresh Clean", "shelf_life": "24 months", "usage": "Morning & Evening", "how_to_use": "• Dampen face with lukewarm water\n• Massage a coin-sized amount gently for 30 seconds\n• Rinse thoroughly and pat dry\n• Follow with moisturizer and morning SPF", "key_ingredients": "• Salicylic Acid (2%)\n• Camellia Sinensis (Green Tea) Leaf Extract\n• Panthenol (Pro-Vitamin B5)\n• Vegetable Glycerin"}'::JSONB,
   399.00, 349.00, FALSE, TRUE, TRUE, FALSE, 48),

  ('veda-botanics', 'skincare', 'face-wash', 'SKINCARE_BODY',
   'Saffron, Licorice & Honey Glow Face Wash', 'saffron-licorice-honey-glow-face-wash', 'VIS-SKN-FW-052',
   'Botanical brightening cleanser that leaves dull skin soft and refreshed.',
   'Blends Kashmiri saffron extract, mulethi root, and wild forest honey in a sulfate-free base for gentle daily cleansing. Supports an even-looking complexion without stripping.',
   ARRAY['normal', 'dry', 'combination'], ARRAY['Dullness & Uneven Tone', 'Hydration & Dryness'],
   '{"volume": "100 ml", "key_actives": "Saffron, Licorice Root, Honey", "finish": "Soft Luminous", "shelf_life": "24 months", "usage": "Daily", "how_to_use": "• Work a small drop into a light lather with water\n• Massage in upward circular motions\n• Rinse clean with cool or lukewarm water", "key_ingredients": "• Crocus Sativus (Saffron) Extract\n• Glycyrrhiza Glabra (Licorice) Root Extract\n• Raw Honey\n• Aloe Barbadensis Leaf Juice"}'::JSONB,
   379.00, 319.00, FALSE, FALSE, FALSE, TRUE, 36),

  ('kora-minimal', 'skincare', 'face-wash', 'SKINCARE_BODY',
   'Rice Water & Ceramide Gentle Milky Wash', 'rice-water-ceramide-gentle-milky-wash', 'VIS-SKN-FW-053',
   'Fragrance-free cushiony milk wash for reactive or dry skin barriers.',
   'Low-pH milky face wash combining fermented rice water and ceramide NP to cleanse everyday dust gently. Leaves dry skin comfortable and calm after rinsing.',
   ARRAY['dry', 'sensitive', 'normal'], ARRAY['Hydration & Dryness', 'Redness & Sensitivity'],
   '{"volume": "120 ml", "key_actives": "Fermented Rice Water, Ceramide NP", "finish": "Supple", "shelf_life": "24 months", "usage": "Morning & Night", "how_to_use": "• Apply 1-2 pumps onto damp skin\n• Glide gently across cheeks, forehead, and neck\n• Rinse thoroughly and pat dry with a soft towel", "key_ingredients": "• Oryza Sativa (Rice) Ferment Filtrate\n• Ceramide NP\n• Sodium Cocoyl Glutamate\n• Allantoin"}'::JSONB,
   549.00, 469.00, FALSE, TRUE, FALSE, FALSE, 30),

  ('lumiere-pure', 'skincare', 'face-wash', 'SKINCARE_BODY',
   'AHA + Papaya Enzyme Resurfacing Gel Wash', 'aha-papaya-enzyme-resurfacing-gel-wash', 'VIS-SKN-FW-054',
   'Mild daily exfoliating cleanser with fruit enzymes and lactic acid.',
   'Combines 1% lactic acid with fermented papaya enzymes to lift surface dullness and soften rough texture. Balanced with aloe and glycerin for comfortable rinse-off.',
   ARRAY['normal', 'oily', 'combination'], ARRAY['Dullness & Uneven Tone', 'Oil Control & Pores'],
   '{"volume": "100 ml", "key_actives": "1% Lactic Acid, Papain Enzyme", "finish": "Smooth Matte", "shelf_life": "24 months", "usage": "Evening or Alternate Days", "how_to_use": "• Apply to wet face avoiding the immediate eye contour\n• Leave on for 20-30 seconds before rinsing\n• Pair with daily broad-spectrum sunscreen", "key_ingredients": "• Lactic Acid (1%)\n• Carica Papaya Fruit Extract\n• Niacinamide\n• Sodium PCA"}'::JSONB,
   429.00, 369.00, FALSE, FALSE, FALSE, TRUE, 42),

  -- cleansers (3)
  ('veda-botanics', 'skincare', 'cleansers', 'SKINCARE_BODY',
   'Moringa & Sweet Almond Oil-to-Milk Cleanser', 'moringa-sweet-almond-oil-to-milk-cleanser', 'VIS-SKN-CL-055',
   'Cold-pressed botanical cleansing oil that rinses milky without residue.',
   'Dissolves water-resistant sunscreen, sebum, and long-wear lip and cheek pigments effortlessly. Cold-pressed moringa and almond oils leave skin supple.',
   ARRAY['dry', 'normal', 'combination', 'sensitive'], ARRAY['Hydration & Dryness', 'Oil Control & Pores'],
   '{"volume": "150 ml", "key_actives": "Moringa Oil, Sweet Almond Oil, Vitamin E", "finish": "Zero-Residue", "shelf_life": "24 months", "usage": "Evening First Cleanse", "how_to_use": "• Pump onto dry palms and massage over dry face\n• Add lukewarm water to emulsify into a soft milk\n• Rinse thoroughly and follow with a water-based wash", "key_ingredients": "• Moringa Oleifera Seed Oil\n• Prunus Amygdalus Dulcis (Sweet Almond) Oil\n• Tocopherol (Vitamin E)\n• Polyglyceryl-4 Oleate"}'::JSONB,
   749.00, 629.00, FALSE, TRUE, FALSE, FALSE, 28),

  ('kora-minimal', 'skincare', 'cleansers', 'SKINCARE_BODY',
   'Centella & Mugwort Calming Cream Cleanser', 'centella-mugwort-calming-cream-cleanser', 'VIS-SKN-CL-056',
   'Non-foaming lotion cleanser for sensitized or over-exfoliated skin.',
   'Fragrance-free emulsion with centella asiatica and mugwort extract that lifts impurities without disrupting skin lipids. Can be rinsed or wiped gently with a damp cloth.',
   ARRAY['sensitive', 'dry', 'normal'], ARRAY['Redness & Sensitivity', 'Hydration & Dryness'],
   '{"volume": "150 ml", "key_actives": "Centella Asiatica, Mugwort, Squalane", "finish": "Calm & Cushioned", "shelf_life": "24 months", "usage": "Morning & Evening", "how_to_use": "• Massage two pumps onto dry or damp skin\n• Emulsify gently around nose and jawline\n• Rinse with cool water or wipe with a soft damp pad", "key_ingredients": "• Centella Asiatica Extract\n• Artemisia Princeps (Mugwort) Extract\n• Olive-Derived Squalane\n• Madecassoside"}'::JSONB,
   599.00, 499.00, FALSE, FALSE, TRUE, FALSE, 34),

  ('lumiere-pure', 'skincare', 'cleansers', 'SKINCARE_BODY',
   'Charcoal & Niacinamide Detox Micellar Gel', 'charcoal-niacinamide-detox-micellar-gel', 'VIS-SKN-CL-057',
   'Cooling micellar jelly cleanser for urban pollution and excess oil.',
   'Micelles suspended in a soothing niacinamide gel lift city grime and light makeup cleanly. Leaves T-zones balanced and matte.',
   ARRAY['oily', 'combination', 'acne-prone'], ARRAY['Oil Control & Pores', 'Blemishes & Breakouts'],
   '{"volume": "150 ml", "key_actives": "Activated Bamboo Charcoal, Niacinamide", "finish": "Fresh Matte", "shelf_life": "24 months", "usage": "Daily", "how_to_use": "• Apply generously to a reusable cotton pad or bare fingers\n• Sweep gently over face and neck\n• Rinse with water or follow with toner", "key_ingredients": "• Activated Bamboo Charcoal Powder\n• Niacinamide (2%)\n• Zinc PCA\n• Cucumber Fruit Water"}'::JSONB,
   499.00, 419.00, FALSE, FALSE, FALSE, TRUE, 40),

  -- moisturizers (4)
  ('kora-minimal', 'skincare', 'moisturizers', 'SKINCARE_BODY',
   'Panthenol B5 & Centella Soothing Gel Lotion', 'panthenol-b5-centella-soothing-gel-lotion', 'VIS-SKN-MO-058',
   'Fragrance-free calming emulsion for redness-prone combination skin.',
   'Lightweight barrier lotion pairing 5% panthenol with centella extract to comfort reactive skin. Absorbs rapidly with zero heaviness in warm weather.',
   ARRAY['sensitive', 'combination', 'acne-prone', 'normal'], ARRAY['Redness & Sensitivity', 'Hydration & Dryness'],
   '{"volume": "75 ml / 150 ml", "key_actives": "5% Panthenol, Centella Asiatica, Beta-Glucan", "finish": "Natural Satin", "shelf_life": "24 months", "usage": "Morning & Night", "how_to_use": "• Dispense 1-2 pumps after serum application\n• Press evenly over face and neck\n• Layer an extra drop on dry patches at night", "key_ingredients": "• D-Panthenol (5%)\n• Centella Asiatica Leaf Water\n• Oat Beta-Glucan\n• Sodium Hyaluronate"}'::JSONB,
   649.00, 549.00, TRUE, TRUE, TRUE, FALSE, 35),

  ('lumiere-pure', 'skincare', 'moisturizers', 'SKINCARE_BODY',
   'Peptide & Hyaluronic Bounce Water Cream', 'peptide-hyaluronic-bounce-water-cream', 'VIS-SKN-MO-059',
   'Plumping multi-molecular hyaluronic cream with copper tripeptides.',
   'Silky oil-in-water cream that delivers lasting hydration and supports bouncy-looking skin texture. Sits smoothly underneath sunscreen and foundation.',
   ARRAY['normal', 'dry', 'combination'], ARRAY['Hydration & Dryness', 'Dullness & Uneven Tone'],
   '{"weight": "50 g / 100 g", "key_actives": "Tripeptide-1, 5D Hyaluronic Acid", "finish": "Dewy Bounce", "shelf_life": "24 months", "usage": "Day & Night", "how_to_use": "• Scoop a pearl-sized amount onto clean skin\n• Smooth upward over face and jawline\n• Use morning and evening after serums", "key_ingredients": "• Multi-Molecular Hyaluronic Acid\n• Palmitoyl Tripeptide-1\n• Plant Squalane\n• Trehalose"}'::JSONB,
   849.00, 729.00, TRUE, TRUE, FALSE, TRUE, 30),

  ('veda-botanics', 'skincare', 'moisturizers', 'SKINCARE_BODY',
   'Kumkumadi & Shea Night Nourishing Cream', 'kumkumadi-shea-night-nourishing-cream', 'VIS-SKN-MO-060',
   'Velvety overnight cream enriched with saffron oil and raw shea.',
   'Inspired by classical botanical oils, this cushioning night moisturizer softens dry skin while you sleep. Helps wake up skin looking rested and supple.',
   ARRAY['dry', 'normal'], ARRAY['Hydration & Dryness', 'Dullness & Uneven Tone'],
   '{"weight": "50 g", "key_actives": "Kumkumadi Oil Blend, Shea Butter, Sandalwood", "finish": "Rich Velvet", "shelf_life": "24 months", "usage": "Night", "how_to_use": "• Warm a pea-sized amount between fingertips\n• Press gently onto cleansed face and neck at bedtime\n• Massage upward for 30 seconds until absorbed", "key_ingredients": "• Crocus Sativus (Kumkumadi) Oil Blend\n• Butyrospermum Parkii (Shea) Butter\n• Santalum Album Extract\n• Sesame Seed Oil"}'::JSONB,
   799.00, 679.00, FALSE, FALSE, TRUE, FALSE, 26),

  ('lumiere-pure', 'skincare', 'moisturizers', 'SKINCARE_BODY',
   'Zinc PCA & Oat Matte Oil-Control Emulsion', 'zinc-pca-oat-matte-oil-control-emulsion', 'VIS-SKN-MO-061',
   'Featherlight mattifying moisturizer tailored for acne-prone skin.',
   'Non-comedogenic fluid lotion combining zinc PCA with colloidal oat to hydrate lightly without clogging pores. Keeps midday T-zone shine in check.',
   ARRAY['oily', 'acne-prone', 'combination'], ARRAY['Oil Control & Pores', 'Blemishes & Breakouts'],
   '{"volume": "50 ml", "key_actives": "1% Zinc PCA, Colloidal Oat, Niacinamide", "finish": "Soft Matte", "shelf_life": "24 months", "usage": "Morning & Night", "how_to_use": "• Apply an even thin layer over damp skin\n• Allow 30 seconds to set before sunscreen\n• Reapply lightly if needed after midday wash", "key_ingredients": "• Zinc PCA (1%)\n• Avena Sativa (Oat) Kernel Flour\n• Niacinamide (2%)\n• Tapioca Starch"}'::JSONB,
   599.00, 499.00, FALSE, FALSE, FALSE, TRUE, 38),

  -- face-serums (4)
  ('lumiere-pure', 'skincare', 'face-serums', 'SKINCARE_BODY',
   '2% Alpha Arbutin + Kojic Tone-Evening Serum', 'alpha-arbutin-2-kojic-tone-evening-serum', 'VIS-SKN-SR-062',
   'Targeted brightening serum for visible dark spots and post-blemish marks.',
   'Combines 2% alpha arbutin with dipalmitate kojic acid and hyaluronic acid to visibly even out uneven tone. Lightweight water-gel texture layers cleanly.',
   ARRAY['normal', 'combination', 'oily', 'dry'], ARRAY['Dullness & Uneven Tone', 'Blemishes & Breakouts'],
   '{"volume": "15 ml / 30 ml", "key_actives": "2% Alpha Arbutin, Kojic Acid, Licorice", "finish": "Weightless", "shelf_life": "18 months", "usage": "Morning & Evening", "how_to_use": "• Apply 3-4 drops to clean, dry skin\n• Pat gently onto areas of uneven tone\n• Always wear SPF 50 during daytime use", "key_ingredients": "• Alpha Arbutin (2%)\n• Kojic Acid Dipalmitate\n• Licorice Root Extract\n• Sodium Hyaluronate"}'::JSONB,
   749.00, 629.00, TRUE, TRUE, TRUE, FALSE, 44),

  ('kora-minimal', 'skincare', 'face-serums', 'SKINCARE_BODY',
   '2% Hyaluronic + B5 Deep Hydration Serum', 'hyaluronic-2-b5-deep-hydration-serum', 'VIS-SKN-SR-063',
   'Fragrance-free moisture magnet serum for dehydrated, tight skin.',
   'Multi-weight hyaluronic acid and 2% pro-vitamin B5 pull moisture into the upper skin layers for immediate plumpness. Safe for all skin types including sensitive.',
   ARRAY['dry', 'sensitive', 'normal', 'combination'], ARRAY['Hydration & Dryness', 'Redness & Sensitivity'],
   '{"volume": "30 ml / 50 ml", "key_actives": "2% Multi-Weight Hyaluronic Acid, Vitamin B5", "finish": "Dewy Plump", "shelf_life": "24 months", "usage": "Morning & Night", "how_to_use": "• Mist face lightly or leave skin slightly damp\n• Press 3 drops evenly across face and neck\n• Seal immediately with your moisturizer", "key_ingredients": "• Hydrolyzed Hyaluronic Acid\n• Sodium Hyaluronate Crosspolymer\n• Panthenol (2%)\n• Centella Water"}'::JSONB,
   649.00, 549.00, TRUE, TRUE, FALSE, FALSE, 50),

  ('lumiere-pure', 'skincare', 'face-serums', 'SKINCARE_BODY',
   '0.3% Encapsulated Retinol + Bakuchiol Night Serum', 'encapsulated-retinol-03-bakuchiol-night-serum', 'VIS-SKN-SR-064',
   'Slow-release beginner-friendly evening serum for smoother skin texture.',
   'Time-released 0.3% retinol paired with plant bakuchiol and squalane to refine visible fine lines and texture while minimizing dryness.',
   ARRAY['normal', 'combination', 'oily'], ARRAY['Dullness & Uneven Tone', 'Oil Control & Pores'],
   '{"volume": "30 ml", "key_actives": "0.3% Encapsulated Retinol, 1% Bakuchiol, Squalane", "finish": "Silky Serum", "shelf_life": "18 months", "usage": "Evening Only (2-3x weekly initially)", "how_to_use": "• Apply 2-3 drops on completely dry skin at night\n• Follow with a ceramide moisturizer\n• Start twice weekly and wear SPF 50 every morning", "key_ingredients": "• Encapsulated Retinol (0.3%)\n• Bakuchiol (1%)\n• Plant Squalane\n• Bisabolol"}'::JSONB,
   899.00, 769.00, FALSE, FALSE, TRUE, TRUE, 28),

  ('veda-botanics', 'skincare', 'face-serums', 'SKINCARE_BODY',
   'Amla, Kakadu Plum & Turmeric Radiance Drops', 'amla-kakadu-plum-turmeric-radiance-drops', 'VIS-SKN-SR-065',
   'Plant-based vitamin C serum for a bright, refreshed daily glow.',
   'Harnesses Indian gooseberry (amla), Australian kakadu plum, and non-staining turmeric root extract in a fast-absorbing serum.',
   ARRAY['normal', 'dry', 'combination'], ARRAY['Dullness & Uneven Tone'],
   '{"volume": "30 ml", "key_actives": "Amla Extract, Kakadu Plum, Turmeric Root", "finish": "Natural Glow", "shelf_life": "18 months", "usage": "Morning", "how_to_use": "• Dispense 3-4 drops onto clean face every morning\n• Gently tap until fully absorbed\n• Layer sunscreen as the final daytime step", "key_ingredients": "• Phyllanthus Emblica (Amla) Fruit Extract\n• Terminalia Ferdinandiana (Kakadu Plum)\n• Tetrahydrocurcumin\n• Glycerin"}'::JSONB,
   699.00, 589.00, FALSE, FALSE, FALSE, TRUE, 34),

  -- sunscreens (4)
  ('lumiere-pure', 'skincare', 'sunscreens', 'SKINCARE_BODY',
   'Ceramide & Cica Hydrating Sunscreen SPF 50 PA++++', 'ceramide-cica-hydrating-sunscreen-spf50', 'VIS-SKN-SS-066',
   'Cushioning cream-gel UV shield that doubles as a daytime moisturizer.',
   'Broad-spectrum UVA/UVB protection formulated with centella asiatica and ceramides to calm and hydrate dry or sensitive skin with zero white cast.',
   ARRAY['dry', 'sensitive', 'normal'], ARRAY['Sun Protection', 'Hydration & Dryness', 'Redness & Sensitivity'],
   '{"volume": "50 g", "spf": "SPF 50 PA++++", "finish": "Soft Satin", "shelf_life": "24 months", "usage": "Daily Morning", "how_to_use": "• Apply two finger-lengths evenly across face, ears, and neck\n• Wait 10-15 minutes before sun exposure or makeup\n• Reapply every 2-3 hours outdoors", "key_ingredients": "• Broad-Spectrum UV Filters\n• Centella Asiatica Extract\n• Ceramide EOP & NP\n• Niacinamide (2%)"}'::JSONB,
   649.00, 549.00, FALSE, TRUE, TRUE, FALSE, 56),

  ('kora-minimal', 'skincare', 'sunscreens', 'SKINCARE_BODY',
   'Zero-Cast Ultra-Light Water Sun Essence SPF 50+', 'zero-cast-water-sun-essence-spf50', 'VIS-SKN-SS-067',
   'Fragrance-free water-light UV essence for humid Indian summers.',
   'Breaks into weightless water droplets upon contact, leaving an invisible breathable finish suitable for everyday layering under makeup.',
   ARRAY['oily', 'combination', 'normal', 'sensitive'], ARRAY['Sun Protection', 'Oil Control & Pores'],
   '{"volume": "50 ml", "spf": "SPF 50+ PA++++", "finish": "Invisible Skin", "shelf_life": "24 months", "usage": "Daily Morning", "how_to_use": "• Shake gently before use\n• Smooth generously over face and neck as last skincare step\n• Reapply after swimming or heavy sweating", "key_ingredients": "• Photostable UV Filters\n• Hyaluronic Acid\n• Green Tea Leaf Water\n• Panthenol"}'::JSONB,
   699.00, 599.00, FALSE, TRUE, FALSE, TRUE, 45),

  ('veda-botanics', 'skincare', 'sunscreens', 'SKINCARE_BODY',
   'Aloe & Green Tea Cooling Sun Gel SPF 50', 'aloe-green-tea-cooling-sun-gel-spf50', 'VIS-SKN-SS-068',
   'Refreshing non-greasy sun gel infused with organic aloe vera.',
   'Designed for oily and outdoor-active skin, this cooling gel absorbs fast with zero pilling and a sweat-friendly finish.',
   ARRAY['oily', 'acne-prone', 'combination'], ARRAY['Sun Protection', 'Oil Control & Pores'],
   '{"weight": "50 g", "spf": "SPF 50 PA+++", "finish": "Non-Sticky Matte", "shelf_life": "24 months", "usage": "Morning & Outdoor Reapplication", "how_to_use": "• Apply liberally 15 minutes before stepping outdoors\n• Spread evenly over face, neck, and exposed arms\n• Reapply every 2 hours in direct sunlight", "key_ingredients": "• Aloe Barbadensis Juice\n• Green Tea Extract\n• Niacinamide\n• UV-A / UV-B Filters"}'::JSONB,
   549.00, 449.00, FALSE, FALSE, TRUE, FALSE, 52),

  ('velvet-rose-cosmetics', 'skincare', 'sunscreens', 'SKINCARE_BODY',
   'Sheer Radiance Tinted Mineral Sunscreen SPF 50', 'sheer-radiance-tinted-mineral-sunscreen-spf50', 'VIS-SKN-SS-069',
   'Self-adapting iron-oxide mineral UV veil for a natural no-makeup look.',
   'Non-nano zinc oxide and iron oxides shield against UV and visible light while blurring minor redness across light-to-medium and deep tones.',
   ARRAY['normal', 'sensitive', 'dry', 'combination'], ARRAY['Sun Protection', 'Dullness & Uneven Tone'],
   '{"volume": "40 ml", "spf": "SPF 50 PA+++", "finish": "Natural Tint", "shelf_life": "24 months", "usage": "Daily Morning", "how_to_use": "• Shake well before dispensing\n• Blend evenly with fingers across face and neck\n• Wear alone or as a smoothing primer under compact", "key_ingredients": "• Non-Nano Zinc Oxide\n• Iron Oxides\n• Squalane\n• Vitamin E"}'::JSONB,
   799.00, 679.00, FALSE, FALSE, FALSE, TRUE, 32),

  -- toners (3)
  ('kora-minimal', 'skincare', 'toners', 'SKINCARE_BODY',
   'Heartleaf 77% Soothing Barrier Toner', 'heartleaf-77-soothing-barrier-toner', 'VIS-SKN-TN-070',
   'Alcohol-free calming watery toner for reactive, blemish-prone skin.',
   'Packed with 77% houttuynia cordata (heartleaf) extract to cool visible redness and prep freshly cleansed skin for serums.',
   ARRAY['sensitive', 'acne-prone', 'combination', 'oily'], ARRAY['Redness & Sensitivity', 'Oil Control & Pores'],
   '{"volume": "150 ml", "key_actives": "77% Heartleaf Extract, Panthenol", "finish": "Watery Refresh", "shelf_life": "24 months", "usage": "Morning & Evening", "how_to_use": "• Pour a few drops into clean palms or onto a cotton pad\n• Press gently onto face right after cleansing\n• Layer 2-3 times for extra hydration (7-skin method)", "key_ingredients": "• Houttuynia Cordata (Heartleaf) Extract (77%)\n• Betaine\n• Panthenol\n• Chamomile Flower Extract"}'::JSONB,
   599.00, 499.00, FALSE, TRUE, TRUE, FALSE, 38),

  ('lumiere-pure', 'skincare', 'toners', 'SKINCARE_BODY',
   '5% Glycolic + Rosehip Resurfacing Toning Solution', 'glycolic-5-rosehip-resurfacing-toning-solution', 'VIS-SKN-TN-071',
   'Gentle evening exfoliating toner for smoother texture and radiance.',
   'Balances 5% glycolic acid with soothing aloe and rosehip water to sweep away dull surface cells 2-3 nights a week.',
   ARRAY['normal', 'oily', 'combination'], ARRAY['Dullness & Uneven Tone', 'Oil Control & Pores'],
   '{"volume": "150 ml", "key_actives": "5% Glycolic Acid, Aloe Vera, Rosehip", "finish": "Clean Dew", "shelf_life": "24 months", "usage": "Evening (2-3x Weekly)", "how_to_use": "• Saturate a reusable pad with toner at night\n• Sweep gently over clean, dry skin avoiding eye area\n• Follow with a soothing moisturizer and daily SPF", "key_ingredients": "• Glycolic Acid (5%)\n• Aloe Barbadensis Leaf Juice\n• Rosa Canina (Rosehip) Extract\n• Tasmanian Pepperberry"}'::JSONB,
   549.00, 469.00, FALSE, FALSE, FALSE, TRUE, 30),

  ('veda-botanics', 'skincare', 'toners', 'SKINCARE_BODY',
   'Vetiver & Cucumber Pore-Balancing Mist Toner', 'vetiver-cucumber-pore-balancing-mist-toner', 'VIS-SKN-TN-072',
   'Cooling khus-root facial mist for oily and warm-weather skin.',
   'Steam-distilled vetiver hydrosol paired with cucumber extract and niacinamide refreshes midday shine and hydrates lightly.',
   ARRAY['oily', 'combination', 'normal'], ARRAY['Oil Control & Pores', 'Hydration & Dryness'],
   '{"volume": "100 ml", "key_actives": "Vetiver Hydrosol, Cucumber, 2% Niacinamide", "finish": "Crisp Matte", "shelf_life": "24 months", "usage": "AM / PM / Midday Mist", "how_to_use": "• Hold bottle 20 cm from face with eyes closed\n• Mist 3-4 sprays after cleansing or over makeup\n• Gently press in with clean fingertips", "key_ingredients": "• Chrysopogon Zizanioides (Vetiver) Water\n• Cucumis Sativus Extract\n• Niacinamide (2%)\n• Glycerin"}'::JSONB,
   429.00, 359.00, FALSE, FALSE, FALSE, FALSE, 40),

  -- face-masks (3)
  ('veda-botanics', 'skincare', 'face-masks', 'SKINCARE_BODY',
   'Multani Mitti, Neem & Tea Tree Clarifying Mask', 'multani-mitti-neem-tea-tree-clarifying-mask', 'VIS-SKN-FM-073',
   'Creamy whipped fuller''s earth mask for T-zone pore purification.',
   'Traditional multani mitti whipped with neem leaf, tea tree hydrosol, and glycerin so it detoxifies pores without cracking uncomfortably.',
   ARRAY['oily', 'acne-prone', 'combination'], ARRAY['Oil Control & Pores', 'Blemishes & Breakouts'],
   '{"weight": "100 g", "key_actives": "Multani Mitti, Neem, Tea Tree", "finish": "Smooth Clay", "shelf_life": "24 months", "usage": "1-2 times weekly", "how_to_use": "• Apply an even layer onto clean, damp skin\n• Leave on for 10 minutes (do not let it crack completely)\n• Rinse off with lukewarm water using gentle circles", "key_ingredients": "• Solum Fullonum (Multani Mitti)\n• Azadirachta Indica (Neem) Leaf Extract\n• Melaleuca Alternifolia Water\n• Kaolin Clay"}'::JSONB,
   499.00, 419.00, FALSE, FALSE, TRUE, FALSE, 42),

  ('kora-minimal', 'skincare', 'face-masks', 'SKINCARE_BODY',
   'Centella & Ceramide Overnight Sleeping Mask', 'centella-ceramide-overnight-sleeping-mask', 'VIS-SKN-FM-074',
   'Fragrance-free gel-cream overnight mask for dehydrated skin barriers.',
   'Seals in evening serums with a breathable cushion of centella asiatica, squalane, and ceramides for soft morning skin.',
   ARRAY['dry', 'sensitive', 'normal'], ARRAY['Hydration & Dryness', 'Redness & Sensitivity'],
   '{"weight": "60 g", "key_actives": "Centella Asiatica, Ceramide Complex, Squalane", "finish": "Bouncy Dew", "shelf_life": "24 months", "usage": "2-3 nights weekly", "how_to_use": "• Apply as the final step of your nighttime routine\n• Smooth a generous layer over face and neck\n• Leave on overnight and rinse with water in the morning", "key_ingredients": "• Centella Asiatica Leaf Extract\n• Ceramide NP / AP\n• Olive Squalane\n• Hyaluronic Acid"}'::JSONB,
   799.00, 679.00, FALSE, TRUE, FALSE, TRUE, 26),

  ('lumiere-pure', 'skincare', 'face-masks', 'SKINCARE_BODY',
   'Matcha & PHA Glow-Boosting Jelly Mask', 'matcha-pha-glow-boosting-jelly-mask', 'VIS-SKN-FM-075',
   'Cooling antioxidant wash-off jelly mask with gentle gluconolactone.',
   'Japanese matcha powder suspended in a hydrating 3% PHA jelly gently lifts dullness and leaves skin bright and calm in 10 minutes.',
   ARRAY['normal', 'combination', 'oily', 'sensitive'], ARRAY['Dullness & Uneven Tone', 'Hydration & Dryness'],
   '{"weight": "75 g", "key_actives": "Matcha Green Tea, 3% PHA, Aloe", "finish": "Refreshed Glow", "shelf_life": "24 months", "usage": "1-2 times weekly", "how_to_use": "• Spread a generous translucent layer on clean skin\n• Relax for 10-12 minutes\n• Rinse cleanly with cool water", "key_ingredients": "• Camellia Sinensis (Matcha) Powder\n• Gluconolactone (3% PHA)\n• Aloe Vera Leaf Juice\n• Sodium Hyaluronate"}'::JSONB,
   649.00, 549.00, FALSE, FALSE, FALSE, TRUE, 30),

  -- === MAKEUP AND COSMETICS (28 new products across 8 subcategories) ===
  -- lipsticks (4)
  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'lipsticks', 'MAKEUP',
   'Silk Cushion Satin Bullet Lipstick', 'silk-cushion-satin-bullet-lipstick', 'VIS-MKP-LP-076',
   'Creamy cushion-satin lipstick enriched with mango seed butter.',
   'Delivers plush, opaque pigment in a single swipe while keeping lips hydrated for hours. Curated in flattering everyday nudes, roses, and deep reds.',
   ARRAY['dry', 'normal', 'sensitive'], ARRAY['Hydration & Dryness'],
   '{"weight": "4.0 g", "finish": "Creamy Satin", "shelf_life": "30 months", "usage": "Full-Day Lip Colour", "how_to_use": "• Exfoliate and prep lips lightly before application\n• Glide directly from the center of the upper lip outward\n• Blot once and layer for deeper satin payoff", "key_ingredients": "• Mangifera Indica (Mango) Seed Butter\n• Jojoba Esters\n• Vitamin E (Tocopherol)\n• Mineral Pigments"}'::JSONB,
   649.00, 549.00, TRUE, TRUE, FALSE, TRUE, 45),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'lipsticks', 'MAKEUP',
   'Feather-Matte Transferproof Liquid Lipstick', 'feather-matte-transferproof-liquid-lipstick', 'VIS-MKP-LP-077',
   'Weightless 12-hour matte liquid lip colour with zero cracking.',
   'Whipped mousse-to-matte formula infused with vitamin E and rosehip oil sets comfortably without emphasizing lip lines.',
   ARRAY['normal', 'combination', 'oily'], ARRAY[]::TEXT[],
   '{"volume": "4.5 ml", "finish": "Soft Transferproof Matte", "shelf_life": "24 months", "usage": "Long-Wear Lip Colour", "how_to_use": "• Wipe excess product from the doe-foot wand\n• Outline cupid''s bow first, then fill in evenly\n• Wait 60 seconds to set before pressing lips together", "key_ingredients": "• Rosa Canina (Rosehip) Oil\n• Vitamin E\n• Kaolin Soft-Focus Silica\n• Rich Lip Pigments"}'::JSONB,
   599.00, 499.00, TRUE, TRUE, TRUE, FALSE, 55),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'lipsticks', 'MAKEUP',
   'Blurred Velvet Lip Mud Tint', 'blurred-velvet-lip-mud-tint', 'VIS-MKP-LP-078',
   'Airy soft-focus lip soufflé for effortless diffused gradient lips.',
   'Cloud-like velvety pigment blurs lip texture softly and doubles as a subtle cream cheek tint in a pinch.',
   ARRAY['normal', 'dry', 'combination'], ARRAY['Hydration & Dryness'],
   '{"weight": "5.0 g", "finish": "Blurred Velvet", "shelf_life": "24 months", "usage": "Lip & Diffused Cheek", "how_to_use": "• Dab a tiny dot onto the center of bare lips\n• Blend outward with a fingertip or lip brush\n• Layer once more for crisp full-lip definition", "key_ingredients": "• Dimethicone Velvet Elastomer\n• Camellia Seed Oil\n• Shea Butter Esters\n• Micronized Pigments"}'::JSONB,
   549.00, 459.00, TRUE, FALSE, FALSE, TRUE, 38),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'lipsticks', 'MAKEUP',
   'Tinted Peptide Conditioning Lip Balm Stick', 'tinted-peptide-conditioning-lip-balm-stick', 'VIS-MKP-LP-079',
   'Sheer buildable tinted balm with ceramides and tripeptides.',
   'Combines everyday wash-of-colour convenience with deep lip conditioning for dry, chapped, or bare-skin makeup days.',
   ARRAY['dry', 'sensitive', 'normal'], ARRAY['Hydration & Dryness'],
   '{"weight": "3.5 g", "finish": "Sheer Natural Sheen", "shelf_life": "24 months", "usage": "Daily Moisture Tint", "how_to_use": "• Swipe directly onto bare lips anytime\n• Build 2-3 layers for richer colour intensity\n• Reapply after meals for continuous hydration", "key_ingredients": "• Palmitoyl Tripeptide-1\n• Ceramide NP\n• Cocoa Seed Butter\n• Sweet Almond Oil"}'::JSONB,
   449.00, 379.00, TRUE, FALSE, TRUE, FALSE, 50),

  -- lip-gloss (3)
  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'lip-gloss', 'MAKEUP',
   'Dewy Mirror Shimmer Lip Oil-Gloss', 'dewy-mirror-shimmer-lip-oil-gloss', 'VIS-MKP-LG-080',
   'Hydrating jojoba lip oil-gloss hybrid with micro-fine pearl.',
   'Gives glass-like reflection without sticky hair-catching tackiness. Leaves lips soft even after the sheen wears down.',
   ARRAY['dry', 'normal', 'sensitive'], ARRAY['Hydration & Dryness'],
   '{"volume": "5.5 ml", "finish": "Mirror Gloss", "shelf_life": "24 months", "usage": "Solo Gloss or Lipstick Topper", "how_to_use": "• Glide over bare lips for a juicy translucent tint\n• Dab onto the center of matte lipstick for dimension\n• Reapply throughout the day for glossy moisture", "key_ingredients": "• Simmondsia Chinensis (Jojoba) Oil\n• Plant Squalane\n• Vitamin E\n• Fine Mineral Pearl"}'::JSONB,
   529.00, 449.00, TRUE, TRUE, FALSE, TRUE, 42),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'lip-gloss', 'MAKEUP',
   'Honey Melt Plumping Serum Lip Gloss', 'honey-melt-plumping-serum-lip-gloss', 'VIS-MKP-LG-081',
   'Cushioning peptide gloss with a gentle cooling botanical finish.',
   'Enriched with hyaluronic filling spheres and meadowfoam oil for visually fuller, glass-smooth lips without harsh stinging.',
   ARRAY['dry', 'normal'], ARRAY['Hydration & Dryness'],
   '{"volume": "6.0 ml", "finish": "Plush High Shine", "shelf_life": "24 months", "usage": "Day & Evening", "how_to_use": "• Coat bottom and top lip evenly with the plush wand\n• Press lips gently together for uniform glaze\n• Pair with a lip liner for sculpted shine", "key_ingredients": "• Meadowfoam Seed Oil\n• Hyaluronic Filling Spheres\n• Tripeptide Complex\n• Shea Butter"}'::JSONB,
   599.00, 499.00, TRUE, FALSE, TRUE, FALSE, 36),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'lip-gloss', 'MAKEUP',
   'Botanical Cherry & Hibiscus Lip Oil', 'botanical-cherry-hibiscus-lip-oil', 'VIS-MKP-LG-082',
   'Lightweight pH-inspired sheer tinted botanical lip oil.',
   'Nourishes dry lips with cold-pressed cherry kernel and hibiscus oils while imparting a customized rosy sheen.',
   ARRAY['dry', 'normal', 'sensitive'], ARRAY['Hydration & Dryness'],
   '{"volume": "5.0 ml", "finish": "Glossy Botanical Tint", "shelf_life": "24 months", "usage": "Daily Lip Care", "how_to_use": "• Swipe one coat onto clean lips morning and night\n• Layer over lip stains to lock in moisture\n• Keep pocket-ready for dry AC environments", "key_ingredients": "• Prunus Avium (Sweet Cherry) Seed Oil\n• Hibiscus Sabdariffa Flower Oil\n• Castor Seed Oil\n• Vitamin E"}'::JSONB,
   499.00, 419.00, TRUE, FALSE, FALSE, TRUE, 40),

  -- foundation (4)
  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'foundation', 'MAKEUP',
   'Velvet Matte 16H Oil-Control Foundation', 'velvet-matte-16h-oil-control-foundation', 'VIS-MKP-FN-083',
   'Transfer-resistant medium-to-full matte foundation for humid weather.',
   'Engineered with bamboo silica and niacinamide to resist sweat, shine, and oxidation across warm, olive, and neutral Indian undertones.',
   ARRAY['oily', 'combination', 'acne-prone'], ARRAY['Oil Control & Pores', 'Dullness & Uneven Tone'],
   '{"volume": "30 ml", "coverage": "Medium-to-Full", "finish": "Velvet Matte", "shelf_life": "24 months", "usage": "Full-Face Base", "how_to_use": "• Prep skin with oil-free moisturizer and SPF\n• Dot 1 pump across cheeks, forehead, and chin\n• Buff swiftly with a damp sponge or kabuki brush", "key_ingredients": "• Bamboo Silica\n• Niacinamide (2%)\n• Vitamin E\n• Coated Mineral Pigments"}'::JSONB,
   1199.00, 999.00, TRUE, TRUE, TRUE, FALSE, 44),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'foundation', 'MAKEUP',
   'Hydra-Silk Dewey Skin Cushion Foundation', 'hydra-silk-dewy-skin-cushion-foundation', 'VIS-MKP-FN-084',
   'Portable mirror-compact cushion foundation with luminous satin glow.',
   'Hyaluronic acid and squalane serum-soaked cushion delivers quick, buildable coverage with an effortless airbrushed bounce.',
   ARRAY['dry', 'normal', 'sensitive'], ARRAY['Hydration & Dryness', 'Dullness & Uneven Tone'],
   '{"weight": "15 g", "coverage": "Light-to-Medium Buildable", "finish": "Luminous Satin", "shelf_life": "24 months", "usage": "Daily & Touch-Ups", "how_to_use": "• Press puff lightly onto the cushion sponge\n• Tap onto skin starting from the center of the face\n• Close inner lid tightly after each use", "key_ingredients": "• Sodium Hyaluronate\n• Plant Squalane\n• Centella Extract\n• Micronized Iron Oxides"}'::JSONB,
   1399.00, 1199.00, TRUE, TRUE, FALSE, TRUE, 32),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'foundation', 'MAKEUP',
   'Botanical Cream-to-Powder Stick Foundation', 'botanical-cream-to-powder-stick-foundation', 'VIS-MKP-FN-085',
   'Travel-friendly twist-up complexion stick for targeted or full coverage.',
   'Glides on creamy and sets to a natural demi-matte veil. Ideal for quick on-the-go application, spot concealing, and sculpting.',
   ARRAY['normal', 'combination', 'oily'], ARRAY['Dullness & Uneven Tone'],
   '{"weight": "10 g", "coverage": "Buildable Medium-Full", "finish": "Demi-Matte", "shelf_life": "30 months", "usage": "Base & Travel Touch-Up", "how_to_use": "• Swipe directly across forehead, cheeks, and jawline\n• Blend edges seamlessly using a dense buffing brush\n• Set T-zone lightly with compact powder if oily", "key_ingredients": "• Jojoba Seed Oil\n• Candelilla Wax\n• Vitamin E\n• Kaolin"}'::JSONB,
   999.00, 849.00, TRUE, FALSE, FALSE, FALSE, 30),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'foundation', 'MAKEUP',
   'Airbrush Mineral Loose Powder Foundation', 'airbrush-mineral-loose-powder-foundation', 'VIS-MKP-FN-086',
   'Breathable talc-free mineral powder foundation for sensitive skin.',
   'Non-comedogenic finely milled minerals even redness and blur pores while feeling completely weightless on acne-prone skin.',
   ARRAY['sensitive', 'oily', 'acne-prone', 'combination'], ARRAY['Oil Control & Pores', 'Redness & Sensitivity'],
   '{"weight": "8 g", "coverage": "Light-to-Medium", "finish": "Soft Natural Matte", "shelf_life": "36 months", "usage": "Everyday Breathable Base", "how_to_use": "• Tap a small amount into the sifter lid\n• Swirl a fluffy kabuki brush and tap off excess\n• Buff onto moisturized skin in circular strokes", "key_ingredients": "• Zinc Oxide\n• Titanium Dioxide\n• Boron Nitride\n• Natural Mica & Iron Oxides"}'::JSONB,
   899.00, 749.00, TRUE, FALSE, FALSE, TRUE, 28),

  -- concealer (3)
  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'concealer', 'MAKEUP',
   'Full-Cover Serum Matte Spot Concealer', 'full-cover-serum-matte-spot-concealer', 'VIS-MKP-CN-087',
   'High-pigment flexible concealer for dark spots and redness.',
   'Pinpoint precision wand delivers crease-resistant coverage infused with niacinamide and tea tree hydrosol so blemishes stay camouflaged cleanly.',
   ARRAY['oily', 'combination', 'acne-prone', 'normal'], ARRAY['Blemishes & Breakouts', 'Dullness & Uneven Tone'],
   '{"volume": "6.0 ml", "coverage": "Full", "finish": "Natural Matte", "shelf_life": "24 months", "usage": "Spot & Under-Eye Concealing", "how_to_use": "• Dot sparingly onto blemishes or hyperpigmentation\n• Wait 15 seconds for formula to thicken slightly\n• Tap edges gently with fingertip or damp sponge", "key_ingredients": "• Niacinamide\n• Centella Asiatica Extract\n• Silica Microspheres\n• High-Opacity Mineral Pigments"}'::JSONB,
   599.00, 499.00, TRUE, TRUE, FALSE, FALSE, 44),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'concealer', 'MAKEUP',
   'Peach & Orange Undereye Corrector Pot', 'peach-orange-undereye-corrector-pot', 'VIS-MKP-CN-088',
   'Balmy colour-correcting concealer engineered to neutralize dark circles.',
   'Peach and warm orange pigments cancel blue-grey undereye shadows seamlessly before concealer or foundation, enriched with squalane.',
   ARRAY['dry', 'normal', 'combination', 'oily'], ARRAY['Dullness & Uneven Tone'],
   '{"weight": "4.5 g", "coverage": "Medium-High", "finish": "Skin-Like Satin", "shelf_life": "24 months", "usage": "Pre-Concealer Colour Correction", "how_to_use": "• Warm a tiny dab with your ring finger\n• Press lightly over dark under-eye hollows or around mouth\n• Follow with skin-tone concealer or foundation", "key_ingredients": "• Plant Squalane\n• Shea Butter\n• Caffeine Extract\n• Warm Iron Oxide Correctors"}'::JSONB,
   549.00, 469.00, TRUE, FALSE, TRUE, TRUE, 36),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'concealer', 'MAKEUP',
   'Hydra-Radiant Illuminating Concealer Pen', 'hydra-radiant-illuminating-concealer-pen', 'VIS-MKP-CN-089',
   'Light-reflecting serum concealer for dry under-eyes.',
   'Hyaluronic acid and vitamin C derivatives brighten tired-looking under-eyes with sheer-to-medium crease-free luminosity.',
   ARRAY['dry', 'normal', 'sensitive'], ARRAY['Hydration & Dryness', 'Dullness & Uneven Tone'],
   '{"volume": "4.0 ml", "coverage": "Light-to-Medium", "finish": "Radiant Dew", "shelf_life": "24 months", "usage": "Under-Eye Brightening & Highlight", "how_to_use": "• Twist base until product appears on brush tip\n• Stroke lightly on inner corners and cheekbones\n• Pat gently with ring finger to melt into skin", "key_ingredients": "• Sodium Hyaluronate\n• Ascorbyl Glucoside\n• Rosehip Seed Oil\n• Soft-Focus Mica"}'::JSONB,
   699.00, 589.00, TRUE, FALSE, FALSE, TRUE, 30),

  -- compact-powder (3)
  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'compact-powder', 'MAKEUP_POWDER',
   'Velvet Blur SPF 25 Matte Setting Compact', 'velvet-blur-spf25-matte-setting-compact', 'VIS-MKP-CP-090',
   'Talc-free pressed setting powder with gentle mineral UV touch-up.',
   'Silky rice-starch and zinc oxide pressed compact blurs enlarged pores and refreshes midday oiliness without flashback.',
   ARRAY['oily', 'combination', 'normal'], ARRAY['Oil Control & Pores', 'Sun Protection'],
   '{"weight": "9.0 g", "finish": "Airbrushed Matte", "shelf_life": "36 months", "usage": "Setting & Midday Touch-Up", "how_to_use": "• Press enclosed puff or powder brush into compact\n• Tap off excess and press onto T-zone and under-eyes\n• Reapply lightly over shiny areas through the day", "key_ingredients": "• Oryza Sativa (Rice) Starch\n• Non-Nano Zinc Oxide\n• Squalane\n• Vitamin E"}'::JSONB,
   649.00, 549.00, TRUE, TRUE, TRUE, FALSE, 40),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'compact-powder', 'MAKEUP_POWDER',
   'Hyaluronic Silk Luminous Finishing Powder', 'hyaluronic-silk-luminous-finishing-powder', 'VIS-MKP-CP-091',
   'Non-drying baked finishing compact for normal and dry skin.',
   'Infused with hyaluronic acid and jojoba esters to set concealer softly without flat chalkiness or emphasizing dry patches.',
   ARRAY['dry', 'normal', 'sensitive'], ARRAY['Hydration & Dryness'],
   '{"weight": "8.5 g", "finish": "Soft Satin", "shelf_life": "36 months", "usage": "Dry-Skin Setting Powder", "how_to_use": "• Sweep a fluffy tapered brush lightly across the pan\n• Dust gently under eyes and around nose\n• Buff across cheeks for a soft-focus veil", "key_ingredients": "• Sodium Hyaluronate\n• Jojoba Esters\n• Synthetic Fluorphlogopite\n• Tapioca Starch"}'::JSONB,
   699.00, 589.00, TRUE, FALSE, FALSE, TRUE, 32),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'compact-powder', 'MAKEUP_POWDER',
   'Bamboo Charcoal Blot & Blur Pressed Powder', 'bamboo-charcoal-blot-blur-pressed-powder', 'VIS-MKP-CP-092',
   'Translucent oil-absorbing blotting compact for acne-prone skin.',
   'Weightless colourless pressed powder formulated with bamboo extract and kaolin to absorb excess sebum instantly on any skin tone.',
   ARRAY['oily', 'acne-prone', 'combination'], ARRAY['Oil Control & Pores'],
   '{"weight": "8.0 g", "finish": "Invisible Matte", "shelf_life": "36 months", "usage": "Shine Control", "how_to_use": "• Press puff gently onto oily forehead, nose, and chin\n• Blend lightly without dragging base makeup\n• Ideal for humid commutes and camera-ready touch-ups", "key_ingredients": "• Bambusa Arundinacea (Bamboo) Stem Extract\n• Kaolin Clay\n• Boron Nitride\n• Tea Tree Leaf Oil (trace)"}'::JSONB,
   549.00, 449.00, TRUE, FALSE, FALSE, FALSE, 46),

  -- blush (4)
  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'blush', 'MAKEUP',
   'Velvet Baked Mineral Powder Blush', 'velvet-baked-mineral-powder-blush', 'VIS-MKP-BL-093',
   'Silky baked powder blush with subtle sunlit satin dimension.',
   'Micro-milled baked pigments blend effortlessly without patchiness, delivering buildable warmth tailored to Indian skin tones.',
   ARRAY['normal', 'oily', 'combination', 'dry'], ARRAY['Dullness & Uneven Tone'],
   '{"weight": "6.0 g", "finish": "Satin Luminous", "shelf_life": "36 months", "usage": "Cheeks & Temple Sculpt", "how_to_use": "• Swirl an angled blush brush lightly onto the dome\n• Tap off excess on the back of your hand\n• Sweep onto apples of cheeks toward hairline", "key_ingredients": "• Jojoba Seed Oil\n• Vitamin E\n• Natural Mica\n• Mineral Iron Oxides"}'::JSONB,
   599.00, 499.00, TRUE, TRUE, FALSE, FALSE, 38),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'blush', 'MAKEUP',
   'Melting Cushion Cream Blush Stick', 'melting-cushion-cream-blush-stick', 'VIS-MKP-BL-094',
   'Creamy twist-up cheek stick infused with rosehip and squalane.',
   'Melts on skin contact for a seamless second-skin flush that never lifts foundation underneath.',
   ARRAY['dry', 'normal', 'combination'], ARRAY['Hydration & Dryness'],
   '{"weight": "6.5 g", "finish": "Dewy Skin", "shelf_life": "24 months", "usage": "On-the-Go Cheek Flush", "how_to_use": "• Swipe directly onto cheekbones or pick up with fingers\n• Tap upward with fingertips or a dense stippling brush\n• Dab a hint across the nose bridge for a sun-kissed look", "key_ingredients": "• Plant Squalane\n• Rosa Canina (Rosehip) Oil\n• Shea Butter\n• Candelilla Wax"}'::JSONB,
   549.00, 469.00, TRUE, FALSE, TRUE, TRUE, 40),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'blush', 'MAKEUP',
   'Soft-Focus Serum Gel Blush Drop', 'soft-focus-serum-gel-blush-drop', 'VIS-MKP-BL-095',
   'Long-wear serum gel blush with 10-hour humidity-proof pigment.',
   'One micro-drop delivers vibrant watercolour payoff that sets softly without feeling sticky in monsoon humidity.',
   ARRAY['oily', 'combination', 'normal'], ARRAY['Dullness & Uneven Tone'],
   '{"volume": "10 ml", "finish": "Soft-Focus Natural", "shelf_life": "24 months", "usage": "Long-Wear Cheek Colour", "how_to_use": "• Dispense half a pump onto the back of your hand\n• Dot onto cheeks using a synthetic brush or sponge\n• Blend immediately before it sets into a soft veil", "key_ingredients": "• Niacinamide\n• Sodium Hyaluronate\n• Rosewater Hydrosol\n• Coated Cheek Pigments"}'::JSONB,
   599.00, 499.00, TRUE, TRUE, FALSE, TRUE, 36),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'blush', 'MAKEUP',
   'Matte Silk Cheek Duo Palette', 'matte-silk-cheek-duo-palette', 'VIS-MKP-BL-096',
   'Coordinated matte blush and soft-glow topper compact.',
   'Pairs a velvety matte colour base with a fine pearl topper so you can switch from daytime matte to evening radiance effortlessly.',
   ARRAY['normal', 'oily', 'combination'], ARRAY[]::TEXT[],
   '{"weight": "8.0 g", "finish": "Matte + Satin Duo", "shelf_life": "36 months", "usage": "Custom Cheek Layering", "how_to_use": "• Sweep the matte shade onto cheeks for base colour\n• Tap the satin shade lightly on upper cheekbones\n• Swirl both together for a softly lit flush", "key_ingredients": "• Rice Starch\n• Sweet Almond Oil\n• Micronized Pearl\n• Mineral Pigments"}'::JSONB,
   749.00, 629.00, TRUE, FALSE, FALSE, FALSE, 28),

  -- eyeliner (4)
  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'eyeliner', 'MAKEUP',
   'Micro-Tip 0.1 mm Brown & Black Felt Eyeliner', 'micro-tip-01mm-felt-eyeliner', 'VIS-MKP-EL-097',
   'Ultra-fine flexible felt liner for crisp puppy wings and lash-line work.',
   'Quick-dry waterproof ink resists smudging on oily eyelids while offering pinpoint control for beginners and pros alike.',
   ARRAY['normal', 'oily', 'combination'], ARRAY[]::TEXT[],
   '{"volume": "1.0 ml", "tip": "0.1 mm Micro Felt", "finish": "Satin Matte", "shelf_life": "24 months", "usage": "Precision Winged Liner", "how_to_use": "• Shake gently cap-down before opening\n• Draw short strokes close to the upper lash root\n• Store horizontally with cap clicked shut", "key_ingredients": "• Carbon / Iron Oxide Pigments\n• Chamomile Extract\n• Glycerin\n• Film-Forming Polymers"}'::JSONB,
   449.00, 369.00, TRUE, TRUE, FALSE, TRUE, 48),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'eyeliner', 'MAKEUP',
   '24H Gel-Pot Waterproof Eyeliner with Brush', '24h-gel-pot-waterproof-eyeliner-with-brush', 'VIS-MKP-EL-098',
   'Rich whipped gel eyeliner pot in jet black with angled mini brush.',
   'Crease-proof, smudge-proof creamy gel glides smoothly over lids for graphic wings or smoked-out kohl looks.',
   ARRAY['oily', 'normal', 'combination'], ARRAY[]::TEXT[],
   '{"weight": "3.0 g", "finish": "Intense Matte Black", "shelf_life": "24 months", "usage": "Graphic & Smoked Eyeliner", "how_to_use": "• Dip enclosed fine brush lightly into the gel pot\n• Wipe excess on lid edge and glide across lash line\n• Close jar tightly immediately after use to prevent drying", "key_ingredients": "• Carbon Black Pigment\n• Candelilla Wax\n• Jojoba Esters\n• Vitamin E"}'::JSONB,
   549.00, 459.00, FALSE, FALSE, TRUE, FALSE, 35),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'eyeliner', 'MAKEUP',
   'Chamomile & Almond Glide Gel Kajal Pencil', 'chamomile-almond-glide-gel-kajal-pencil', 'VIS-MKP-EL-099',
   'Retractable waterproof gel kajal safe for sensitive eyes.',
   'One-stroke gel pencil in rich black and espresso tones that blends smoothly before locking in for 12 hours on the waterline.',
   ARRAY['sensitive', 'normal', 'dry'], ARRAY[]::TEXT[],
   '{"weight": "0.35 g", "finish": "Creamy Matte Gel", "shelf_life": "30 months", "usage": "Waterline & Smudgeable Liner", "how_to_use": "• Twist up 2 mm only to prevent tip breakage\n• Glide along lower waterline and upper tightline\n• Smudge within 15 seconds for a soft smoky halo", "key_ingredients": "• Prunus Amygdalus Dulcis (Almond) Oil\n• Chamomile Extract\n• Tocopherol\n• Rich Mineral Pigments"}'::JSONB,
   349.00, 289.00, TRUE, FALSE, TRUE, FALSE, 56),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'eyeliner', 'MAKEUP',
   'Metallic Shimmer Twist-Up Eye Definer', 'metallic-shimmer-twist-up-eye-definer', 'VIS-MKP-EL-100',
   'Creamy jewel-toned shimmer eye pencil for festive and evening looks.',
   'Glides effortlessly across lids without tugging, delivering luminous bronze, emerald, and plum shimmer in one pass.',
   ARRAY['normal', 'dry', 'combination'], ARRAY[]::TEXT[],
   '{"weight": "0.4 g", "finish": "Luminous Metallic", "shelf_life": "30 months", "usage": "Accent Liner & Inner Corner", "how_to_use": "• Trace along upper lash line or lower outer corner\n• Tap gently with a finger for a sheer shimmer wash\n• Pair with black mascara to make eye colour pop", "key_ingredients": "• Jojoba Seed Oil\n• Synthetic Fluorphlogopite\n• Vitamin E\n• Mineral Pearls"}'::JSONB,
   399.00, 329.00, TRUE, FALSE, FALSE, TRUE, 34),

  -- mascara (3)
  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'mascara', 'MAKEUP',
   'Castor & Peptide Sky-High Lengthening Mascara', 'castor-peptide-sky-high-lengthening-mascara', 'VIS-MKP-MS-101',
   'Flexible comb-brush mascara for fluttery, clump-free length.',
   'Infused with cold-pressed castor oil and biotinoyl peptide to condition lashes while delivering fanned-out definition all day.',
   ARRAY['normal', 'sensitive', 'dry'], ARRAY[]::TEXT[],
   '{"volume": "8.5 ml", "brush": "Tapered Silicone Comb", "finish": "Separated Length", "shelf_life": "18 months", "usage": "Daily Defined Lashes", "how_to_use": "• Place wand at the root of clean upper lashes\n• Wiggle gently side-to-side while sweeping upward\n• Use tapered tip vertically on lower lashes", "key_ingredients": "• Ricinus Communis (Castor) Seed Oil\n• Biotinoyl Tripeptide-1\n• Carnauba Wax\n• Carbon Black Pigment"}'::JSONB,
   649.00, 549.00, FALSE, TRUE, TRUE, FALSE, 44),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'mascara', 'MAKEUP',
   'Monsoon-Shield Waterproof Curl Mascara', 'monsoon-shield-waterproof-curl-mascara', 'VIS-MKP-MS-102',
   'Humidity-proof curl-locking mascara with curved lift brush.',
   'Lightweight wax-gel formula holds a lifted curl through rain, humidity, and long workdays without flaking or smudging.',
   ARRAY['oily', 'combination', 'normal'], ARRAY[]::TEXT[],
   '{"volume": "8.0 ml", "waterproof": "Yes", "finish": "Lifted Black", "shelf_life": "18 months", "usage": "Waterproof Curl Hold", "how_to_use": "• Hold curved brush against lash roots for 3 seconds\n• Sweep upward in two thin coats\n• Remove gently at night with an oil-based cleanser", "key_ingredients": "• Beeswax Alternative (Rice Bran Wax)\n• Panthenol\n• Shea Butter\n• Intense Black Pigments"}'::JSONB,
   699.00, 589.00, FALSE, FALSE, FALSE, TRUE, 38),

  ('velvet-rose-cosmetics', 'makeup-and-cosmetics', 'mascara', 'MAKEUP',
   'Feather-Soft Lash & Brow Conditioning Clear Gel', 'feather-soft-lash-brow-clear-gel', 'VIS-MKP-MS-103',
   'Clear grooming gel for natural glossy lashes and feathered brows.',
   'Panthenol- and aloe-infused non-flaking transparent gel lifts bare lashes softly and sets brow hairs neatly in place.',
   ARRAY['sensitive', 'normal', 'oily', 'dry'], ARRAY[]::TEXT[],
   '{"volume": "7.5 ml", "shade": "Clear", "finish": "Natural Gloss", "shelf_life": "18 months", "usage": "No-Makeup Lash & Brow Grooming", "how_to_use": "• Comb through bare lashes for subtle curl and sheen\n• Brush upward through eyebrows to shape and hold\n• Can double as a lash primer under black mascara", "key_ingredients": "• D-Panthenol\n• Aloe Vera Extract\n• Hydrolyzed Oat Protein\n• Glycerin"}'::JSONB,
   449.00, 369.00, FALSE, FALSE, FALSE, TRUE, 42),

  -- === HAIRCARE (17 new products across 5 subcategories) ===
  -- shampoo (4)
  ('silk-and-root', 'haircare', 'shampoo', 'HAIRCARE_ESSENTIALS',
   'Onion Black Seed & Redensyl Strengthening Shampoo', 'onion-black-seed-redensyl-shampoo', 'VIS-HAR-SH-104',
   'Sulfate-free botanical shampoo for weak, breakage-prone strands.',
   'Combines cold-pressed red onion seed extract, kalonji oil, and plant amino acids to cleanse gently while helping reduce breakage from brushing.',
   ARRAY['normal', 'dry', 'combination'], ARRAY['Hydration & Dryness'],
   '{"volume": "250 ml / 500 ml", "sulfate_free": "Yes", "finish": "Soft & Resilient", "shelf_life": "24 months", "usage": "2-3 times weekly", "how_to_use": "• Wet hair thoroughly with lukewarm water\n• Massage shampoo into scalp with fingertips for 60 seconds\n• Rinse completely and follow with conditioner", "key_ingredients": "• Allium Cepa (Red Onion) Seed Extract\n• Nigella Sativa (Black Seed) Oil\n• Hydrolyzed Wheat Protein\n• Panthenol"}'::JSONB,
   599.00, 499.00, TRUE, TRUE, TRUE, FALSE, 44),

  ('veda-botanics', 'haircare', 'shampoo', 'HAIRCARE_ESSENTIALS',
   'Tea Tree, Salicylic & Neem Scalp Clarity Shampoo', 'tea-tree-salicylic-neem-scalp-clarity-shampoo', 'VIS-HAR-SH-105',
   'Cooling clarifying wash for oily, buildup-prone scalps.',
   'Pairs 1% salicylic acid with Australian tea tree oil and neem leaf extract to lift excess scalp sebum and styling residue comfortably.',
   ARRAY['oily', 'combination'], ARRAY['Oil Control & Pores'],
   '{"volume": "250 ml", "sulfate_free": "Yes", "finish": "Fresh Airy Scalp", "shelf_life": "24 months", "usage": "1-2 times weekly", "how_to_use": "• Apply directly along scalp partings on wet hair\n• Work into a gentle lather and wait 1-2 minutes\n• Rinse well and condition mid-lengths to ends", "key_ingredients": "• Salicylic Acid (1%)\n• Melaleuca Alternifolia (Tea Tree) Oil\n• Neem Leaf Extract\n• Peppermint Hydrosol"}'::JSONB,
   549.00, 459.00, FALSE, FALSE, TRUE, FALSE, 38),

  ('silk-and-root', 'haircare', 'shampoo', 'HAIRCARE_ESSENTIALS',
   'Rice Water & Keratin Curl-Defining Wash', 'rice-water-keratin-curl-defining-wash', 'VIS-HAR-SH-106',
   'Low-lather moisturizing cleanser tailored for wavy and curly hair.',
   'Silicone- and sulfate-free cleanser enriched with fermented rice water and flaxseed to cleanse curls without stripping natural bounce.',
   ARRAY['dry', 'normal'], ARRAY['Hydration & Dryness'],
   '{"volume": "250 ml / 500 ml", "sulfate_free": "Yes", "finish": "Bouncy & Defined", "shelf_life": "24 months", "usage": "Weekly or Co-Wash Alternate", "how_to_use": "• Emulsify shampoo with water between wet palms\n• Cleanse scalp gently using finger pads\n• Smooth suds down lengths and detangle in shower", "key_ingredients": "• Fermented Rice Water\n• Linum Usitatissimum (Flaxseed) Extract\n• Plant Keratin\n• Shea Esters"}'::JSONB,
   629.00, 529.00, TRUE, TRUE, FALSE, TRUE, 32),

  ('veda-botanics', 'haircare', 'shampoo', 'HAIRCARE_ESSENTIALS',
   'Shikakai, Reetha & Amla Heritage Mild Wash', 'shikakai-reetha-amla-heritage-mild-wash', 'VIS-HAR-SH-107',
   'Gentle everyday herbal cleanser for natural shine and softness.',
   'Modern pH-balanced liquid interpretation of traditional Indian hair-wash pods with shikakai, soapnut, and amla.',
   ARRAY['normal', 'sensitive', 'dry'], ARRAY[]::TEXT[],
   '{"volume": "250 ml", "sulfate_free": "Yes", "finish": "Natural Gloss", "shelf_life": "24 months", "usage": "Everyday Gentle Wash", "how_to_use": "• Dilute 1-2 pumps with a splash of water in a mug or palm\n• Massage smoothly across wet scalp and hair\n• Rinse thoroughly with cool or lukewarm water", "key_ingredients": "• Acacia Concinna (Shikakai) Extract\n• Sapindus Mukorossi (Reetha) Extract\n• Phyllanthus Emblica (Amla)\n• Hibiscus Extract"}'::JSONB,
   449.00, 379.00, FALSE, FALSE, FALSE, FALSE, 46),

  -- conditioner (3)
  ('silk-and-root', 'haircare', 'conditioner', 'HAIRCARE_TREATMENTS',
   'Hyaluronic & Hibiscus Weightless Moisture Conditioner', 'hyaluronic-hibiscus-weightless-conditioner', 'VIS-HAR-CD-108',
   'Silicone-free hydrating conditioner for fine or flat-prone hair.',
   'Delivers slip and detangling softness with hibiscus mucilage and hyaluronic acid without weighing down fine strands.',
   ARRAY['normal', 'oily', 'combination'], ARRAY['Hydration & Dryness'],
   '{"volume": "250 ml / 500 ml", "silicone_free": "Yes", "finish": "Weightless Bounce", "shelf_life": "24 months", "usage": "Every Wash", "how_to_use": "• Squeeze excess water from freshly shampooed hair\n• Glide evenly from ear-level down to ends\n• Leave for 2-3 minutes, detangle, and rinse clean", "key_ingredients": "• Hibiscus Sabdariffa Flower Extract\n• Sodium Hyaluronate\n• Sweet Almond Protein\n• Pro-Vitamin B5"}'::JSONB,
   549.00, 469.00, TRUE, TRUE, FALSE, TRUE, 36),

  ('silk-and-root', 'haircare', 'conditioner', 'HAIRCARE_TREATMENTS',
   'Shea Butter & Flaxseed Curl Leave-In Conditioner', 'shea-butter-flaxseed-curl-leave-in-conditioner', 'VIS-HAR-CD-109',
   'Creamy no-rinse detangling cream for wavy, curly, and coily hair.',
   'Locks in moisture after showering, tames halo frizz, and defines natural curl clumps with organic shea and flaxseed gel.',
   ARRAY['dry', 'normal'], ARRAY['Hydration & Dryness'],
   '{"volume": "200 ml", "type": "Leave-In Cream", "finish": "Soft Defined Curls", "shelf_life": "24 months", "usage": "Post-Wash Styling", "how_to_use": "• Rake a coin-sized amount through soaking wet hair\n• Scrunch upward in sections to encourage curl formation\n• Air-dry or diffuse on low heat", "key_ingredients": "• Butyrospermum Parkii (Shea) Butter\n• Golden Flaxseed Extract\n• Coconut Milk\n• Vegetable Glycerin"}'::JSONB,
   599.00, 499.00, FALSE, FALSE, TRUE, FALSE, 34),

  ('veda-botanics', 'haircare', 'conditioner', 'HAIRCARE_TREATMENTS',
   'Bhringraj & Coconut Milk Nourishing Conditioner', 'bhringraj-coconut-milk-nourishing-conditioner', 'VIS-HAR-CD-110',
   'Creamy everyday conditioner for dry, rough, or sun-exposed lengths.',
   'Softens brittle ends with cold-pressed coconut milk, bhringraj, and vitamin E for smoother wet-combing.',
   ARRAY['dry', 'normal'], ARRAY['Hydration & Dryness'],
   '{"volume": "200 ml", "paraben_free": "Yes", "finish": "Silky Soft", "shelf_life": "24 months", "usage": "After Shampooing", "how_to_use": "• Apply generously along damp mid-lengths and tips\n• Finger-comb gently to distribute evenly\n• Rinse thoroughly after 3 minutes", "key_ingredients": "• Cocos Nucifera (Coconut) Milk\n• Eclipta Alba (Bhringraj) Extract\n• Tocopherol (Vitamin E)\n• Aloe Juice"}'::JSONB,
   499.00, 419.00, FALSE, FALSE, FALSE, FALSE, 40),

  -- hair-oil (4)
  ('silk-and-root', 'haircare', 'hair-oil', 'HAIRCARE_ESSENTIALS',
   'Rosemary & Peppermint Scalp Stimulating Oil', 'rosemary-peppermint-scalp-stimulating-oil', 'VIS-HAR-HO-111',
   'Lightweight pre-wash scalp oil blended with French rosemary essential oil.',
   'Balanced in lightweight fractionated coconut and pumpkin seed oils for soothing pre-shampoo scalp massages.',
   ARRAY['normal', 'oily', 'combination'], ARRAY[]::TEXT[],
   '{"volume": "100 ml / 200 ml", "extraction": "Cold-Infused", "finish": "Easy-Rinse Light Oil", "shelf_life": "24 months", "usage": "Pre-Wash 2x Weekly", "how_to_use": "• Use dropper or nozzle to apply along scalp sections\n• Massage gently in circular motions for 5 minutes\n• Leave for 1-2 hours or overnight before shampooing", "key_ingredients": "• Rosmarinus Officinalis (Rosemary) Oil\n• Cucurbita Pepo (Pumpkin) Seed Oil\n• Mentha Piperita (Peppermint) Oil\n• Caprylic/Capric Triglyceride"}'::JSONB,
   649.00, 549.00, TRUE, TRUE, TRUE, FALSE, 48),

  ('veda-botanics', 'haircare', 'hair-oil', 'HAIRCARE_ESSENTIALS',
   'Neem, Tea Tree & Camphor Clarifying Scalp Oil', 'neem-tea-tree-camphor-clarifying-scalp-oil', 'VIS-HAR-HO-112',
   'Cooling herbal oil blend for dry, flaky, or seasonal scalp comfort.',
   'Infuses cold-pressed sesame and neem oil with cooling camphor and tea tree to soothe seasonal scalp dryness.',
   ARRAY['dry', 'sensitive', 'normal'], ARRAY['Redness & Sensitivity'],
   '{"volume": "100 ml", "extraction": "Traditional Cold-Pressed", "finish": "Soothing Herbal", "shelf_life": "24 months", "usage": "Pre-Wash Massage", "how_to_use": "• Warm 1-2 teaspoons slightly between palms\n• Part hair and massage gently onto scalp\n• Wash out after 60 minutes with a mild shampoo", "key_ingredients": "• Azadirachta Indica (Neem) Oil\n• Sesamum Indicum (Sesame) Seed Oil\n• Tea Tree Essential Oil\n• Natural Camphor"}'::JSONB,
   549.00, 449.00, FALSE, FALSE, FALSE, TRUE, 36),

  ('silk-and-root', 'haircare', 'hair-oil', 'HAIRCARE_ESSENTIALS',
   'Moroccan Argan & Marula Silky Lengths Oil', 'moroccan-argan-marula-silky-lengths-oil', 'VIS-HAR-HO-113',
   'Rich glossing oil for coarse, colour-treated, or heat-dried hair ends.',
   'Cold-pressed argan and African marula oils seal split-looking ends and boost luminous shine before or after washing.',
   ARRAY['dry', 'normal'], ARRAY['Hydration & Dryness'],
   '{"volume": "100 ml", "extraction": "Virgin Cold-Pressed", "finish": "Rich Gloss", "shelf_life": "24 months", "usage": "Pre-Wash or 2-Drop Finisher", "how_to_use": "• Apply 1-2 drops onto damp ends to tame frizz\n• Or massage generously as an overnight length mask\n• Comb gently with a wide-tooth wooden comb", "key_ingredients": "• Argania Spinosa (Argan) Kernel Oil\n• Sclerocarya Birrea (Marula) Seed Oil\n• Sweet Almond Oil\n• Vitamin E"}'::JSONB,
   749.00, 629.00, FALSE, TRUE, FALSE, FALSE, 30),

  ('veda-botanics', 'haircare', 'hair-oil', 'HAIRCARE_ESSENTIALS',
   'Black Castor & Brahmi Overnight Root Elixir', 'black-castor-brahmi-overnight-root-elixir', 'VIS-HAR-HO-114',
   'Nutrient-dense traditional root oil for thick, coarse hair textures.',
   'Blends Jamaican-style roasted castor oil with brahmi and fenugreek (methi) seed infusion to deeply coat dry strands.',
   ARRAY['dry'], ARRAY['Hydration & Dryness'],
   '{"volume": "150 ml", "extraction": "Slow Herbal Infusion", "finish": "Rich Viscous Oil", "shelf_life": "24 months", "usage": "Weekly Overnight Ritual", "how_to_use": "• Mix a few drops with lighter oil or apply directly to roots\n• Massage slowly for 5-8 minutes to warm the scalp\n• Braid hair loosely overnight and shampoo twice in morning", "key_ingredients": "• Ricinus Communis (Black Castor) Oil\n• Bacopa Monnieri (Brahmi)\n• Trigonella Foenum-Graecum (Fenugreek)\n• Virgin Coconut Oil"}'::JSONB,
   599.00, 499.00, FALSE, FALSE, TRUE, FALSE, 35),

  -- hair-masks (3)
  ('silk-and-root', 'haircare', 'hair-masks', 'HAIRCARE_TREATMENTS',
   'Peptide & Plant Keratin Bond-Care Hair Mask', 'peptide-plant-keratin-bond-care-mask', 'VIS-HAR-HM-115',
   'Restorative protein-rich mask for bleached, coloured, or heat-styled hair.',
   'Hydrolyzed pea peptides and plant keratin help reinforce fragile cuticles and restore elastic bounce in 10 minutes.',
   ARRAY['dry', 'normal'], ARRAY['Hydration & Dryness'],
   '{"weight": "200 g", "key_actives": "Pea Peptides, Plant Keratin, Ceramides", "finish": "Resilient Silk", "shelf_life": "24 months", "usage": "Once Weekly", "how_to_use": "• Apply generously to towel-dried hair after shampooing\n• Focus on damaged mid-lengths and dry tips\n• Leave for 10 minutes under a shower cap, then rinse", "key_ingredients": "• Hydrolyzed Pea Protein\n• Phytokeratin\n• Ceramide NG\n• Argan Oil"}'::JSONB,
   849.00, 719.00, FALSE, TRUE, TRUE, TRUE, 30),

  ('veda-botanics', 'haircare', 'hair-masks', 'HAIRCARE_TREATMENTS',
   'Banana, Avocado & Honey Frizz-Taming Hair Spa', 'banana-avocado-honey-hair-spa-mask', 'VIS-HAR-HM-116',
   'Ultra-creamy botanical hair spa cream for rough, frizzy hair.',
   'Whipped avocado butter, banana pulp extract, and raw honey deeply soften coarse hair and reduce static flyaways.',
   ARRAY['dry', 'normal'], ARRAY['Hydration & Dryness'],
   '{"weight": "250 g", "key_actives": "Avocado Butter, Banana Extract, Honey", "finish": "Velvet Smooth", "shelf_life": "24 months", "usage": "Weekly Hair Spa", "how_to_use": "• Section damp shampooed hair and coat evenly\n• Wrap with a warm damp towel for 10-15 minutes\n• Rinse thoroughly with cool water to seal shine", "key_ingredients": "• Persea Gratissima (Avocado) Butter\n• Musa Sapientum (Banana) Extract\n• Wild Honey\n• Coconut Cream"}'::JSONB,
   699.00, 579.00, FALSE, FALSE, FALSE, FALSE, 32),

  ('silk-and-root', 'haircare', 'hair-masks', 'HAIRCARE_TREATMENTS',
   'Rosemary & Clay Pre-Wash Scalp Detox Mask', 'rosemary-clay-pre-wash-scalp-detox-mask', 'VIS-HAR-HM-117',
   'Cooling kaolin and rosemary scalp scrub-mask for weekly reset.',
   'Gently lifts dry sweat, pollution, and dry-shampoo buildup before cleansing, leaving roots refreshed and airy.',
   ARRAY['oily', 'combination', 'normal'], ARRAY['Oil Control & Pores'],
   '{"weight": "150 g", "key_actives": "White Kaolin, Rosemary, Salicylic Acid", "finish": "Clean Lifted Roots", "shelf_life": "24 months", "usage": "Once Weekly Pre-Shampoo", "how_to_use": "• Apply to damp scalp in sections before shampooing\n• Massage gently for 2 minutes and rest for 5 minutes\n• Rinse out thoroughly and follow with your regular shampoo", "key_ingredients": "• White Kaolin Clay\n• Rosemary Leaf Oil\n• Salicylic Acid (0.5%)\n• Aloe Vera Gel"}'::JSONB,
   649.00, 549.00, FALSE, FALSE, FALSE, TRUE, 26),

  -- hair-serums (3)
  ('silk-and-root', 'haircare', 'hair-serums', 'HAIRCARE_TREATMENTS',
   'Redensyl & Rosemary Water-Based Scalp Serum', 'redensyl-rosemary-water-scalp-serum', 'VIS-HAR-HS-118',
   'Zero-oil overnight leave-in scalp tonic for fuller-looking hair density.',
   'Fast-drying aqueous serum combining 3% Redensyl, rosemary extract, and caffeine that absorbs cleanly with zero greasy residue.',
   ARRAY['oily', 'normal', 'dry', 'combination'], ARRAY[]::TEXT[],
   '{"volume": "50 ml", "texture": "Water-Light Drops", "finish": "Non-Greasy Leave-In", "shelf_life": "24 months", "usage": "Nightly Leave-In", "how_to_use": "• Part clean dry or damp hair across crown and hairline\n• Apply 1 full dropper directly onto scalp\n• Massage with fingertips for 60 seconds; do not rinse", "key_ingredients": "• Redensyl Complex (3%)\n• Rosemary Leaf Extract\n• Caffeine\n• Biotinoyl Tripeptide-1"}'::JSONB,
   799.00, 679.00, FALSE, TRUE, TRUE, TRUE, 42),

  ('silk-and-root', 'haircare', 'hair-serums', 'HAIRCARE_TREATMENTS',
   'Heat-Protect 230C Rosehip & Argan Blowout Serum', 'heat-protect-230c-rosehip-argan-serum', 'VIS-HAR-HS-119',
   'Weightless thermal-shield serum for blow-drying and flat-iron styling.',
   'Coats hair shafts evenly to shield against heat styling tools up to 230C while locking in a glossy, humidity-resistant finish.',
   ARRAY['normal', 'dry', 'combination'], ARRAY['Hydration & Dryness'],
   '{"volume": "75 ml", "heat_protection": "Up to 230 C", "finish": "Mirror Smooth", "shelf_life": "24 months", "usage": "Before Heat Styling", "how_to_use": "• Pump 1-2 drops onto palms and rub together\n• Glide over towel-dried hair before blow-drying\n• Smooth half a drop on dry ends after straightening", "key_ingredients": "• Argania Spinosa Kernel Oil\n• Rosa Canina (Rosehip) Oil\n• Hydrolyzed Silk Amino Acids\n• Vitamin E"}'::JSONB,
   549.00, 459.00, FALSE, FALSE, FALSE, FALSE, 36),

  ('veda-botanics', 'haircare', 'hair-serums', 'HAIRCARE_TREATMENTS',
   'Hibiscus & Aloe Anti-Humidity Curl Gloss Serum', 'hibiscus-aloe-anti-humidity-curl-serum', 'VIS-HAR-HS-120',
   'Botanical silicone-free serum to scrunch out crunch and tame frizz.',
   'Softens curl cast and seals moisture into wavy and curly textures during humid monsoon weather without heavy buildup.',
   ARRAY['dry', 'normal'], ARRAY['Hydration & Dryness'],
   '{"volume": "50 ml", "silicone_free": "Yes", "finish": "Soft Glossy Curls", "shelf_life": "24 months", "usage": "Post-Dry Curl Scrunch", "how_to_use": "• Spread 2-3 drops across palms once hair is 100% dry\n• Gently scrunch curls upward to break gel cast\n• Smooth remaining serum over stray flyaways", "key_ingredients": "• Hibiscus Flower Oil\n• Olive-Derived Squalane\n• Jojoba Seed Oil\n• Sweet Almond Oil"}'::JSONB,
   499.00, 419.00, FALSE, FALSE, FALSE, TRUE, 30),

  -- === BODY CARE (16 new products across 5 subcategories) ===
  -- body-lotion (4)
  ('sora-body-atelier', 'body-care', 'body-lotion', 'SKINCARE_BODY',
   '5% Niacinamide + Kojic Even-Tone Body Lotion', 'niacinamide-5-kojic-even-tone-body-lotion', 'VIS-BDY-BL-121',
   'Fast-absorbing brightening body milk for sun-tanned arms and legs.',
   'Combines 5% niacinamide with kojic dipalmitate and licorice extract to visibly brighten uneven skin tone without sticky film.',
   ARRAY['normal', 'combination', 'dry'], ARRAY['Dullness & Uneven Tone', 'Hydration & Dryness'],
   '{"volume": "250 ml / 400 ml", "key_actives": "5% Niacinamide, Kojic Acid, Licorice", "finish": "Velvet Dry-Touch", "shelf_life": "24 months", "usage": "Daily Post-Shower", "how_to_use": "• Smooth generously over clean arms, legs, and neck\n• Focus on elbows, knees, and sun-exposed areas\n• Pair with body SPF during daytime sun exposure", "key_ingredients": "• Niacinamide (5%)\n• Kojic Acid Dipalmitate\n• Licorice Root Extract\n• Shea Butter"}'::JSONB,
   549.00, 469.00, TRUE, TRUE, TRUE, TRUE, 46),

  ('sora-body-atelier', 'body-care', 'body-lotion', 'SKINCARE_BODY',
   '2% Salicylic & Lactic Smoothing Body Milk', 'salicylic-2-lactic-smoothing-body-milk', 'VIS-BDY-BL-122',
   'Gentle exfoliating body lotion for bumpy skin and congested shoulders.',
   'Dual-acid lotion with 2% salicylic acid and 5% lactic acid helps soften rough patches on upper arms, thighs, and back.',
   ARRAY['oily', 'combination', 'acne-prone', 'normal'], ARRAY['Blemishes & Breakouts', 'Dullness & Uneven Tone'],
   '{"volume": "200 ml", "key_actives": "2% Salicylic Acid, 5% Lactic Acid, Ceramides", "finish": "Lightweight Satin", "shelf_life": "24 months", "usage": "Evening Body Care", "how_to_use": "• Apply onto clean dry skin 3-4 evenings a week\n• Focus on upper arms, back, or rough heels\n• Apply sunscreen on exposed areas during the day", "key_ingredients": "• Salicylic Acid (2%)\n• Lactic Acid (5%)\n• Ceramide NP\n• Aloe Vera Juice"}'::JSONB,
   599.00, 499.00, FALSE, TRUE, FALSE, FALSE, 36),

  ('kora-minimal', 'body-care', 'body-lotion', 'SKINCARE_BODY',
   'Oat & Urea 5% Fragrance-Free Barrier Body Lotion', 'oat-urea-5-fragrance-free-body-lotion', 'VIS-BDY-BL-123',
   'Calming fragrance-free daily lotion for very dry, itchy-feeling skin.',
   'Colloidal oat, 5% urea, and squalane replenish lasting hydration without essential oils or synthetic fragrance.',
   ARRAY['dry', 'sensitive', 'normal'], ARRAY['Hydration & Dryness', 'Redness & Sensitivity'],
   '{"volume": "300 ml", "fragrance_free": "Yes", "finish": "Comforting Non-Greasy", "shelf_life": "24 months", "usage": "Daily Morning & Night", "how_to_use": "• Apply within 3 minutes of stepping out of the shower\n• Massage liberally onto damp skin until absorbed\n• Reapply to extra-dry shins or elbows anytime", "key_ingredients": "• Urea (5%)\n• Colloidal Oatmeal\n• Plant Squalane\n• Panthenol"}'::JSONB,
   549.00, 459.00, FALSE, FALSE, FALSE, TRUE, 32),

  ('veda-botanics', 'body-care', 'body-lotion', 'SKINCARE_BODY',
   'Aloe & Sandalwood Cooling Summer Body Gel-Lotion', 'aloe-sandalwood-cooling-body-gel-lotion', 'VIS-BDY-BL-124',
   'Featherlight water-gel body moisturizer for hot, humid days.',
   'Chilled-feeling gel-lotion infused with fresh aloe juice, sandalwood extract, and cucumber to hydrate without sweating off.',
   ARRAY['oily', 'normal', 'combination'], ARRAY['Hydration & Dryness'],
   '{"volume": "250 ml", "texture": "Cooling Gel-Lotion", "finish": "Zero-Stickiness", "shelf_life": "24 months", "usage": "Humid Weather Hydration", "how_to_use": "• Pump onto damp arms and legs after morning shower\n• Smooth lightly—absorbs in under 10 seconds\n• Store in refrigerator for an extra-cooling summer treat", "key_ingredients": "• Aloe Barbadensis Juice\n• Santalum Album Extract\n• Cucumber Water\n• Hyaluronic Acid"}'::JSONB,
   429.00, 359.00, FALSE, FALSE, FALSE, FALSE, 44),

  -- body-wash (3)
  ('sora-body-atelier', 'body-care', 'body-wash', 'SKINCARE_BODY',
   '1% Salicylic + Tea Tree Clarifying Body Wash', 'salicylic-1-tea-tree-clarifying-body-wash', 'VIS-BDY-BW-125',
   'Refreshing gel shower cleanser for sweaty, breakout-prone backs and chests.',
   'Soap-free body wash with 1% salicylic acid, tea tree hydrosol, and glycerin to keep pores clear post-workout.',
   ARRAY['oily', 'acne-prone', 'combination'], ARRAY['Blemishes & Breakouts', 'Oil Control & Pores'],
   '{"volume": "250 ml", "sulfate_free": "Yes", "finish": "Crisp Clean", "shelf_life": "24 months", "usage": "Daily or Post-Workout", "how_to_use": "• Lather generously on a soft washcloth or loofah\n• Massage over chest, back, and shoulders for 30 seconds\n• Rinse thoroughly with lukewarm water", "key_ingredients": "• Salicylic Acid (1%)\n• Tea Tree Hydrosol\n• Niacinamide\n• Vegetable Glycerin"}'::JSONB,
   479.00, 399.00, FALSE, TRUE, TRUE, TRUE, 48),

  ('sora-body-atelier', 'body-care', 'body-wash', 'SKINCARE_BODY',
   'Rose & Oat Milk Cream Shower Oil-Wash', 'rose-oat-milk-cream-shower-oil-wash', 'VIS-BDY-BW-126',
   'Milky conditioning shower wash for dry, winter-parched skin.',
   'Enriched with sweet almond oil, oat milk, and damask rose water to cleanse gently while leaving skin velvety soft.',
   ARRAY['dry', 'sensitive', 'normal'], ARRAY['Hydration & Dryness', 'Redness & Sensitivity'],
   '{"volume": "300 ml", "sulfate_free": "Yes", "finish": "Silky Soft", "shelf_life": "24 months", "usage": "Daily Conditioning Shower", "how_to_use": "• Pour onto wet hands or sponge and massage into creamy milk\n• Glide across damp skin and shave-friendly zones\n• Rinse cleanly and pat dry", "key_ingredients": "• Oat Kernel Milk\n• Sweet Almond Oil\n• Rosa Damascena Water\n• Shea Esters"}'::JSONB,
   499.00, 419.00, FALSE, FALSE, FALSE, FALSE, 38),

  ('veda-botanics', 'body-care', 'body-wash', 'SKINCARE_BODY',
   'Eucalyptus, Mint & Lemongrass Awakening Body Wash', 'eucalyptus-mint-lemongrass-body-wash', 'VIS-BDY-BW-127',
   'Crisp spa-like aromatic shower gel with cooling menthol.',
   'Botanical essential oils of Nilgiri eucalyptus, peppermint, and lemongrass refresh tired muscles and uplift morning routines.',
   ARRAY['normal', 'oily', 'combination'], ARRAY[]::TEXT[],
   '{"volume": "250 ml", "sulfate_free": "Yes", "finish": "Invigorating Fresh", "shelf_life": "24 months", "usage": "Morning Shower", "how_to_use": "• Apply a coin-sized pour onto wet loofah\n• Breathe in the herbal steam while lathering\n• Rinse thoroughly with cool or warm water", "key_ingredients": "• Eucalyptus Globulus Oil\n• Cymbopogon (Lemongrass) Oil\n• Peppermint Extract\n• Aloe Vera"}'::JSONB,
   429.00, 349.00, FALSE, FALSE, FALSE, TRUE, 40),

  -- body-scrubs (3)
  ('sora-body-atelier', 'body-care', 'body-scrubs', 'SKINCARE_BODY',
   'Himalayan Pink Salt & Sweet Orange Polishing Scrub', 'himalayan-pink-salt-sweet-orange-scrub', 'VIS-BDY-BS-128',
   'Mineral-rich oil scrub with fine pink salt and jojoba oil.',
   'Buffs dry knees, elbows, and heels while sweet orange and jojoba oils melt into a nourishing post-rinse satin veil.',
   ARRAY['normal', 'dry', 'combination'], ARRAY['Dullness & Uneven Tone', 'Hydration & Dryness'],
   '{"weight": "250 g", "exfoliant": "Fine Himalayan Pink Salt", "finish": "Nourished Glow", "shelf_life": "24 months", "usage": "1-2 times weekly", "how_to_use": "• Stir jar gently if natural oils settle on top\n• Massage in gentle circles onto wet skin in the shower\n• Rinse thoroughly; skip lotion if you love the oil finish", "key_ingredients": "• Fine Himalayan Pink Salt\n• Simmondsia Chinensis (Jojoba) Oil\n• Citrus Sinensis (Sweet Orange) Oil\n• Vitamin E"}'::JSONB,
   649.00, 549.00, FALSE, TRUE, FALSE, FALSE, 30),

  ('veda-botanics', 'body-care', 'body-scrubs', 'SKINCARE_BODY',
   'Turmeric, Ubtan & Chickpea Radiance Body Polish', 'turmeric-ubtan-chickpea-radiance-body-polish', 'VIS-BDY-BS-129',
   'Modern creamy ubtan scrub with fine walnut shell and saffron.',
   'Inspired by celebratory Indian ubtan rituals, this non-messy cream polish gently buffs dullness without staining towels.',
   ARRAY['normal', 'combination', 'dry'], ARRAY['Dullness & Uneven Tone'],
   '{"weight": "200 g", "exfoliant": "Chickpea Flour & Fine Walnut Powder", "finish": "Smooth Radiant", "shelf_life": "24 months", "usage": "Twice Weekly", "how_to_use": "• Apply onto damp arms, legs, and back\n• Massage gently for 2-3 minutes\n• Rinse cleanly with warm water", "key_ingredients": "• Besan (Chickpea Flour)\n• Kasturi Manjal (Wild Turmeric)\n• Fine Walnut Shell Powder\n• Rosewater & Sweet Almond Oil"}'::JSONB,
   549.00, 459.00, FALSE, FALSE, TRUE, TRUE, 36),

  ('sora-body-atelier', 'body-care', 'body-scrubs', 'SKINCARE_BODY',
   'AHA & Pumice Ingrown-Care Bikini & Body Scrub', 'aha-pumice-ingrown-care-body-scrub', 'VIS-BDY-BS-130',
   'Micro-pumice and 2% glycolic exfoliant for smooth underarms and legs.',
   'Combines gentle physical micro-pumice with mild glycolic acid to refine rough texture and prep skin before shaving or waxing.',
   ARRAY['normal', 'oily', 'combination'], ARRAY['Dullness & Uneven Tone'],
   '{"weight": "175 g", "exfoliant": "Volcanic Micro-Pumice + 2% Glycolic", "finish": "Ultra-Smooth", "shelf_life": "24 months", "usage": "2x Weekly Pre-Shave", "how_to_use": "• Massage gently onto wet legs or underarms 1 day before shaving\n• Avoid broken or freshly waxed skin\n• Rinse cleanly and follow with fragrance-free lotion", "key_ingredients": "• Fine Volcanic Pumice\n• Glycolic Acid (2%)\n• Chamomile Extract\n• Glycerin"}'::JSONB,
   599.00, 499.00, FALSE, FALSE, FALSE, TRUE, 28),

  -- hand-cream (3)
  ('sora-body-atelier', 'body-care', 'hand-cream', 'SKINCARE_BODY',
   'Matcha, Ceramide & Shea Fast-Absorb Hand Cream', 'matcha-ceramide-shea-hand-cream', 'VIS-BDY-HC-131',
   'Keyboard-friendly matte-finish hand balm with 10% shea butter.',
   'Sinks into knuckles and cuticles in seconds without leaving greasy fingerprints on phones or laptops.',
   ARRAY['dry', 'normal', 'sensitive'], ARRAY['Hydration & Dryness'],
   '{"weight": "50 g", "finish": "Matte Dry-Touch", "shelf_life": "24 months", "usage": "Desk & Travel Daily", "how_to_use": "• Squeeze a pea-sized ribbon onto backs of hands\n• Rub backs together first, then massage cuticles\n• Reapply after frequent handwashing", "key_ingredients": "• Shea Butter (10%)\n• Ceramide NP\n• Matcha Green Tea Extract\n• Tapioca Starch"}'::JSONB,
   329.00, 279.00, FALSE, FALSE, TRUE, FALSE, 55),

  ('veda-botanics', 'body-care', 'hand-cream', 'SKINCARE_BODY',
   'Jasmine & Kokum Overnight Hand & Cuticle Mask', 'jasmine-kokum-overnight-hand-cuticle-mask', 'VIS-BDY-HC-132',
   'Intensive aromatic hand salve with pure Indian kokum butter.',
   'Richer restorative cream scented delicately with Madurai mogra jasmine to rescue dry cuticles overnight.',
   ARRAY['dry', 'normal'], ARRAY['Hydration & Dryness'],
   '{"weight": "60 g", "finish": "Rich Cushion Balm", "shelf_life": "24 months", "usage": "Evening & Dry Winters", "how_to_use": "• Massage a generous layer into hands and nail beds before sleep\n• Concentrate around dry cuticles and knuckles\n• Wake up to noticeably softer hands", "key_ingredients": "• Garcinia Indica (Kokum) Butter\n• Jasminum Sambac Extract\n• Sweet Almond Oil\n• Vitamin E"}'::JSONB,
   349.00, 289.00, FALSE, FALSE, FALSE, TRUE, 42),

  ('kora-minimal', 'body-care', 'hand-cream', 'SKINCARE_BODY',
   'Panthenol & Colloidal Oat Fragrance-Free Hand Balm', 'panthenol-oat-fragrance-free-hand-balm', 'VIS-BDY-HC-133',
   'Soothing unscented barrier cream for sensitive, frequently washed hands.',
   'Forms a breathable protective veil with 5% panthenol and colloidal oat to calm dryness caused by soaps and sanitizers.',
   ARRAY['sensitive', 'dry', 'normal'], ARRAY['Redness & Sensitivity', 'Hydration & Dryness'],
   '{"weight": "50 g", "fragrance_free": "Yes", "finish": "Protective Satin", "shelf_life": "24 months", "usage": "After Every Wash", "how_to_use": "• Apply a small drop to clean hands after sanitizing or washing\n• Work evenly between fingers and around nails\n• Safe for fragrance-sensitive skin", "key_ingredients": "• D-Panthenol (5%)\n• Colloidal Oatmeal\n• Glycerin\n• Dimethicone Barrier Lock"}'::JSONB,
   349.00, 299.00, FALSE, TRUE, FALSE, FALSE, 48),

  -- body-butter (3)
  ('sora-body-atelier', 'body-care', 'body-butter', 'SKINCARE_BODY',
   'Salted Caramel & Cocoa Whipped Body Butter', 'salted-caramel-cocoa-whipped-body-butter', 'VIS-BDY-BB-134',
   'Soufflé-whipped cocoa and shea butter for deep winter nourishment.',
   'Airy, cloud-like body butter melts effortlessly on contact, wrapping dry limbs in warm roasted cocoa and caramel comfort.',
   ARRAY['dry', 'normal'], ARRAY['Hydration & Dryness'],
   '{"weight": "100 g / 200 g", "texture": "Souffle Whipped", "finish": "Velvet Sheen", "shelf_life": "24 months", "usage": "Post-Bath Hydration", "how_to_use": "• Scoop a small amount onto damp skin after bathing\n• Massage in broad strokes over arms, knees, and legs\n• Allow 2 minutes to absorb before dressing", "key_ingredients": "• Theobroma Cacao (Cocoa) Butter\n• Unrefined Shea Butter\n• Sweet Almond Oil\n• Vitamin E"}'::JSONB,
   749.00, 629.00, TRUE, TRUE, TRUE, FALSE, 34),

  ('veda-botanics', 'body-care', 'body-butter', 'SKINCARE_BODY',
   'Mango Butter, Saffron & Almond Deep Body Cream', 'mango-butter-saffron-almond-body-butter', 'VIS-BDY-BB-135',
   'Dense botanical body butter enriched with Indian mango seed butter.',
   'Formulated for rough heels, knees, and winter skin using rich mango butter, Kashmiri saffron, and cold-pressed almond oil.',
   ARRAY['dry', 'normal'], ARRAY['Hydration & Dryness', 'Dullness & Uneven Tone'],
   '{"weight": "200 g", "texture": "Rich Dense Butter", "finish": "Supple Glow", "shelf_life": "24 months", "usage": "Night & Dry Seasons", "how_to_use": "• Warm butter gently in palms before smoothing onto dry zones\n• Focus on elbows, knees, shins, and heels\n• Use nightly for supple, smooth-looking skin", "key_ingredients": "• Mangifera Indica (Mango) Seed Butter\n• Kokum Butter\n• Saffron Extract\n• Sweet Almond Oil"}'::JSONB,
   699.00, 589.00, FALSE, FALSE, FALSE, TRUE, 28),

  ('sora-body-atelier', 'body-care', 'body-butter', 'SKINCARE_BODY',
   'Rosewater & Ceramide Whipped Soufflé Butter', 'rosewater-ceramide-whipped-souffle-butter', 'VIS-BDY-BB-136',
   'Lightly floral whipped butter with barrier-supporting ceramides.',
   'Offers rich moisture without heavy waxiness, leaving dry skin lightly scented with soft damask rose petals.',
   ARRAY['dry', 'sensitive', 'normal'], ARRAY['Hydration & Dryness', 'Redness & Sensitivity'],
   '{"weight": "200 g", "texture": "Light Whipped Cream", "finish": "Soft Satin", "shelf_life": "24 months", "usage": "Daily Moisture Lock", "how_to_use": "• Smooth over freshly towel-dried skin\n• Massage gently until the whipped cream melts clear\n• Pair with Rose & Shea Hand Cream for layered scent", "key_ingredients": "• Shea Butter\n• Ceramide NP\n• Rosa Damascena Hydrosol\n• Plant Squalane"}'::JSONB,
   729.00, 599.00, FALSE, FALSE, FALSE, FALSE, 30),

  -- === PERFUMES AND FRAGRANCES (13 new products across 4 subcategories) ===
  -- womens-fragrances (4)
  ('maison-noa', 'perfumes-and-fragrances', 'womens-fragrances', 'PERFUMES',
   'Rosewater & Saffron Elixir Eau de Parfum', 'rosewater-saffron-elixir-edp', 'VIS-FRG-WF-137',
   'Luminous spicy-floral EDP pairing Kannauj rose with golden saffron.',
   'Opens with pink pepper and saffron threads over a velvety Damask rose heart, settling into warm cashmere wood and praline.',
   ARRAY['normal'], ARRAY[]::TEXT[],
   '{"concentration": "Eau de Parfum (20%)", "notes": "Saffron, Pink Pepper, Damask Rose, Cashmere Wood", "longevity": "7-9 hours", "shelf_life": "36 months", "usage": "Evening & Festive Wear", "how_to_use": "• Spray twice onto clean, moisturized pulse points (wrists and neck)\n• Do not rub wrists together to preserve top notes\n• Mist lightly onto collar or scarf for extra trail", "key_ingredients": "• Perfumery Grain Alcohol\n• Kannauj Rose Absolute\n• Saffron Accord\n• Cashmere Wood & Musk"}'::JSONB,
   2599.00, 2199.00, TRUE, TRUE, TRUE, TRUE, 28),

  ('maison-noa', 'perfumes-and-fragrances', 'womens-fragrances', 'PERFUMES',
   'Jasmine Sambac & White Tea Eau de Parfum', 'jasmine-sambac-white-tea-edp', 'VIS-FRG-WF-138',
   'Breezy sunlit white floral EDP for office and daytime elegance.',
   'Crisp silver-needle white tea and bergamot lift blooming night jasmine over a clean cedar and soft musk base.',
   ARRAY['normal'], ARRAY[]::TEXT[],
   '{"concentration": "Eau de Parfum (18%)", "notes": "White Tea, Bergamot, Jasmine Sambac, Soft Musk", "longevity": "6-8 hours", "shelf_life": "36 months", "usage": "Daytime & Office", "how_to_use": "• Apply 2-3 sprays onto inner elbows and behind ears\n• Layer over unscented body lotion for longer wear\n• Store away from direct bathroom heat and sunlight", "key_ingredients": "• Perfumery Alcohol Base\n• Jasmine Sambac Extract\n• White Tea Accord\n• Cedarwood & Clean Musk"}'::JSONB,
   2299.00, 1949.00, TRUE, TRUE, FALSE, FALSE, 30),

  ('maison-noa', 'perfumes-and-fragrances', 'womens-fragrances', 'PERFUMES',
   'Spiced Vanilla & Salted Caramel Eau de Parfum', 'spiced-vanilla-salted-caramel-edp', 'VIS-FRG-WF-139',
   'Cozy gourmand fragrance with Madagascar vanilla, cardamom, and tonka.',
   'Rich toasted caramel and crushed green cardamom melt into creamy bourbon vanilla and warm sandalwood.',
   ARRAY['normal'], ARRAY[]::TEXT[],
   '{"concentration": "Eau de Parfum (20%)", "notes": "Cardamom, Salted Caramel, Bourbon Vanilla, Tonka Bean", "longevity": "8-10 hours", "shelf_life": "36 months", "usage": "Date Night & Cooler Evenings", "how_to_use": "• Spritz onto warm pulse points after showering\n• Apply one spray behind the knees for an enveloping trail\n• Pair with Salted Caramel Body Butter for layering", "key_ingredients": "• Fine Fragrance Alcohol\n• Bourbon Vanilla Resinoid\n• Cardamom Oil\n• Tonka Bean & Sandalwood"}'::JSONB,
   2499.00, 2099.00, TRUE, FALSE, TRUE, FALSE, 26),

  ('maison-noa', 'perfumes-and-fragrances', 'womens-fragrances', 'PERFUMES',
   'Lychee Blossom & Pink Pepper Eau de Parfum', 'lychee-blossom-pink-pepper-edp', 'VIS-FRG-WF-140',
   'Playful sparkling fruity-floral scent with crisp pink lychee.',
   'Juicy lychee and sparkling mandarin dance with peony petals and a sheer amber dry-down designed for warm weather.',
   ARRAY['normal'], ARRAY[]::TEXT[],
   '{"concentration": "Eau de Parfum (16%)", "notes": "Lychee, Mandarin, Pink Pepper, Peony, Sheer Amber", "longevity": "5-7 hours", "shelf_life": "36 months", "usage": "Brunch & Summer Days", "how_to_use": "• Mist onto wrists, collarbone, and hairbrush lightly\n• Reapply a single spritz mid-afternoon if desired\n• Ideal for warm Indian spring and summer days", "key_ingredients": "• Cosmetic-Grade Ethanol\n• Lychee & Mandarin Oils\n• Peony Accord\n• Sheer Ambergris Alternative"}'::JSONB,
   2099.00, 1799.00, TRUE, FALSE, FALSE, TRUE, 32),

  -- mens-fragrances (3)
  ('maison-noa', 'perfumes-and-fragrances', 'mens-fragrances', 'PERFUMES',
   'Smoked Oud & Black Cardamom Eau de Parfum', 'smoked-oud-black-cardamom-edp', 'VIS-FRG-MF-141',
   'Commanding evening woody-oud fragrance with spiced cardamom.',
   'Smoky agarwood and roasted black cardamom meet rich leather accord and warm amber for special evening occasions.',
   ARRAY['normal'], ARRAY[]::TEXT[],
   '{"concentration": "Eau de Parfum (22%)", "notes": "Black Cardamom, Saffron, Smoked Oud, Leather, Amber", "longevity": "9-11 hours", "shelf_life": "36 months", "usage": "Evening & Celebrations", "how_to_use": "• Apply 1-2 sprays to chest and collarbones—potent formula\n• Avoid rubbing to let top spices unfold naturally\n• One spritz on suit lapel lasts through the night", "key_ingredients": "• Perfumery Alcohol\n• Agarwood (Oud) Accord\n• Elettaria Cardamomum Oil\n• Labdanum & Amber"}'::JSONB,
   2899.00, 2499.00, TRUE, TRUE, TRUE, TRUE, 24),

  ('maison-noa', 'perfumes-and-fragrances', 'mens-fragrances', 'PERFUMES',
   'Marine Vetiver & Blue Cypress Eau de Parfum', 'marine-vetiver-blue-cypress-edp', 'VIS-FRG-MF-142',
   'Crisp aquatic-woody daily signature with grapefruit and vetiver.',
   'Bracing sea-breeze accord and bitter grapefruit transition into cool blue cypress and earthy Haitian vetiver.',
   ARRAY['normal'], ARRAY[]::TEXT[],
   '{"concentration": "Eau de Parfum (18%)", "notes": "Grapefruit, Sea Salt, Blue Cypress, Vetiver", "longevity": "6-8 hours", "shelf_life": "36 months", "usage": "Office, Gym & Everyday", "how_to_use": "• Spray 3 times across neck, wrists, and shirt collar\n• Ideal right after morning shower in humid climates\n• Carry the 30 ml size in gym or work bags", "key_ingredients": "• Grain Alcohol Base\n• Citrus Paradisi (Grapefruit) Oil\n• Cypress Oil\n• Vetiveria Zizanioides Root Oil"}'::JSONB,
   2199.00, 1899.00, TRUE, TRUE, FALSE, FALSE, 34),

  ('maison-noa', 'perfumes-and-fragrances', 'mens-fragrances', 'PERFUMES',
   'Roasted Espresso, Tonka & Amber Eau de Parfum', 'roasted-espresso-tonka-amber-edp', 'VIS-FRG-MF-143',
   'Warm aromatic woody-gourmand scent with dark coffee and lavender.',
   'Crisp French lavender cuts through freshly ground espresso bean, roasted tonka, and dry Virginia cedar.',
   ARRAY['normal'], ARRAY[]::TEXT[],
   '{"concentration": "Eau de Parfum (20%)", "notes": "Lavender, Roasted Espresso, Tonka Bean, Cedarwood", "longevity": "8-9 hours", "shelf_life": "36 months", "usage": "Evening & Monsoon/Winter", "how_to_use": "• Mist twice onto neck and inner wrists\n• Allow 30 seconds to dry before putting on light shirts\n• Great transition scent from late afternoon into night", "key_ingredients": "• Perfumery Alcohol\n• Roasted Coffee Accord\n• Lavandula Angustifolia Oil\n• Tonka & Cedarwood"}'::JSONB,
   2399.00, 1999.00, TRUE, FALSE, FALSE, TRUE, 26),

  -- unisex-fragrances (3)
  ('maison-noa', 'perfumes-and-fragrances', 'unisex-fragrances', 'PERFUMES',
   'Green Fig, Matcha & Hinoki Eau de Parfum', 'green-fig-matcha-hinoki-edp', 'VIS-FRG-UF-144',
   'Serene botanical green fragrance inspired by shaded tea gardens.',
   'Crushed fig leaf and powdery matcha green tea rest on tranquil Japanese hinoki cypress and clean white cedar.',
   ARRAY['normal'], ARRAY[]::TEXT[],
   '{"concentration": "Eau de Parfum (18%)", "notes": "Fig Leaf, Matcha Tea, Hinoki Cypress, White Cedar", "longevity": "6-8 hours", "shelf_life": "36 months", "usage": "All-Season Minimalist Signature", "how_to_use": "• Spray onto pulse points and back of neck\n• Works beautifully layered under woody or citrus scents\n• Wear daily for an understated, calm aura", "key_ingredients": "• Perfumery Grain Alcohol\n• Fig Leaf & Green Tea Accords\n• Hinoki Cypress Oil\n• White Cedarwood"}'::JSONB,
   2599.00, 2199.00, TRUE, TRUE, FALSE, TRUE, 28),

  ('maison-noa', 'perfumes-and-fragrances', 'unisex-fragrances', 'PERFUMES',
   'Rain-Soaked Vetiver & Petrichor Eau de Parfum', 'rain-soaked-vetiver-petrichor-edp', 'VIS-FRG-UF-145',
   'Earthy monsoon-inspired scent capturing first rain on warm clay.',
   'Kannauj mitti attar inspiration meets crisp green coriander, misty moss, and smoked vetiver roots.',
   ARRAY['normal'], ARRAY[]::TEXT[],
   '{"concentration": "Eau de Parfum (20%)", "notes": "Petrichor Clay, Coriander Seed, Oakmoss Accord, Vetiver", "longevity": "7-9 hours", "shelf_life": "36 months", "usage": "Monsoon & All-Weather", "how_to_use": "• Apply 2 sprays to wrists and collarbone\n• Let the mineral opening settle for 5 minutes into earthy vetiver\n• Store upright in a cool dark drawer", "key_ingredients": "• Perfumery Alcohol\n• Baked Earth (Mitti) Accord\n• Haitian & Indian Vetiver Oils\n• Coriander Seed Oil"}'::JSONB,
   2699.00, 2299.00, TRUE, TRUE, TRUE, FALSE, 24),

  ('maison-noa', 'perfumes-and-fragrances', 'unisex-fragrances', 'PERFUMES',
   'Blood Orange, Ginger & White Cedar Eau de Parfum', 'blood-orange-ginger-white-cedar-edp', 'VIS-FRG-UF-146',
   'Zesty sparkling citrus-spice scent for instant daytime lift.',
   'Sun-ripened Sicilian blood orange and crushed fresh ginger root dry down to clean ambrox and dry white cedar.',
   ARRAY['normal'], ARRAY[]::TEXT[],
   '{"concentration": "Eau de Parfum (18%)", "notes": "Blood Orange, Fresh Ginger, Neroli, White Cedar", "longevity": "6-7 hours", "shelf_life": "36 months", "usage": "Daytime & Travel", "how_to_use": "• Mist generously across neck and wrists in the morning\n• Reapply mid-afternoon for a burst of citrus energy\n• Pair with Citrus Vetiver Shower Gel for layered freshness", "key_ingredients": "• Fine Fragrance Ethanol\n• Cold-Pressed Blood Orange Oil\n• Zingiber Officinale (Ginger) Oil\n• Cedarwood & Ambrox"}'::JSONB,
   2299.00, 1949.00, TRUE, FALSE, FALSE, FALSE, 30),

  -- body-mists (3)
  ('sora-body-atelier', 'perfumes-and-fragrances', 'body-mists', 'PERFUMES',
   'Toasted Coconut & Vanilla Bean Body Mist', 'toasted-coconut-vanilla-bean-body-mist', 'VIS-FRG-BM-147',
   'Warm beachy-sweet aloe mist for post-shower layering.',
   'Comforting creamy coconut milk and sweet vanilla bean softened with hydrating aloe water for effortless everyday spritzing.',
   ARRAY['normal', 'sensitive'], ARRAY[]::TEXT[],
   '{"volume": "150 ml", "type": "Hydrating Body Mist", "notes": "Coconut Milk, Warm Vanilla, Soft Musk", "shelf_life": "24 months", "usage": "All-Over Body & Clothes", "how_to_use": "• Mist generously from head to toe right after showering\n• Layer over Whipped Vanilla Body Butter to lock in scent\n• Refresh throughout the day without heaviness", "key_ingredients": "• Aloe Barbadensis Leaf Water\n• Vegetable Glycerin\n• Vanilla & Coconut Fragrance Blend\n• Cosmetic Ethanol"}'::JSONB,
   499.00, 399.00, FALSE, TRUE, TRUE, FALSE, 48),

  ('sora-body-atelier', 'perfumes-and-fragrances', 'body-mists', 'PERFUMES',
   'Spiced Cherry & Almond Blossom Body Mist', 'spiced-cherry-almond-blossom-body-mist', 'VIS-FRG-BM-148',
   'Flirty cherry-floral everyday mist with a soft almond finish.',
   'Crisp black cherry and sweet almond blossom wrapped in sheer pink musk for effortless day-to-evening wear.',
   ARRAY['normal'], ARRAY[]::TEXT[],
   '{"volume": "150 ml", "type": "Everyday Body Mist", "notes": "Black Cherry, Almond Blossom, Pink Musk", "shelf_life": "24 months", "usage": "Daytime & Gym Bag", "how_to_use": "• Spray onto neck, arms, and clothing from 15 cm away\n• Pair with your favourite floral EDP as a base layer\n• Keep in desk or tote for quick midday refresh", "key_ingredients": "• Purified Water & Aloe Juice\n• Glycerin\n• Cherry & Almond Blossom Fragrance\n• Panthenol"}'::JSONB,
   529.00, 429.00, FALSE, FALSE, FALSE, TRUE, 42),

  ('sora-body-atelier', 'perfumes-and-fragrances', 'body-mists', 'PERFUMES',
   'Matcha Mist & White Lavender Pillow & Body Mist', 'matcha-white-lavender-pillow-body-mist', 'VIS-FRG-BM-149',
   'Soothing herbal-floral mist for skin, hair ends, and bed linens.',
   'Calming French lavender, green tea, and chamomile hydrosol create a peaceful aromatic veil after evening showers.',
   ARRAY['normal', 'sensitive'], ARRAY[]::TEXT[],
   '{"volume": "150 ml", "type": "Calming Body & Linen Mist", "notes": "White Lavender, Green Tea, Chamomile", "shelf_life": "24 months", "usage": "Post-Shower & Bedtime", "how_to_use": "• Mist lightly over body after an evening bath\n• Spritz twice onto pillows 5 minutes before bedtime\n• Safe to mist lightly over clean fabrics", "key_ingredients": "• Lavandula Angustifolia Water\n• Chamomile Hydrosol\n• Green Tea Extract\n• Vegetable Glycerin"}'::JSONB,
   549.00, 449.00, FALSE, FALSE, FALSE, TRUE, 36),

  -- === BEAUTY ACCESSORIES (12 new products across 4 subcategories) ===
  -- makeup-brushes (3)
  ('aura-pro-tools', 'beauty-accessories', 'makeup-brushes', 'ACCESSORIES',
   'Precision Angled Cream Blush & Contour Brush', 'precision-angled-cream-blush-contour-brush', 'VIS-ACC-MB-150',
   'Plush angled synthetic brush shaped for cheek sculpting and liquid blush.',
   'Slanted dense Taklon bristles hug cheekbones smoothly, blending liquid, cream, and baked powder formulas without disturbing foundation.',
   ARRAY['normal', 'sensitive'], ARRAY[]::TEXT[],
   '{"pieces": "1 brush", "bristles": "Cruelty-free Synthetic Taklon", "handle": "Matte Champagne Aluminum & Birch", "shelf_life": "Reusable (long-term)", "usage": "Liquid, Cream & Powder Cheek", "how_to_use": "• Tap brush lightly into cream or liquid blush\n• Stipple gently along cheekbones using the angled slope\n• Wash weekly with mild brush soap and dry flat", "key_ingredients": "• Ultra-Fine Synthetic Taklon Fibres\n• Anodized Rose-Gold Aluminum Ferrule\n• FSC-Certified Birchwood Handle"}'::JSONB,
   449.00, 369.00, FALSE, TRUE, FALSE, FALSE, 44),

  ('aura-pro-tools', 'beauty-accessories', 'makeup-brushes', 'ACCESSORIES',
   'Dual-Ended Concealer & Setting Powder Brush', 'dual-ended-concealer-setting-powder-brush', 'VIS-ACC-MB-151',
   '2-in-1 travel brush for under-eye blending and pinpoint powder setting.',
   'Finger-mimicking domed concealer head on one end paired with a tapered flame-shaped setting brush on the opposite end.',
   ARRAY['normal', 'sensitive'], ARRAY[]::TEXT[],
   '{"pieces": "1 dual-ended brush", "bristles": "Micro-Silk Synthetic", "length": "17 cm", "shelf_life": "Reusable (long-term)", "usage": "Under-Eye Concealer & Setting", "how_to_use": "• Tap concealer smoothly with the dense domed end\n• Pick up setting powder with the tapered fluffy end\n• Store upright or horizontally in a travel pouch", "key_ingredients": "• Micro-Silk Synthetic Bristles\n• Lightweight Alloy Center Ferrule\n• Protective Travel Cap"}'::JSONB,
   499.00, 399.00, FALSE, FALSE, TRUE, TRUE, 40),

  ('aura-pro-tools', 'beauty-accessories', 'makeup-brushes', 'ACCESSORIES',
   '5-Piece Velvet Eye Blending & Brow Brush Kit', '5-piece-velvet-eye-blending-brow-brush-kit', 'VIS-ACC-MB-152',
   'Essential eye shadow shader, fluffy crease, smudge, liner, and spoolie set.',
   'Curated 5-brush eye kit for seamless transitions, smoky kajal smudging, and crisp brow definition.',
   ARRAY['normal', 'sensitive'], ARRAY[]::TEXT[],
   '{"pieces": "5 brushes", "includes": "Shader, Tapered Blender, Pencil Smudger, Winged Liner, Spoolie", "bristles": "Synthetic Taklon", "shelf_life": "Reusable (long-term)", "usage": "Eye Shadow & Brow Grooming", "how_to_use": "• Pack lid colour with the flat shader brush\n• Diffuse crease edges with windshield-wiper motions\n• Use angled liner + spoolie to shape and comb brows", "key_ingredients": "• Vegan Synthetic Taklon Fibres\n• Double-Crimped Brass Ferrules\n• Ergonomic Lacquered Wood Handles"}'::JSONB,
   899.00, 729.00, FALSE, TRUE, FALSE, FALSE, 32),

  -- beauty-sponges (3)
  ('aura-pro-tools', 'beauty-accessories', 'beauty-sponges', 'ACCESSORIES',
   'Flat-Bevel Precision Concealer Sponge Set (3 Pack)', 'flat-bevel-precision-concealer-sponge-set', 'VIS-ACC-BS-153',
   'Chisel-edge latex-free sponges for under-eye baking and sharp contour.',
   'Angled flat bevel reaches inner eye corners and around the nose cleanly while the rounded base buffs foundation evenly.',
   ARRAY['normal', 'sensitive'], ARRAY[]::TEXT[],
   '{"pack": "3 sponges", "latex_free": "Yes", "material": "Hydrophilic PU Foam", "shelf_life": "Replace every 3 months", "usage": "Wet or Dry Complexion Blending", "how_to_use": "• Soak sponge fully under running water until it expands\n• Squeeze out excess water thoroughly in a clean towel\n• Bounce gently across skin—never drag", "key_ingredients": "• Latex-Free Hydrophilic Polyurethane Foam\n• Non-Toxic Water-Based Dye\n• Fine Open-Cell Pore Structure"}'::JSONB,
   449.00, 369.00, FALSE, FALSE, TRUE, TRUE, 50),

  ('aura-pro-tools', 'beauty-accessories', 'beauty-sponges', 'ACCESSORIES',
   'Velour-Touch Triangle Powder Puff Trio', 'velour-touch-triangle-powder-puff-trio', 'VIS-ACC-BS-154',
   'Washable plush velvet puffs for crease-free under-eye powder setting.',
   'Pointed triangle tip tucks neatly into inner corners while the satin finger strap gives steady, airbrushed control.',
   ARRAY['normal', 'oily', 'combination'], ARRAY[]::TEXT[],
   '{"pack": "3 puffs", "washable": "Yes", "material": "Short-Pile Cotton Velour", "shelf_life": "Reusable (wash weekly)", "usage": "Loose & Pressed Powder", "how_to_use": "• Dip flat side into compact or loose setting powder\n• Tap off excess on the back of your hand\n• Press softly under eyes and across the T-zone", "key_ingredients": "• Ultra-Soft Cotton Velour Pile\n• Elastic Satin Finger Ribbon\n• Cushioned Inner Sponge Core"}'::JSONB,
   299.00, 249.00, FALSE, TRUE, TRUE, FALSE, 58),

  ('aura-pro-tools', 'beauty-accessories', 'beauty-sponges', 'ACCESSORIES',
   'Micro-Fiber Silicone-Core Zero-Waste Sponge Duo', 'microfiber-silicone-core-sponge-duo', 'VIS-ACC-BS-155',
   'Flocked velvet sponge that delivers fuller foundation coverage with less waste.',
   'Fine microfiber exterior hugs liquid foundation on the surface instead of soaking it up, washing clean easily with soap.',
   ARRAY['normal', 'dry', 'combination'], ARRAY[]::TEXT[],
   '{"pack": "2 sponges", "latex_free": "Yes", "finish": "Airbrushed High Coverage", "shelf_life": "Replace every 3 months", "usage": "Liquid & Serum Foundations", "how_to_use": "• Dampen lightly and squeeze firmly before use\n• Press foundation onto cheeks with rolling bounce motions\n• Wash gently with mild liquid cleanser after 2-3 uses", "key_ingredients": "• Velvety Microfiber Flocking\n• Latex-Free Bounce Core\n• Breathable Non-Porous Barrier Layer"}'::JSONB,
   399.00, 329.00, FALSE, FALSE, FALSE, TRUE, 36),

  -- makeup-bags (3)
  ('aura-pro-tools', 'beauty-accessories', 'makeup-bags', 'ACCESSORIES',
   'Clear-Top Double-Zipper Travel Cosmetic Case', 'clear-top-double-zipper-travel-cosmetic-case', 'VIS-ACC-BG-156',
   'Two-tier wipe-clean organizer with transparent top compartment.',
   'Lower zippered bay holds upright serums and brushes while the clear TPU upper section keeps lipsticks and compacts visible at a glance.',
   ARRAY['normal'], ARRAY[]::TEXT[],
   '{"material": "Vegan Pebble PU & Clear TPU", "dimensions": "23 x 15 x 14 cm", "water_resistant": "Yes", "shelf_life": "Reusable (long-term)", "usage": "Flight & Weekend Travel", "how_to_use": "• Store tall bottles upright in the structured lower tray\n• Tuck brushes into elastic side loops\n• Wipe interior spills with a damp cloth", "key_ingredients": "• Pebbled Vegan PU Leather\n• Clear Wipeable TPU Window\n• Smooth Gold-Tone Dual Zippers"}'::JSONB,
   1099.00, 899.00, FALSE, TRUE, TRUE, TRUE, 26),

  ('aura-pro-tools', 'beauty-accessories', 'makeup-bags', 'ACCESSORIES',
   'Fold-Flat Lay-Open Drawstring Vanity Bag', 'fold-flat-lay-open-drawstring-vanity-bag', 'VIS-ACC-BG-157',
   'Cinched pouch that opens 180 degrees flat so you never dig for eyeliner.',
   'Water-repellent quilted nylon spreads out into a clean mat on hotel counters and cinches shut in two seconds.',
   ARRAY['normal'], ARRAY[]::TEXT[],
   '{"material": "Water-Repellent Quilted Nylon", "dimensions": "48 cm open diameter", "machine_washable": "Yes (gentle cycle)", "shelf_life": "Reusable (long-term)", "usage": "Quick-Access Vanity Mat", "how_to_use": "• Lay open flat on your dresser or bathroom counter\n• Place daily makeup items inside the raised rim\n• Pull dual drawstrings tight and secure Velcro flap", "key_ingredients": "• Water-Repellent Quilted Nylon\n• Padded Cotton-Blend Lining\n• Braided Cord Drawstrings"}'::JSONB,
   699.00, 569.00, FALSE, FALSE, FALSE, FALSE, 34),

  ('aura-pro-tools', 'beauty-accessories', 'makeup-bags', 'ACCESSORIES',
   'Mini Everyday Lip & Compact Satin Clutch', 'mini-everyday-lip-compact-satin-clutch', 'VIS-ACC-BG-158',
   'Slim handbag pouch sized for lipsticks, compact, and rollerball.',
   'Fits neatly inside daily totes and sling bags, keeping loose lip glosses and keys organized without bulk.',
   ARRAY['normal'], ARRAY[]::TEXT[],
   '{"material": "Satin-Finish Vegan Leather", "dimensions": "16 x 10 x 6 cm", "lining": "Wipe-Clean Polyester", "shelf_life": "Reusable (long-term)", "usage": "Daily Handbag Organizer", "how_to_use": "• Slip in 2 lipsticks, compact powder, and hand cream\n• Tuck flat into your office tote or evening bag\n• Spot-clean exterior with a soft damp cloth", "key_ingredients": "• Smooth Satin Vegan PU\n• Spill-Resistant Lining\n• Brushed Metal Zipper Pull"}'::JSONB,
   499.00, 399.00, FALSE, FALSE, FALSE, TRUE, 42),

  -- skincare-tools (3)
  ('aura-pro-tools', 'beauty-accessories', 'skincare-tools', 'ACCESSORIES',
   'Cryo-Cool Stainless Steel Facial Ice Globes (Pair)', 'cryo-cool-stainless-steel-facial-ice-globes', 'VIS-ACC-ST-159',
   'Unbreakable chilled steel globes to refresh puffy morning eyes.',
   'Ergonomic surgical-grade stainless steel globes hold cool temperatures cleanly without dripping condensation like raw ice.',
   ARRAY['normal', 'sensitive', 'oily', 'dry'], ARRAY['Redness & Sensitivity'],
   '{"pack": "2 globes + velvet sleeve", "material": "304 Stainless Steel", "unbreakable": "Yes", "shelf_life": "Reusable (long-term)", "usage": "Morning De-Puffing Ritual", "how_to_use": "• Chill globes in refrigerator for 20-30 minutes (do not freeze)\n• Apply serum or sheet mask for smooth glide\n• Roll gently outward from under-eyes toward temples", "key_ingredients": "• 304 Food-Grade Stainless Steel\n• Sealed Thermal Cooling Gel Core\n• Velvet Storage Pouch"}'::JSONB,
   899.00, 749.00, FALSE, TRUE, FALSE, TRUE, 30),

  ('aura-pro-tools', 'beauty-accessories', 'skincare-tools', 'ACCESSORIES',
   'Silicone Brush-Clean Mat & Facial Mask Spatula', 'silicone-brush-clean-mat-mask-spatula', 'VIS-ACC-ST-160',
   'Textured suction-cup brush scrubbing pad paired with a hygienic mask spatula.',
   'Dual-texture medical-grade silicone grooves deep-clean foundation brushes while the flexible spatula keeps jar masks hygienic.',
   ARRAY['normal', 'sensitive', 'acne-prone'], ARRAY[]::TEXT[],
   '{"pack": "1 mat + 1 spatula", "material": "Food-Grade Flexible Silicone", "suction_base": "Yes", "shelf_life": "Reusable (long-term)", "usage": "Brush Care & Hygienic Masking", "how_to_use": "• Press suction cups onto a clean sink basin\n• Swirl soapy wet brushes across fine and wide ridges\n• Use silicone spatula to scoop and spread jar masks", "key_ingredients": "• 100% Platinum-Cured Silicone\n• Multi-Ridge Cleaning Zones\n• Dual-End Hygienic Spatula"}'::JSONB,
   349.00, 279.00, FALSE, FALSE, TRUE, FALSE, 48),

  ('aura-pro-tools', 'beauty-accessories', 'skincare-tools', 'ACCESSORIES',
   'Micro-Fine Satin Hair Towel Wrap & Spa Headband', 'microfiber-satin-hair-towel-spa-headband', 'VIS-ACC-ST-161',
   'Absorbent twist-turban towel paired with a plush Velcro facial headband.',
   'Reduces friction-induced hair frizz after showering while the soft headband keeps hair dry during cleansing and masking.',
   ARRAY['normal', 'dry', 'sensitive'], ARRAY[]::TEXT[],
   '{"pack": "1 hair wrap + 1 spa headband", "material": "Ultra-Fine Microfiber Fleece", "closure": "Button Loop & Soft Velcro", "shelf_life": "Reusable (machine washable)", "usage": "Post-Shower & Masking Routine", "how_to_use": "• Wrap wet hair in the microfiber turban and secure loop\n• Slip on the spa headband before cleansing or clay masking\n• Machine wash cold and air-dry without fabric softener", "key_ingredients": "• 80% Polyester / 20% Polyamide Microfiber\n• Elastic Loop & Coconut Button\n• Gentle Hook-and-Loop Fastener"}'::JSONB,
   599.00, 489.00, FALSE, FALSE, FALSE, TRUE, 36)
)
INSERT INTO public.products (
  brand_id, category_id, subcategory_id, tax_class_id, product_type,
  name, slug, sku, short_description, description,
  skin_types, concerns, specifications,
  mrp, selling_price, has_variants, is_featured, is_best_seller, is_new_arrival,
  is_active, is_archived
)
SELECT
  b.id,
  cat.id,
  sub.id,
  tc.id,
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
JOIN public.tax_classes tc ON tc.code = cs.tax_class_code
ON CONFLICT (slug) DO NOTHING;


-- ----------------------------------------------------------------------------
-- 3. BACKFILL tax_class_id ON PHASE 1 PRODUCTS (ONLY WHERE NULL)
-- ----------------------------------------------------------------------------
UPDATE public.products p
SET tax_class_id = tc.id
FROM public.categories cat,
     public.categories sub,
     public.tax_classes tc
WHERE p.tax_class_id IS NULL
  AND p.category_id = cat.id
  AND p.subcategory_id = sub.id
  AND tc.code = CASE
    WHEN cat.slug IN ('skincare', 'body-care') THEN 'SKINCARE_BODY'
    WHEN cat.slug = 'makeup-and-cosmetics' AND sub.slug = 'compact-powder' THEN 'MAKEUP_POWDER'
    WHEN cat.slug = 'makeup-and-cosmetics' THEN 'MAKEUP'
    WHEN cat.slug = 'haircare' AND sub.slug IN ('shampoo', 'hair-oil') THEN 'HAIRCARE_ESSENTIALS'
    WHEN cat.slug = 'haircare' THEN 'HAIRCARE_TREATMENTS'
    WHEN cat.slug = 'perfumes-and-fragrances' THEN 'PERFUMES'
    WHEN cat.slug = 'beauty-accessories' THEN 'ACCESSORIES'
    ELSE 'SKINCARE_BODY'
  END;


-- ----------------------------------------------------------------------------
-- 4. SEED VARIANTS FOR MULTI-OPTION PHASE 2 PRODUCTS (SHADES / SIZES / VOLUMES)
-- ----------------------------------------------------------------------------
WITH variant_seed (
  product_slug, sku, variant_label, size_label, volume_label, colour_name, colour_hex, shade_name, skin_type_tag, mrp, selling_price, initial_stock
) AS (
  VALUES
  -- Skincare sizes/volumes
  ('panthenol-b5-centella-soothing-gel-lotion', 'VIS-SKN-MO-058-75ML',  '75 ml Standard', NULL, '75 ml',  NULL, NULL, NULL, 'Sensitive & Combination', 649.00, 549.00, 40),
  ('panthenol-b5-centella-soothing-gel-lotion', 'VIS-SKN-MO-058-150ML', '150 ml Value',   NULL, '150 ml', NULL, NULL, NULL, 'Sensitive & Combination', 1099.00, 929.00, 26),

  ('peptide-hyaluronic-bounce-water-cream', 'VIS-SKN-MO-059-50G',  '50 g Jar',       '50 g',  NULL, NULL, NULL, NULL, 'Normal & Dry', 849.00, 729.00, 34),
  ('peptide-hyaluronic-bounce-water-cream', 'VIS-SKN-MO-059-100G', '100 g Value Jar','100 g', NULL, NULL, NULL, NULL, 'Normal & Dry', 1499.00, 1249.00, 22),

  ('alpha-arbutin-2-kojic-tone-evening-serum', 'VIS-SKN-SR-062-15ML', '15 ml Travel',   NULL, '15 ml', NULL, NULL, NULL, 'All Skin Types', 429.00, 359.00, 45),
  ('alpha-arbutin-2-kojic-tone-evening-serum', 'VIS-SKN-SR-062-30ML', '30 ml Standard', NULL, '30 ml', NULL, NULL, NULL, 'All Skin Types', 749.00, 629.00, 38),

  ('hyaluronic-2-b5-deep-hydration-serum', 'VIS-SKN-SR-063-30ML', '30 ml Standard', NULL, '30 ml', NULL, NULL, NULL, 'Dry & Sensitive', 649.00, 549.00, 48),
  ('hyaluronic-2-b5-deep-hydration-serum', 'VIS-SKN-SR-063-50ML', '50 ml Jumbo',    NULL, '50 ml', NULL, NULL, NULL, 'Dry & Sensitive', 999.00, 829.00, 28),

  -- Lipsticks shades
  ('silk-cushion-satin-bullet-lipstick', 'VIS-MKP-LP-076-01', '01 Dusty Rose',    NULL, NULL, 'Dusty Rose',    '#BC737E', 'Dusty Rose',    NULL, 649.00, 549.00, 46),
  ('silk-cushion-satin-bullet-lipstick', 'VIS-MKP-LP-076-02', '02 Caramel Mauve', NULL, NULL, 'Caramel Mauve', '#A66C66', 'Caramel Mauve', NULL, 649.00, 549.00, 40),
  ('silk-cushion-satin-bullet-lipstick', 'VIS-MKP-LP-076-03', '03 Ruby Saffron',  NULL, NULL, 'Ruby Saffron',  '#A62639', 'Ruby Saffron',  NULL, 649.00, 549.00, 36),

  ('feather-matte-transferproof-liquid-lipstick', 'VIS-MKP-LP-077-01', '01 Chai Nude',     NULL, '4.5 ml', 'Chai Nude',     '#A97062', 'Chai Nude',     NULL, 599.00, 499.00, 52),
  ('feather-matte-transferproof-liquid-lipstick', 'VIS-MKP-LP-077-02', '02 Hibiscus Red',  NULL, '4.5 ml', 'Hibiscus Red',  '#B8293D', 'Hibiscus Red',  NULL, 599.00, 499.00, 44),
  ('feather-matte-transferproof-liquid-lipstick', 'VIS-MKP-LP-077-03', '03 Mulberry Wine', NULL, '4.5 ml', 'Mulberry Wine', '#6B243B', 'Mulberry Wine', NULL, 599.00, 499.00, 38),

  ('blurred-velvet-lip-mud-tint', 'VIS-MKP-LP-078-01', '01 Apricot Clay', NULL, NULL, 'Apricot Clay', '#C97B63', 'Apricot Clay', NULL, 549.00, 459.00, 36),
  ('blurred-velvet-lip-mud-tint', 'VIS-MKP-LP-078-02', '02 Smoked Fig',   NULL, NULL, 'Smoked Fig',   '#8E4852', 'Smoked Fig',   NULL, 549.00, 459.00, 34),

  ('tinted-peptide-conditioning-lip-balm-stick', 'VIS-MKP-LP-079-01', '01 Sheer Berry', NULL, NULL, 'Sheer Berry', '#9D4C64', 'Sheer Berry', NULL, 449.00, 379.00, 48),
  ('tinted-peptide-conditioning-lip-balm-stick', 'VIS-MKP-LP-079-02', '02 Cocoa Glaze', NULL, NULL, 'Cocoa Glaze', '#835445', 'Cocoa Glaze', NULL, 449.00, 379.00, 42),

  -- Lip Gloss shades
  ('dewy-mirror-shimmer-lip-oil-gloss', 'VIS-MKP-LG-080-01', '01 Rose Quartz Shimmer', NULL, '5.5 ml', 'Rose Quartz', '#E8B4BE', 'Rose Quartz Shimmer', NULL, 529.00, 449.00, 44),
  ('dewy-mirror-shimmer-lip-oil-gloss', 'VIS-MKP-LG-080-02', '02 Bronze Nectar',       NULL, '5.5 ml', 'Bronze Nectar', '#B77B63', 'Bronze Nectar',       NULL, 529.00, 449.00, 38),

  ('honey-melt-plumping-serum-lip-gloss', 'VIS-MKP-LG-081-01', '01 Clear Honey', NULL, '6.0 ml', 'Clear Honey', '#F4D9B9', 'Clear Honey', NULL, 599.00, 499.00, 36),
  ('honey-melt-plumping-serum-lip-gloss', 'VIS-MKP-LG-081-02', '02 Peach Dew',   NULL, '6.0 ml', 'Peach Dew',   '#E49B86', 'Peach Dew',   NULL, 599.00, 499.00, 34),

  ('botanical-cherry-hibiscus-lip-oil', 'VIS-MKP-LG-082-01', '01 Cherry Tint',   NULL, '5.0 ml', 'Cherry Tint',   '#B93C51', 'Cherry Tint',   NULL, 499.00, 419.00, 42),
  ('botanical-cherry-hibiscus-lip-oil', 'VIS-MKP-LG-082-02', '02 Hibiscus Plum', NULL, '5.0 ml', 'Hibiscus Plum', '#8E3554', 'Hibiscus Plum', NULL, 499.00, 419.00, 36),

  -- Foundation shades
  ('velvet-matte-16h-oil-control-foundation', 'VIS-MKP-FN-083-120', '120 Porcelain Ivory', NULL, '30 ml', 'Porcelain Ivory', '#EED1BA', '120 Porcelain Ivory', NULL, 1199.00, 999.00, 30),
  ('velvet-matte-16h-oil-control-foundation', 'VIS-MKP-FN-083-230', '230 Warm Beige',      NULL, '30 ml', 'Warm Beige',      '#D2A47F', '230 Warm Beige',      NULL, 1199.00, 999.00, 44),
  ('velvet-matte-16h-oil-control-foundation', 'VIS-MKP-FN-083-320', '320 Golden Tan',      NULL, '30 ml', 'Golden Tan',      '#B27C54', '320 Golden Tan',      NULL, 1199.00, 999.00, 40),
  ('velvet-matte-16h-oil-control-foundation', 'VIS-MKP-FN-083-420', '420 Rich Cocoa',      NULL, '30 ml', 'Rich Cocoa',      '#764833', '420 Rich Cocoa',      NULL, 1199.00, 999.00, 28),

  ('hydra-silk-dewy-skin-cushion-foundation', 'VIS-MKP-FN-084-01', '01 Light Vanilla', NULL, '15 g', 'Light Vanilla', '#E9C6AB', '01 Light Vanilla', NULL, 1399.00, 1199.00, 30),
  ('hydra-silk-dewy-skin-cushion-foundation', 'VIS-MKP-FN-084-02', '02 Medium Honey',  NULL, '15 g', 'Medium Honey',  '#C7946C', '02 Medium Honey',  NULL, 1399.00, 1199.00, 34),
  ('hydra-silk-dewy-skin-cushion-foundation', 'VIS-MKP-FN-084-03', '03 Deep Chestnut', NULL, '15 g', 'Deep Chestnut', '#8D583E', '03 Deep Chestnut', NULL, 1399.00, 1199.00, 24),

  ('botanical-cream-to-powder-stick-foundation', 'VIS-MKP-FN-085-01', '01 Warm Linen',  '10 g', NULL, 'Warm Linen',  '#E0B896', '01 Warm Linen',  NULL, 999.00, 849.00, 28),
  ('botanical-cream-to-powder-stick-foundation', 'VIS-MKP-FN-085-02', '02 Golden Sand', '10 g', NULL, 'Golden Sand', '#BE8B62', '02 Golden Sand', NULL, 999.00, 849.00, 32),
  ('botanical-cream-to-powder-stick-foundation', 'VIS-MKP-FN-085-03', '03 Deep Umber',  '10 g', NULL, 'Deep Umber',  '#7B4E37', '03 Deep Umber',  NULL, 999.00, 849.00, 24),

  ('airbrush-mineral-loose-powder-foundation', 'VIS-MKP-FN-086-01', '01 Fair Natural',   '8 g', NULL, 'Fair Natural',   '#EED3BD', '01 Fair Natural',   NULL, 899.00, 749.00, 28),
  ('airbrush-mineral-loose-powder-foundation', 'VIS-MKP-FN-086-02', '02 Medium Olive',   '8 g', NULL, 'Medium Olive',   '#C69872', '02 Medium Olive',   NULL, 899.00, 749.00, 32),
  ('airbrush-mineral-loose-powder-foundation', 'VIS-MKP-FN-086-03', '03 Rich Espresso',  '8 g', NULL, 'Rich Espresso',  '#7B4D36', '03 Rich Espresso',  NULL, 899.00, 749.00, 24),

  -- Concealer shades
  ('full-cover-serum-matte-spot-concealer', 'VIS-MKP-CN-087-01', '01 Fair Oat',     NULL, '6.0 ml', 'Fair Oat',     '#ECCBB0', '01 Fair Oat',     NULL, 599.00, 499.00, 40),
  ('full-cover-serum-matte-spot-concealer', 'VIS-MKP-CN-087-02', '02 Warm Caramel', NULL, '6.0 ml', 'Warm Caramel', '#BC8760', '02 Warm Caramel', NULL, 599.00, 499.00, 44),
  ('full-cover-serum-matte-spot-concealer', 'VIS-MKP-CN-087-03', '03 Deep Mocha',   NULL, '6.0 ml', 'Deep Mocha',   '#7D4F39', '03 Deep Mocha',   NULL, 599.00, 499.00, 30),

  ('peach-orange-undereye-corrector-pot', 'VIS-MKP-CN-088-01', '01 Light Peach', '4.5 g', NULL, 'Light Peach', '#E6A082', '01 Light Peach', NULL, 549.00, 469.00, 38),
  ('peach-orange-undereye-corrector-pot', 'VIS-MKP-CN-088-02', '02 Deep Orange', '4.5 g', NULL, 'Deep Orange', '#D07449', '02 Deep Orange', NULL, 549.00, 469.00, 34),

  ('hydra-radiant-illuminating-concealer-pen', 'VIS-MKP-CN-089-01', '01 Soft Bisque', NULL, '4.0 ml', 'Soft Bisque', '#EAC7AC', '01 Soft Bisque', NULL, 699.00, 589.00, 30),
  ('hydra-radiant-illuminating-concealer-pen', 'VIS-MKP-CN-089-02', '02 Golden Buff', NULL, '4.0 ml', 'Golden Buff', '#C9956E', '02 Golden Buff', NULL, 699.00, 589.00, 32),

  -- Compact Powder shades
  ('velvet-blur-spf25-matte-setting-compact', 'VIS-MKP-CP-090-01', '01 Ivory Silk',    '9.0 g', NULL, 'Ivory Silk',    '#F0D7C2', '01 Ivory Silk',    NULL, 649.00, 549.00, 36),
  ('velvet-blur-spf25-matte-setting-compact', 'VIS-MKP-CP-090-02', '02 Honey Beige',   '9.0 g', NULL, 'Honey Beige',   '#CFA079', '02 Honey Beige',   NULL, 649.00, 549.00, 42),
  ('velvet-blur-spf25-matte-setting-compact', 'VIS-MKP-CP-090-03', '03 Deep Chestnut', '9.0 g', NULL, 'Deep Chestnut', '#8A583E', '03 Deep Chestnut', NULL, 649.00, 549.00, 28),

  ('hyaluronic-silk-luminous-finishing-powder', 'VIS-MKP-CP-091-01', '01 Sheer Pearl',  '8.5 g', NULL, 'Sheer Pearl',  '#F5E4D6', '01 Sheer Pearl',  NULL, 699.00, 589.00, 32),
  ('hyaluronic-silk-luminous-finishing-powder', 'VIS-MKP-CP-091-02', '02 Warm Banana',  '8.5 g', NULL, 'Warm Banana',  '#ECCB94', '02 Warm Banana',  NULL, 699.00, 589.00, 34),

  ('bamboo-charcoal-blot-blur-pressed-powder', 'VIS-MKP-CP-092-01', 'Universal Translucent', '8.0 g', NULL, 'Translucent', '#EFE6DC', 'Universal Translucent', NULL, 549.00, 449.00, 48),
  ('bamboo-charcoal-blot-blur-pressed-powder', 'VIS-MKP-CP-092-02', 'Warm Translucent',      '8.0 g', NULL, 'Warm Neutral','#DBB897', 'Warm Translucent',      NULL, 549.00, 449.00, 36),

  -- Blush shades
  ('velvet-baked-mineral-powder-blush', 'VIS-MKP-BL-093-01', '01 Rose Petal',     '6.0 g', NULL, 'Rose Petal',     '#D77F8C', '01 Rose Petal',     NULL, 599.00, 499.00, 38),
  ('velvet-baked-mineral-powder-blush', 'VIS-MKP-BL-093-02', '02 Spiced Apricot', '6.0 g', NULL, 'Spiced Apricot', '#D37F64', '02 Spiced Apricot', NULL, 599.00, 499.00, 34),

  ('melting-cushion-cream-blush-stick', 'VIS-MKP-BL-094-01', '01 Pink Guava',   '6.5 g', NULL, 'Pink Guava',   '#DF7587', '01 Pink Guava',   NULL, 549.00, 469.00, 40),
  ('melting-cushion-cream-blush-stick', 'VIS-MKP-BL-094-02', '02 Burnt Sienna', '6.5 g', NULL, 'Burnt Sienna', '#B35B4C', '02 Burnt Sienna', NULL, 549.00, 469.00, 36),

  ('soft-focus-serum-gel-blush-drop', 'VIS-MKP-BL-095-01', '01 Berry Crush',  NULL, '10 ml', 'Berry Crush',  '#9B415C', '01 Berry Crush',  NULL, 599.00, 499.00, 36),
  ('soft-focus-serum-gel-blush-drop', 'VIS-MKP-BL-095-02', '02 Sunlit Peach', NULL, '10 ml', 'Sunlit Peach', '#E0836E', '02 Sunlit Peach', NULL, 599.00, 499.00, 38),

  ('matte-silk-cheek-duo-palette', 'VIS-MKP-BL-096-01', '01 Rose & Champagne',  '8.0 g', NULL, 'Rose & Champagne',  '#D47A88', '01 Rose & Champagne',  NULL, 749.00, 629.00, 28),
  ('matte-silk-cheek-duo-palette', 'VIS-MKP-BL-096-02', '02 Terracotta & Gold', '8.0 g', NULL, 'Terracotta & Gold', '#C16B54', '02 Terracotta & Gold', NULL, 749.00, 629.00, 26),

  -- Eyeliner shades
  ('micro-tip-01mm-felt-eyeliner', 'VIS-MKP-EL-097-BLK', '01 Onyx Black',    NULL, '1.0 ml', 'Onyx Black',    '#151515', '01 Onyx Black',    NULL, 449.00, 369.00, 50),
  ('micro-tip-01mm-felt-eyeliner', 'VIS-MKP-EL-097-BRN', '02 Espresso Brown',NULL, '1.0 ml', 'Espresso Brown','#4A2E23', '02 Espresso Brown',NULL, 449.00, 369.00, 38),

  ('chamomile-almond-glide-gel-kajal-pencil', 'VIS-MKP-EL-099-BLK', '01 Intense Kohl', NULL, NULL, 'Intense Kohl', '#111111', '01 Intense Kohl', NULL, 349.00, 289.00, 56),
  ('chamomile-almond-glide-gel-kajal-pencil', 'VIS-MKP-EL-099-BRN', '02 Roasted Cocoa',NULL, NULL, 'Roasted Cocoa','#4E3127', '02 Roasted Cocoa',NULL, 349.00, 289.00, 42),

  ('metallic-shimmer-twist-up-eye-definer', 'VIS-MKP-EL-100-01', '01 Antique Bronze', NULL, NULL, 'Antique Bronze', '#8A5A3B', '01 Antique Bronze', NULL, 399.00, 329.00, 36),
  ('metallic-shimmer-twist-up-eye-definer', 'VIS-MKP-EL-100-02', '02 Forest Emerald', NULL, NULL, 'Forest Emerald', '#225946', '02 Forest Emerald', NULL, 399.00, 329.00, 30),

  -- Haircare volumes
  ('onion-black-seed-redensyl-shampoo', 'VIS-HAR-SH-104-250', '250 ml Bottle', NULL, '250 ml', NULL, NULL, NULL, NULL, 599.00, 499.00, 46),
  ('onion-black-seed-redensyl-shampoo', 'VIS-HAR-SH-104-500', '500 ml Pump',   NULL, '500 ml', NULL, NULL, NULL, NULL, 999.00, 829.00, 30),

  ('rice-water-keratin-curl-defining-wash', 'VIS-HAR-SH-106-250', '250 ml Bottle', NULL, '250 ml', NULL, NULL, NULL, NULL, 629.00, 529.00, 34),
  ('rice-water-keratin-curl-defining-wash', 'VIS-HAR-SH-106-500', '500 ml Pump',   NULL, '500 ml', NULL, NULL, NULL, NULL, 1049.00, 879.00, 22),

  ('hyaluronic-hibiscus-weightless-conditioner', 'VIS-HAR-CD-108-250', '250 ml Bottle', NULL, '250 ml', NULL, NULL, NULL, NULL, 549.00, 469.00, 38),
  ('hyaluronic-hibiscus-weightless-conditioner', 'VIS-HAR-CD-108-500', '500 ml Pump',   NULL, '500 ml', NULL, NULL, NULL, NULL, 949.00, 799.00, 24),

  ('rosemary-peppermint-scalp-stimulating-oil', 'VIS-HAR-HO-111-100', '100 ml Dropper', NULL, '100 ml', NULL, NULL, NULL, NULL, 649.00, 549.00, 48),
  ('rosemary-peppermint-scalp-stimulating-oil', 'VIS-HAR-HO-111-200', '200 ml Value',   NULL, '200 ml', NULL, NULL, NULL, NULL, 1099.00, 929.00, 30),

  -- Body care volumes/sizes
  ('niacinamide-5-kojic-even-tone-body-lotion', 'VIS-BDY-BL-121-250', '250 ml Pump',       NULL, '250 ml', NULL, NULL, NULL, NULL, 549.00, 469.00, 46),
  ('niacinamide-5-kojic-even-tone-body-lotion', 'VIS-BDY-BL-121-400', '400 ml Family Pump', NULL, '400 ml', NULL, NULL, NULL, NULL, 799.00, 679.00, 32),

  ('salted-caramel-cocoa-whipped-body-butter', 'VIS-BDY-BB-134-100', '100 g Travel Tub', '100 g', NULL, NULL, NULL, NULL, NULL, 449.00, 379.00, 38),
  ('salted-caramel-cocoa-whipped-body-butter', 'VIS-BDY-BB-134-200', '200 g Full Tub',   '200 g', NULL, NULL, NULL, NULL, NULL, 749.00, 629.00, 32),

  -- Perfumes volumes
  ('rosewater-saffron-elixir-edp', 'VIS-FRG-WF-137-50',  '50 ml Eau de Parfum',  NULL, '50 ml',  NULL, NULL, NULL, NULL, 2599.00, 2199.00, 28),
  ('rosewater-saffron-elixir-edp', 'VIS-FRG-WF-137-100', '100 ml Eau de Parfum', NULL, '100 ml', NULL, NULL, NULL, NULL, 3799.00, 3249.00, 20),

  ('jasmine-sambac-white-tea-edp', 'VIS-FRG-WF-138-30', '30 ml Eau de Parfum', NULL, '30 ml', NULL, NULL, NULL, NULL, 1599.00, 1349.00, 34),
  ('jasmine-sambac-white-tea-edp', 'VIS-FRG-WF-138-50', '50 ml Eau de Parfum', NULL, '50 ml', NULL, NULL, NULL, NULL, 2299.00, 1949.00, 28),

  ('spiced-vanilla-salted-caramel-edp', 'VIS-FRG-WF-139-50',  '50 ml Eau de Parfum',  NULL, '50 ml',  NULL, NULL, NULL, NULL, 2499.00, 2099.00, 26),
  ('spiced-vanilla-salted-caramel-edp', 'VIS-FRG-WF-139-100', '100 ml Eau de Parfum', NULL, '100 ml', NULL, NULL, NULL, NULL, 3599.00, 2999.00, 20),

  ('lychee-blossom-pink-pepper-edp', 'VIS-FRG-WF-140-30', '30 ml Eau de Parfum', NULL, '30 ml', NULL, NULL, NULL, NULL, 1399.00, 1199.00, 36),
  ('lychee-blossom-pink-pepper-edp', 'VIS-FRG-WF-140-50', '50 ml Eau de Parfum', NULL, '50 ml', NULL, NULL, NULL, NULL, 2099.00, 1799.00, 28),

  ('smoked-oud-black-cardamom-edp', 'VIS-FRG-MF-141-50',  '50 ml Eau de Parfum',  NULL, '50 ml',  NULL, NULL, NULL, NULL, 2899.00, 2499.00, 24),
  ('smoked-oud-black-cardamom-edp', 'VIS-FRG-MF-141-100', '100 ml Eau de Parfum', NULL, '100 ml', NULL, NULL, NULL, NULL, 4199.00, 3599.00, 20),

  ('marine-vetiver-blue-cypress-edp', 'VIS-FRG-MF-142-30', '30 ml Eau de Parfum', NULL, '30 ml', NULL, NULL, NULL, NULL, 1499.00, 1299.00, 34),
  ('marine-vetiver-blue-cypress-edp', 'VIS-FRG-MF-142-50', '50 ml Eau de Parfum', NULL, '50 ml', NULL, NULL, NULL, NULL, 2199.00, 1899.00, 28),

  ('roasted-espresso-tonka-amber-edp', 'VIS-FRG-MF-143-50',  '50 ml Eau de Parfum',  NULL, '50 ml',  NULL, NULL, NULL, NULL, 2399.00, 1999.00, 26),
  ('roasted-espresso-tonka-amber-edp', 'VIS-FRG-MF-143-100', '100 ml Eau de Parfum', NULL, '100 ml', NULL, NULL, NULL, NULL, 3499.00, 2949.00, 20),

  ('green-fig-matcha-hinoki-edp', 'VIS-FRG-UF-144-50',  '50 ml Eau de Parfum',  NULL, '50 ml',  NULL, NULL, NULL, NULL, 2599.00, 2199.00, 28),
  ('green-fig-matcha-hinoki-edp', 'VIS-FRG-UF-144-100', '100 ml Eau de Parfum', NULL, '100 ml', NULL, NULL, NULL, NULL, 3799.00, 3199.00, 20),

  ('rain-soaked-vetiver-petrichor-edp', 'VIS-FRG-UF-145-50',  '50 ml Eau de Parfum',  NULL, '50 ml',  NULL, NULL, NULL, NULL, 2699.00, 2299.00, 24),
  ('rain-soaked-vetiver-petrichor-edp', 'VIS-FRG-UF-145-100', '100 ml Eau de Parfum', NULL, '100 ml', NULL, NULL, NULL, NULL, 3899.00, 3299.00, 20),

  ('blood-orange-ginger-white-cedar-edp', 'VIS-FRG-UF-146-30', '30 ml Eau de Parfum', NULL, '30 ml', NULL, NULL, NULL, NULL, 1599.00, 1349.00, 32),
  ('blood-orange-ginger-white-cedar-edp', 'VIS-FRG-UF-146-50', '50 ml Eau de Parfum', NULL, '50 ml', NULL, NULL, NULL, NULL, 2299.00, 1949.00, 28)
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
-- 5. INITIALIZE INVENTORY & LEDGER MOVEMENTS (STANDALONE & VARIANT PRODUCTS)
-- ----------------------------------------------------------------------------
-- 5.1 Standalone Phase 2 products (has_variants = FALSE -> variant_id IS NULL)
WITH standalone_stock (sku, initial_stock) AS (
  VALUES
    ('VIS-SKN-FW-051', 48), ('VIS-SKN-FW-052', 36), ('VIS-SKN-FW-053', 30), ('VIS-SKN-FW-054', 42),
    ('VIS-SKN-CL-055', 28), ('VIS-SKN-CL-056', 34), ('VIS-SKN-CL-057', 40),
    ('VIS-SKN-MO-060', 26), ('VIS-SKN-MO-061', 38),
    ('VIS-SKN-SR-064', 28), ('VIS-SKN-SR-065', 34),
    ('VIS-SKN-SS-066', 56), ('VIS-SKN-SS-067', 45), ('VIS-SKN-SS-068', 52), ('VIS-SKN-SS-069', 32),
    ('VIS-SKN-TN-070', 38), ('VIS-SKN-TN-071', 30), ('VIS-SKN-TN-072', 40),
    ('VIS-SKN-FM-073', 42), ('VIS-SKN-FM-074', 26), ('VIS-SKN-FM-075', 30),
    ('VIS-MKP-EL-098', 35),
    ('VIS-MKP-MS-101', 44), ('VIS-MKP-MS-102', 38), ('VIS-MKP-MS-103', 42),
    ('VIS-HAR-SH-105', 38), ('VIS-HAR-SH-107', 46),
    ('VIS-HAR-CD-109', 34), ('VIS-HAR-CD-110', 40),
    ('VIS-HAR-HO-112', 36), ('VIS-HAR-HO-113', 30), ('VIS-HAR-HO-114', 35),
    ('VIS-HAR-HM-115', 30), ('VIS-HAR-HM-116', 32), ('VIS-HAR-HM-117', 26),
    ('VIS-HAR-HS-118', 42), ('VIS-HAR-HS-119', 36), ('VIS-HAR-HS-120', 30),
    ('VIS-BDY-BL-122', 36), ('VIS-BDY-BL-123', 32), ('VIS-BDY-BL-124', 44),
    ('VIS-BDY-BW-125', 48), ('VIS-BDY-BW-126', 38), ('VIS-BDY-BW-127', 40),
    ('VIS-BDY-BS-128', 30), ('VIS-BDY-BS-129', 36), ('VIS-BDY-BS-130', 28),
    ('VIS-BDY-HC-131', 55), ('VIS-BDY-HC-132', 42), ('VIS-BDY-HC-133', 48),
    ('VIS-BDY-BB-135', 28), ('VIS-BDY-BB-136', 30),
    ('VIS-FRG-BM-147', 48), ('VIS-FRG-BM-148', 42), ('VIS-FRG-BM-149', 36),
    ('VIS-ACC-MB-150', 44), ('VIS-ACC-MB-151', 40), ('VIS-ACC-MB-152', 32),
    ('VIS-ACC-BS-153', 50), ('VIS-ACC-BS-154', 58), ('VIS-ACC-BS-155', 36),
    ('VIS-ACC-BG-156', 26), ('VIS-ACC-BG-157', 34), ('VIS-ACC-BG-158', 42),
    ('VIS-ACC-ST-159', 30), ('VIS-ACC-ST-160', 48), ('VIS-ACC-ST-161', 36)
),
inserted_prod_inv AS (
  INSERT INTO public.inventory (product_id, variant_id, stock_quantity, reserved_quantity, low_stock_threshold)
  SELECT p.id, NULL, ss.initial_stock, 0, 5
  FROM public.products p
  JOIN standalone_stock ss ON ss.sku = p.sku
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
  'Phase 2 catalog seed stock'
FROM inserted_prod_inv ipi;

-- 5.2 Variant Phase 2 products (variant_id IS NOT NULL)
WITH variant_stock (sku, initial_stock) AS (
  VALUES
    ('VIS-SKN-MO-058-75ML',  40), ('VIS-SKN-MO-058-150ML', 26),
    ('VIS-SKN-MO-059-50G',   34), ('VIS-SKN-MO-059-100G',  22),
    ('VIS-SKN-SR-062-15ML',  45), ('VIS-SKN-SR-062-30ML',  38),
    ('VIS-SKN-SR-063-30ML',  48), ('VIS-SKN-SR-063-50ML',  28),
    ('VIS-MKP-LP-076-01',    46), ('VIS-MKP-LP-076-02',    40), ('VIS-MKP-LP-076-03', 36),
    ('VIS-MKP-LP-077-01',    52), ('VIS-MKP-LP-077-02',    44), ('VIS-MKP-LP-077-03', 38),
    ('VIS-MKP-LP-078-01',    36), ('VIS-MKP-LP-078-02',    34),
    ('VIS-MKP-LP-079-01',    48), ('VIS-MKP-LP-079-02',    42),
    ('VIS-MKP-LG-080-01',    44), ('VIS-MKP-LG-080-02',    38),
    ('VIS-MKP-LG-081-01',    36), ('VIS-MKP-LG-081-02',    34),
    ('VIS-MKP-LG-082-01',    42), ('VIS-MKP-LG-082-02',    36),
    ('VIS-MKP-FN-083-120',   30), ('VIS-MKP-FN-083-230',   44), ('VIS-MKP-FN-083-320', 40), ('VIS-MKP-FN-083-420', 28),
    ('VIS-MKP-FN-084-01',    30), ('VIS-MKP-FN-084-02',    34), ('VIS-MKP-FN-084-03', 24),
    ('VIS-MKP-FN-085-01',    28), ('VIS-MKP-FN-085-02',    32), ('VIS-MKP-FN-085-03', 24),
    ('VIS-MKP-FN-086-01',    28), ('VIS-MKP-FN-086-02',    32), ('VIS-MKP-FN-086-03', 24),
    ('VIS-MKP-CN-087-01',    40), ('VIS-MKP-CN-087-02',    44), ('VIS-MKP-CN-087-03', 30),
    ('VIS-MKP-CN-088-01',    38), ('VIS-MKP-CN-088-02',    34),
    ('VIS-MKP-CN-089-01',    30), ('VIS-MKP-CN-089-02',    32),
    ('VIS-MKP-CP-090-01',    36), ('VIS-MKP-CP-090-02',    42), ('VIS-MKP-CP-090-03', 28),
    ('VIS-MKP-CP-091-01',    32), ('VIS-MKP-CP-091-02',    34),
    ('VIS-MKP-CP-092-01',    48), ('VIS-MKP-CP-092-02',    36),
    ('VIS-MKP-BL-093-01',    38), ('VIS-MKP-BL-093-02',    34),
    ('VIS-MKP-BL-094-01',    40), ('VIS-MKP-BL-094-02',    36),
    ('VIS-MKP-BL-095-01',    36), ('VIS-MKP-BL-095-02',    38),
    ('VIS-MKP-BL-096-01',    28), ('VIS-MKP-BL-096-02',    26),
    ('VIS-MKP-EL-097-BLK',   50), ('VIS-MKP-EL-097-BRN',   38),
    ('VIS-MKP-EL-099-BLK',   56), ('VIS-MKP-EL-099-BRN',   42),
    ('VIS-MKP-EL-100-01',    36), ('VIS-MKP-EL-100-02',    30),
    ('VIS-HAR-SH-104-250',   46), ('VIS-HAR-SH-104-500',   30),
    ('VIS-HAR-SH-106-250',   34), ('VIS-HAR-SH-106-500',   22),
    ('VIS-HAR-CD-108-250',   38), ('VIS-HAR-CD-108-500',   24),
    ('VIS-HAR-HO-111-100',   48), ('VIS-HAR-HO-111-200',   30),
    ('VIS-BDY-BL-121-250',   46), ('VIS-BDY-BL-121-400',   32),
    ('VIS-BDY-BB-134-100',   38), ('VIS-BDY-BB-134-200',   32),
    ('VIS-FRG-WF-137-50',    28), ('VIS-FRG-WF-137-100',   20),
    ('VIS-FRG-WF-138-30',    34), ('VIS-FRG-WF-138-50',    28),
    ('VIS-FRG-WF-139-50',    26), ('VIS-FRG-WF-139-100',   20),
    ('VIS-FRG-WF-140-30',    36), ('VIS-FRG-WF-140-50',    28),
    ('VIS-FRG-MF-141-50',    24), ('VIS-FRG-MF-141-100',   20),
    ('VIS-FRG-MF-142-30',    34), ('VIS-FRG-MF-142-50',    28),
    ('VIS-FRG-MF-143-50',    26), ('VIS-FRG-MF-143-100',   20),
    ('VIS-FRG-UF-144-50',    28), ('VIS-FRG-UF-144-100',   20),
    ('VIS-FRG-UF-145-50',    24), ('VIS-FRG-UF-145-100',   20),
    ('VIS-FRG-UF-146-30',    32), ('VIS-FRG-UF-146-50',    28)
),
inserted_var_inv AS (
  INSERT INTO public.inventory (product_id, variant_id, stock_quantity, reserved_quantity, low_stock_threshold)
  SELECT pv.product_id, pv.id, vs.initial_stock, 0, 5
  FROM public.product_variants pv
  JOIN variant_stock vs ON vs.sku = pv.sku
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
  'Phase 2 variant catalog seed stock'
FROM inserted_var_inv ivi;


-- ----------------------------------------------------------------------------
-- 6. VERIFICATION SUMMARY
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
