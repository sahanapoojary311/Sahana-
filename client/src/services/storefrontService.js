import { apiRequest } from '@/lib/api';
import { getSupabaseClient } from '@/lib/supabase';
import { execQuery, execRpc, requireSupabase } from './supabaseService';

const SESSION_KEY = 'vistora_guest_cart_v1';
const WISHLIST_KEY = 'vistora_guest_wishlist_v1';
const RECENT_KEY = 'vistora_recent_products_v1';

export function readGuestCart() {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function writeGuestCart(items) {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function readGuestWishlist() {
  try {
    const raw = localStorage.getItem(WISHLIST_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function writeGuestWishlist(items) {
  try {
    localStorage.setItem(WISHLIST_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors
  }
}

export function readRecentlyViewed() {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function pushRecentlyViewed(productSummary) {
  if (!productSummary?.id) return [];
  const existing = readRecentlyViewed().filter((item) => item.id !== productSummary.id);
  const next = [productSummary, ...existing].slice(0, 8);
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
  return next;
}

/**
 * Fetches active categories, brands, active banners, business settings, and shipping settings.
 */
export async function fetchStorefrontBootstrap() {
  const supabase = requireSupabase();
  const [catRes, brandRes, bannerRes, bizRes, shipRes] = await Promise.all([
    supabase
      .from('categories')
      .select('id, parent_id, name, slug, description, image_url, icon_name, display_order')
      .eq('is_active', true)
      .order('display_order', { ascending: true })
      .order('name', { ascending: true }),
    supabase
      .from('brands')
      .select('id, name, slug, logo_url, description, country_of_origin')
      .eq('is_active', true)
      .eq('is_archived', false)
      .order('name', { ascending: true }),
    supabase
      .from('banners')
      .select('id, title, description, placement, desktop_image_url, mobile_image_url, link_destination, display_order')
      .eq('is_active', true)
      .order('display_order', { ascending: true }),
    supabase.from('business_settings').select('*').eq('id', 1).maybeSingle(),
    supabase.from('shipping_settings').select('*').eq('id', 1).maybeSingle(),
  ]);

  if (catRes.error) throw new Error(catRes.error.message);
  if (brandRes.error) throw new Error(brandRes.error.message);

  return {
    categories: catRes.data || [],
    brands: brandRes.data || [],
    banners: bannerRes.data || [],
    businessSettings: bizRes.data || null,
    shippingSettings: shipRes.data || null,
  };
}

/**
 * Normalizes product rows with primary/secondary images, total available stock, and brand/category labels.
 */
function hydrateProducts(products = []) {
  return products.map((product) => {
    const images = [...(product.product_images || [])].sort(
      (a, b) => Number(b.is_primary) - Number(a.is_primary) || (a.sort_order ?? 0) - (b.sort_order ?? 0)
    );
    const activeVariants = (product.product_variants || []).filter((v) => v.is_active);
    const inventoryRows = product.inventory || [];
    const totalStock = inventoryRows.reduce(
      (sum, inv) => sum + Math.max(0, Number(inv.stock_quantity || 0) - Number(inv.reserved_quantity || 0)),
      0
    );

    return {
      ...product,
      images,
      primaryImage: images[0]?.image_url || '',
      secondaryImage: images[1]?.image_url || images[0]?.image_url || '',
      variants: activeVariants,
      inventoryRows,
      totalStock,
    };
  });
}

const PRODUCT_LIST_SELECT = `
  id, name, slug, sku, short_description, mrp, selling_price, discount_percent,
  has_variants, is_featured, is_best_seller, is_new_arrival, avg_rating, review_count,
  skin_types, concerns, category_id, subcategory_id, brand_id, created_at,
  brand:brands(id, name, slug),
  category:categories!products_category_id_fkey(id, name, slug),
  subcategory:categories!products_subcategory_id_fkey(id, name, slug),
  product_images(id, variant_id, image_url, alt_text, is_primary, sort_order),
  product_variants(id, sku, variant_label, size_label, colour_name, colour_hex, shade_name, skin_type_tag, mrp, selling_price, is_active),
  inventory(id, variant_id, stock_quantity, reserved_quantity)
`;

export async function fetchStorefrontProducts({
  search = '',
  categoryId = '',
  subcategoryId = '',
  brandId = '',
  skinType = '',
  concern = '',
  minPrice = '',
  maxPrice = '',
  featuredOnly = false,
  bestSellerOnly = false,
  newArrivalOnly = false,
  inStockOnly = false,
  sort = 'featured',
  page = 1,
  pageSize = 20,
} = {}) {
  const supabase = requireSupabase();
  let query = supabase
    .from('products')
    .select(PRODUCT_LIST_SELECT, { count: 'exact' })
    .eq('is_active', true)
    .eq('is_archived', false);

  if (search.trim()) {
    const term = search.trim();
    query = query.or(`name.ilike.%${term}%,short_description.ilike.%${term}%,sku.ilike.%${term}%`);
  }
  if (categoryId) query = query.eq('category_id', categoryId);
  if (subcategoryId) query = query.eq('subcategory_id', subcategoryId);
  if (brandId) query = query.eq('brand_id', brandId);
  if (skinType) query = query.contains('skin_types', [skinType]);
  if (concern) query = query.contains('concerns', [concern]);
  if (minPrice !== '' && Number.isFinite(Number(minPrice))) {
    query = query.gte('selling_price', Number(minPrice));
  }
  if (maxPrice !== '' && Number.isFinite(Number(maxPrice))) {
    query = query.lte('selling_price', Number(maxPrice));
  }
  if (featuredOnly) query = query.eq('is_featured', true);
  if (bestSellerOnly) query = query.eq('is_best_seller', true);
  if (newArrivalOnly) query = query.eq('is_new_arrival', true);

  if (sort === 'price_asc') {
    query = query.order('selling_price', { ascending: true });
  } else if (sort === 'price_desc') {
    query = query.order('selling_price', { ascending: false });
  } else if (sort === 'newest') {
    query = query.order('created_at', { ascending: false });
  } else if (sort === 'rating') {
    query = query.order('avg_rating', { ascending: false }).order('review_count', { ascending: false });
  } else {
    query = query
      .order('is_best_seller', { ascending: false })
      .order('is_featured', { ascending: false })
      .order('created_at', { ascending: false });
  }

  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  query = query.range(from, to);

  const { data, count } = await execQuery(query, 'Failed to load products.');
  let hydrated = hydrateProducts(data || []);
  if (inStockOnly) {
    hydrated = hydrated.filter((item) => item.totalStock > 0);
  }

  return {
    items: hydrated,
    total: count ?? hydrated.length,
  };
}

export async function fetchProductBySlug(slug) {
  const supabase = requireSupabase();
  const { data } = await execQuery(
    supabase
      .from('products')
      .select(
        `${PRODUCT_LIST_SELECT}, description, specifications, tax_class:tax_classes(id, name, hsn_code)`
      )
      .eq('slug', slug)
      .eq('is_active', true)
      .eq('is_archived', false)
      .maybeSingle(),
    'Failed to load product details.'
  );

  if (!data) return null;
  const [hydrated] = hydrateProducts([data]);

  const [reviewsRes, relatedRes] = await Promise.all([
    supabase
      .from('product_reviews')
      .select('id, reviewer_name, rating, title, comment, is_verified_purchase, created_at')
      .eq('product_id', hydrated.id)
      .eq('status', 'approved')
      .order('created_at', { ascending: false }),
    supabase
      .from('products')
      .select(PRODUCT_LIST_SELECT)
      .eq('category_id', hydrated.category_id)
      .neq('id', hydrated.id)
      .eq('is_active', true)
      .eq('is_archived', false)
      .limit(4),
  ]);

  return {
    product: hydrated,
    reviews: reviewsRes.data || [],
    relatedProducts: hydrateProducts(relatedRes.data || []),
  };
}

export async function fetchHomepageApprovedReviews(limit = 3) {
  const supabase = getSupabaseClient();
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('product_reviews')
    .select('id, reviewer_name, rating, title, comment, is_verified_purchase, created_at, product:products(name, slug)')
    .eq('status', 'approved')
    .order('is_verified_purchase', { ascending: false })
    .order('rating', { ascending: false })
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) return [];
  return data || [];
}

export async function fetchProductsByIds(ids = []) {
  if (!ids.length) return [];
  const supabase = requireSupabase();
  const { data } = await execQuery(
    supabase
      .from('products')
      .select(PRODUCT_LIST_SELECT)
      .in('id', ids)
      .eq('is_active', true)
      .eq('is_archived', false),
    'Failed to load requested products.'
  );
  return hydrateProducts(data || []);
}

export async function subscribeNewsletter(email) {
  const supabase = requireSupabase();
  const cleanEmail = String(email || '').trim().toLowerCase();
  const { error } = await supabase
    .from('newsletter_subscriptions')
    .insert({ email: cleanEmail });

  if (error) {
    if (error.code === '23505') {
      return { alreadySubscribed: true };
    }
    throw new Error(error.message || 'Unable to subscribe right now.');
  }
  return { alreadySubscribed: false };
}

export async function submitContactInquiry({ name, email, subject, message, userId = null }) {
  const supabase = requireSupabase();
  await execQuery(
    supabase.from('contact_inquiries').insert({
      user_id: userId,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      subject: subject.trim(),
      message: message.trim(),
    }),
    'Failed to send inquiry.'
  );
}

export async function fetchContentPage(slug) {
  const supabase = requireSupabase();
  const { data } = await execQuery(
    supabase
      .from('content_pages')
      .select('slug, title, body_markdown, updated_at')
      .eq('slug', slug)
      .eq('is_published', true)
      .maybeSingle(),
    'Failed to load page content.'
  );
  return data || null;
}

export async function submitSkinQuizAndGetRecommendations({ answers, detectedSkinType, concerns, userId = null }) {
  const supabase = requireSupabase();
  let query = supabase
    .from('products')
    .select(PRODUCT_LIST_SELECT)
    .eq('is_active', true)
    .eq('is_archived', false)
    .limit(12);

  if (detectedSkinType && detectedSkinType !== 'normal') {
    query = query.contains('skin_types', [detectedSkinType]);
  }

  const { data: matched } = await execQuery(query, 'Failed to match recommendations.');
  let recommendations = hydrateProducts(matched || []);

  if (recommendations.length < 4) {
    const { data: fallback } = await execQuery(
      supabase
        .from('products')
        .select(PRODUCT_LIST_SELECT)
        .eq('is_active', true)
        .eq('is_archived', false)
        .order('is_best_seller', { ascending: false })
        .limit(6),
      'Failed to load fallback skincare products.'
    );
    const seen = new Set(recommendations.map((p) => p.id));
    for (const item of hydrateProducts(fallback || [])) {
      if (!seen.has(item.id)) {
        recommendations.push(item);
      }
    }
  }

  recommendations = recommendations.slice(0, 6);

  // Store quiz submission non-blockingly
  try {
    await supabase.from('skin_quiz_submissions').insert({
      user_id: userId,
      answers,
      detected_skin_type: detectedSkinType,
      concerns,
      recommended_product_ids: recommendations.map((r) => r.id),
    });
  } catch {
    // Non-blocking audit persistence
  }

  return recommendations;
}

// ============================================================================
// AUTHENTICATION, WISHLIST, CART, ADDRESSES, CHECKOUT & ORDERS
// ============================================================================

export async function ensureCustomerProfile(fullName = null, phone = null) {
  return execRpc(
    'ensure_customer_profile',
    { p_full_name: fullName, p_phone: phone },
    'Failed to initialize customer profile.'
  );
}

export async function fetchUserWishlist(userId) {
  const supabase = requireSupabase();
  const { data: wishlist } = await execQuery(
    supabase.from('wishlists').select('id').eq('user_id', userId).maybeSingle(),
    'Failed to load wishlist.'
  );
  if (!wishlist) return [];

  const { data: items } = await execQuery(
    supabase
      .from('wishlist_items')
      .select(`id, product_id, variant_id, product:products(${PRODUCT_LIST_SELECT})`)
      .eq('wishlist_id', wishlist.id)
      .order('created_at', { ascending: false }),
    'Failed to load wishlist items.'
  );

  return (items || [])
    .filter((row) => row.product)
    .map((row) => ({
      id: row.id,
      product_id: row.product_id,
      variant_id: row.variant_id,
      product: hydrateProducts([row.product])[0],
    }));
}

export async function toggleWishlistDbItem(userId, productId, variantId = null) {
  const supabase = requireSupabase();
  let { data: wishlist } = await execQuery(
    supabase.from('wishlists').select('id').eq('user_id', userId).maybeSingle(),
    'Failed to locate wishlist.'
  );

  if (!wishlist) {
    const created = await execQuery(
      supabase.from('wishlists').insert({ user_id: userId }).select('id').single(),
      'Failed to create wishlist.'
    );
    wishlist = created.data;
  }

  let matchQuery = supabase
    .from('wishlist_items')
    .select('id')
    .eq('wishlist_id', wishlist.id)
    .eq('product_id', productId);
  matchQuery = variantId ? matchQuery.eq('variant_id', variantId) : matchQuery.is('variant_id', null);

  const { data: existing } = await execQuery(matchQuery.maybeSingle(), 'Failed to check wishlist.');

  if (existing) {
    await execQuery(
      supabase.from('wishlist_items').delete().eq('id', existing.id),
      'Failed to remove item from wishlist.'
    );
    return { added: false };
  }

  await execQuery(
    supabase.from('wishlist_items').insert({
      wishlist_id: wishlist.id,
      product_id: productId,
      variant_id: variantId || null,
    }),
    'Failed to save item to wishlist.'
  );
  return { added: true };
}

export async function fetchUserCart(userId) {
  const supabase = requireSupabase();
  const { data: cart } = await execQuery(
    supabase.from('carts').select('id, coupon_code').eq('user_id', userId).maybeSingle(),
    'Failed to load cart.'
  );
  if (!cart) return { cartId: null, couponCode: '', items: [] };

  const { data: rows } = await execQuery(
    supabase
      .from('cart_items')
      .select(`id, product_id, variant_id, quantity, product:products(${PRODUCT_LIST_SELECT})`)
      .eq('cart_id', cart.id)
      .order('created_at', { ascending: true }),
    'Failed to load cart items.'
  );

  return {
    cartId: cart.id,
    couponCode: cart.coupon_code || '',
    items: (rows || [])
      .filter((r) => r.product)
      .map((r) => ({
        cartItemId: r.id,
        product_id: r.product_id,
        variant_id: r.variant_id || null,
        quantity: r.quantity,
        product: hydrateProducts([r.product])[0],
      })),
  };
}

export async function syncUserCartItem(userId, productId, variantId = null, quantity = 1) {
  const supabase = requireSupabase();
  let { data: cart } = await execQuery(
    supabase.from('carts').select('id').eq('user_id', userId).maybeSingle(),
    'Failed to find cart.'
  );
  if (!cart) {
    const created = await execQuery(
      supabase.from('carts').insert({ user_id: userId }).select('id').single(),
      'Failed to create cart.'
    );
    cart = created.data;
  }

  let match = supabase
    .from('cart_items')
    .select('id, quantity')
    .eq('cart_id', cart.id)
    .eq('product_id', productId);
  match = variantId ? match.eq('variant_id', variantId) : match.is('variant_id', null);
  const { data: existing } = await execQuery(match.maybeSingle(), 'Failed to check cart item.');

  if (quantity <= 0) {
    if (existing) {
      await execQuery(supabase.from('cart_items').delete().eq('id', existing.id), 'Failed to remove cart item.');
    }
    return;
  }

  if (existing) {
    await execQuery(
      supabase.from('cart_items').update({ quantity }).eq('id', existing.id),
      'Failed to update cart quantity.'
    );
  } else {
    await execQuery(
      supabase.from('cart_items').insert({
        cart_id: cart.id,
        product_id: productId,
        variant_id: variantId || null,
        quantity,
      }),
      'Failed to add item to cart.'
    );
  }
}

export async function calculateCheckoutSummary(
  items,
  couponCode = null,
  deliveryState = null,
  deliveryPincode = null
) {
  const payload = items.map((item) => ({
    product_id: item.product_id,
    variant_id: item.variant_id || null,
    quantity: item.quantity,
  }));
  return execRpc(
    'calculate_checkout_summary',
    {
      p_items: payload,
      p_coupon_code: couponCode || null,
      p_delivery_state: deliveryState || null,
      p_delivery_pincode: deliveryPincode || null,
    },
    'Failed to calculate order summary.'
  );
}

export function normalizeCheckoutPaymentMethod(paymentMethod) {
  const normalized = String(paymentMethod ?? '').trim().toLowerCase();
  if (normalized === 'online' || normalized === 'razorpay') {
    return 'online';
  }
  if (normalized === 'cod') {
    return 'cod';
  }
  throw new Error(
    'Invalid or missing payment method. Choose Online Payment (Razorpay) or Cash on Delivery (COD).'
  );
}

export async function placeCustomerOrder({
  items,
  billingAddress,
  deliveryAddress,
  couponCode = null,
  paymentMethod,
  guestEmail = null,
  guestPhone = null,
  notes = null,
}) {
  const validatedMethod = normalizeCheckoutPaymentMethod(paymentMethod);
  const payload = items.map((item) => ({
    product_id: item.product_id,
    variant_id: item.variant_id || null,
    quantity: item.quantity,
  }));

  return execRpc(
    'place_customer_order',
    {
      p_items: payload,
      p_billing_address: billingAddress,
      p_delivery_address: deliveryAddress,
      p_coupon_code: couponCode || null,
      p_payment_method: validatedMethod,
      p_guest_email: guestEmail || null,
      p_guest_phone: guestPhone || null,
      p_notes: notes || null,
    },
    'Failed to place your order.'
  );
}

export async function trackOrderStatus(orderNumber, contact) {
  return execRpc(
    'track_order_status',
    {
      p_order_number: orderNumber,
      p_contact: contact,
    },
    'Failed to look up order status.'
  );
}

export async function fetchCustomerAddresses(customerId) {
  const supabase = requireSupabase();
  const { data } = await execQuery(
    supabase
      .from('customer_addresses')
      .select('*')
      .eq('customer_id', customerId)
      .order('is_default_shipping', { ascending: false })
      .order('created_at', { ascending: false }),
    'Failed to load saved addresses.'
  );
  return data || [];
}

export async function saveCustomerAddress(customerId, payload, addressId = null) {
  const supabase = requireSupabase();
  if (payload.is_default_shipping) {
    await supabase
      .from('customer_addresses')
      .update({ is_default_shipping: false })
      .eq('customer_id', customerId);
  }
  if (addressId) {
    const { data } = await execQuery(
      supabase
        .from('customer_addresses')
        .update(payload)
        .eq('id', addressId)
        .eq('customer_id', customerId)
        .select('*')
        .single(),
      'Failed to update address.'
    );
    return data;
  }
  const { data } = await execQuery(
    supabase
      .from('customer_addresses')
      .insert({ ...payload, customer_id: customerId })
      .select('*')
      .single(),
    'Failed to save address.'
  );
  return data;
}

export async function deleteCustomerAddress(customerId, addressId) {
  const supabase = requireSupabase();
  await execQuery(
    supabase.from('customer_addresses').delete().eq('id', addressId).eq('customer_id', customerId),
    'Failed to delete address.'
  );
}

export async function fetchCustomerOrders(customerId) {
  const supabase = requireSupabase();
  const { data } = await execQuery(
    supabase
      .from('orders')
      .select(
        '*, items:order_items(*), history:order_status_history(*), invoice:invoices(*, items:invoice_items(*), tax_breakdowns:invoice_tax_breakdowns(*)), payments:payments(id, razorpay_order_id, razorpay_payment_id, status, payment_method_type, paid_at)'
      )
      .eq('customer_id', customerId)
      .order('ordered_at', { ascending: false }),
    'Failed to load your orders.'
  );
  return data || [];
}

export async function createRazorpayOrder(orderId, guestEmail = null) {
  return apiRequest('/api/payments/razorpay/create-order', {
    method: 'POST',
    body: JSON.stringify({ order_id: orderId, guest_email: guestEmail || null }),
  });
}

export async function verifyRazorpayPayment({
  orderId,
  razorpayOrderId,
  razorpayPaymentId,
  razorpaySignature,
  guestEmail = null,
}) {
  return apiRequest('/api/payments/razorpay/verify', {
    method: 'POST',
    body: JSON.stringify({
      order_id: orderId,
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: razorpayPaymentId,
      razorpay_signature: razorpaySignature,
      guest_email: guestEmail || null,
    }),
  });
}

export async function recordRazorpayFailure({
  orderId,
  razorpayOrderId = null,
  razorpayPaymentId = null,
  status = 'failed',
  reason = null,
  errorCode = null,
  guestEmail = null,
}) {
  return apiRequest('/api/payments/razorpay/failure', {
    method: 'POST',
    body: JSON.stringify({
      order_id: orderId,
      razorpay_order_id: razorpayOrderId,
      razorpay_payment_id: razorpayPaymentId,
      status,
      reason,
      error_code: errorCode,
      guest_email: guestEmail || null,
    }),
  });
}

export async function finalizeCodOrder(orderId, guestEmail = null) {
  return apiRequest('/api/payments/cod/finalize', {
    method: 'POST',
    body: JSON.stringify({ order_id: orderId, guest_email: guestEmail || null }),
  });
}

export async function fetchOrderInvoice(orderId, guestEmail = null) {
  const qs = guestEmail ? `?email=${encodeURIComponent(guestEmail)}` : '';
  return apiRequest(`/api/invoices/${encodeURIComponent(orderId)}${qs}`);
}

export async function cancelCustomerOrder(orderId, reason) {
  return execRpc(
    'request_order_cancellation',
    { p_order_id: orderId, p_reason: reason || 'Cancelled by customer' },
    'Failed to cancel order.'
  );
}

export async function submitProductReview({ productId, rating, title, comment }) {
  return execRpc(
    'submit_product_review',
    {
      p_product_id: productId,
      p_rating: Number(rating),
      p_title: title || null,
      p_comment: comment,
    },
    'Failed to submit review.'
  );
}
