import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart, Minus, Plus, ShieldCheck, ShoppingBag, Star, Truck } from 'lucide-react';
import { ProductCard } from '@/components/storefront/ProductCard';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StateNotice } from '@/components/ui/StateNotice';
import { useStorefront } from '@/contexts/StorefrontContext';
import { formatInr } from '@/lib/format';
import { fetchProductBySlug, submitProductReview } from '@/services/storefrontService';

export function ProductDetailPage() {
  const { slug } = useParams();
  const queryClient = useQueryClient();
  const {
    user,
    bootstrap,
    addToCart,
    toggleWishlist,
    isInWishlist,
    recordProductView,
    recentlyViewed,
    showNotice,
  } = useStorefront();

  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);

  // Review state
  const [rating, setRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');

  const detailQuery = useQuery({
    queryKey: ['storefront-product-detail', slug],
    queryFn: () => fetchProductBySlug(slug),
    enabled: Boolean(slug),
  });

  const product = detailQuery.data?.product || null;
  const reviews = detailQuery.data?.reviews || [];
  const relatedProducts = detailQuery.data?.relatedProducts || [];

  useEffect(() => {
    if (!product) return;
    recordProductView(product);
    setActiveImageIndex(0);
    setQuantity(1);
    if (product.variants?.length > 0) {
      setSelectedVariantId(product.variants[0].id);
    } else {
      setSelectedVariantId(null);
    }
  }, [product, recordProductView]);

  const selectedVariant = useMemo(() => {
    if (!product || !selectedVariantId) return null;
    return product.variants?.find((v) => v.id === selectedVariantId) || null;
  }, [product, selectedVariantId]);

  const availableStock = useMemo(() => {
    if (!product) return 0;
    const invRow = (product.inventoryRows || []).find((inv) =>
      selectedVariant ? inv.variant_id === selectedVariant.id : inv.variant_id === null
    );
    if (!invRow) return Number(product.totalStock || 0);
    return Math.max(0, Number(invRow.stock_quantity || 0) - Number(invRow.reserved_quantity || 0));
  }, [product, selectedVariant]);

  if (detailQuery.isLoading) {
    return (
      <div className="vistora-container py-12">
        <StateNotice kind="loading" title="Loading product details..." />
      </div>
    );
  }

  if (detailQuery.isError || !product) {
    return (
      <div className="vistora-container py-12 space-y-4">
        <StateNotice
          kind="error"
          title="Product not found"
          description="This item may have been archived or is not currently available."
          action={
            <Link to="/shop">
              <Button variant="secondary" size="sm">
                Back to Shop
              </Button>
            </Link>
          }
        />
      </div>
    );
  }

  const displayMrp = Number(selectedVariant?.mrp ?? product.mrp);
  const displayPrice = Number(selectedVariant?.selling_price ?? product.selling_price);
  const hasDiscount = displayMrp > displayPrice;
  const wishlisted = isInWishlist(product.id, selectedVariant?.id || null);
  const gallery = product.images || [];
  const activeImage = gallery[activeImageIndex] || gallery[0] || null;
  const shipping = bootstrap.shippingSettings;

  const handleAddToCart = async () => {
    if (availableStock < 1 || adding) return;
    setAdding(true);
    try {
      await addToCart(product, selectedVariant?.id || null, quantity, true);
    } finally {
      setAdding(false);
    }
  };

  const handleReviewSubmit = async (event) => {
    event.preventDefault();
    if (!reviewComment.trim()) {
      setReviewError('Please write your review comment.');
      return;
    }
    setReviewError('');
    setReviewSubmitting(true);
    try {
      await submitProductReview({
        productId: product.id,
        rating,
        title: reviewTitle,
        comment: reviewComment,
      });
      setReviewTitle('');
      setReviewComment('');
      showNotice('Thank you! Your review has been published.');
      queryClient.invalidateQueries({ queryKey: ['storefront-product-detail', slug] });
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to submit review.');
    } finally {
      setReviewSubmitting(false);
    }
  };

  const otherRecentlyViewed = recentlyViewed.filter((item) => item.id !== product.id).slice(0, 4);

  return (
    <section className="vistora-container py-8 sm:py-12 space-y-14">
      {/* Breadcrumbs */}
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-muted)]">
        <Link to="/" className="hover:text-[var(--color-ink)]">
          Home
        </Link>
        <span>/</span>
        {product.category ? (
          <>
            <Link to={`/categories/${product.category.slug}`} className="hover:text-[var(--color-ink)]">
              {product.category.name}
            </Link>
            <span>/</span>
          </>
        ) : null}
        <span className="font-medium text-[var(--color-ink)]">{product.name}</span>
      </nav>

      {/* Main Product Grid */}
      <div className="grid gap-10 lg:grid-cols-12">
        {/* Gallery */}
        <div className="space-y-3 lg:col-span-6">
          <div className="aspect-[4/5] w-full overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-cream)]">
            {activeImage ? (
              <img
                src={activeImage.image_url}
                alt={activeImage.alt_text || product.name}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm text-[var(--color-taupe)]">
                No product image uploaded
              </div>
            )}
          </div>

          {gallery.length > 1 ? (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {gallery.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImageIndex(idx)}
                  aria-label={`View image ${idx + 1}`}
                  className={`h-20 w-16 shrink-0 overflow-hidden rounded-[var(--radius-sm)] border ${
                    idx === activeImageIndex
                      ? 'border-[var(--color-rose-gold-dark)] ring-1 ring-[var(--color-rose-gold-dark)]'
                      : 'border-[var(--color-sand)]'
                  }`}
                >
                  <img src={img.image_url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {/* Details & Purchase Controls */}
        <div className="space-y-6 lg:col-span-6">
          <div>
            {product.brand ? (
              <Link
                to={`/brands/${product.brand.slug}`}
                className="text-xs font-semibold tracking-[0.14em] text-[var(--color-rose-gold-dark)] uppercase hover:underline"
              >
                {product.brand.name}
              </Link>
            ) : null}
            <h1 className="mt-2 font-[var(--font-serif)] text-3xl font-medium text-[var(--color-ink)] sm:text-4xl">
              {product.name}
            </h1>

            <div className="mt-3 flex flex-wrap items-center gap-3">
              {Number(product.review_count) > 0 ? (
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--color-ink)]">
                  <Star className="h-4 w-4 fill-[var(--color-rose-gold-dark)] text-[var(--color-rose-gold-dark)]" aria-hidden="true" />
                  <span>{Number(product.avg_rating).toFixed(1)}</span>
                  <span className="text-[var(--color-muted)]">({product.review_count} reviews)</span>
                </div>
              ) : (
                <span className="text-xs text-[var(--color-muted)]">No customer reviews yet</span>
              )}
              <span className="text-xs text-[var(--color-taupe)]">
                SKU: {selectedVariant?.sku || product.sku}
              </span>
            </div>
          </div>

          {/* Pricing */}
          <div className="flex flex-wrap items-baseline gap-3 border-y border-[var(--color-sand)] py-4">
            <span className="text-2xl font-semibold text-[var(--color-ink)]">
              {formatInr(displayPrice)}
            </span>
            {hasDiscount ? (
              <>
                <span className="text-base text-[var(--color-taupe)] line-through">
                  {formatInr(displayMrp)}
                </span>
                <Badge tone="blush">Save {formatInr(displayMrp - displayPrice)}</Badge>
              </>
            ) : null}
            <span className="w-full text-xs text-[var(--color-muted)]">
              Inclusive of applicable taxes where configured.
            </span>
          </div>

          {product.short_description ? (
            <p className="text-sm leading-relaxed text-[var(--color-muted)]">
              {product.short_description}
            </p>
          ) : null}

          {/* Variants */}
          {product.variants?.length > 0 ? (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold tracking-[0.08em] text-[var(--color-ink)] uppercase">
                Select Option:{' '}
                <span className="font-normal text-[var(--color-muted)]">
                  {selectedVariant?.variant_label}
                </span>
              </p>
              <div className="flex flex-wrap gap-2.5">
                {product.variants.map((variant) => {
                  const selected = variant.id === selectedVariant?.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => setSelectedVariantId(variant.id)}
                      className={`inline-flex min-h-[42px] items-center gap-2 rounded-[var(--radius-sm)] border px-3.5 py-2 text-xs font-medium transition-colors ${
                        selected
                          ? 'border-[var(--color-rose-gold-dark)] bg-[var(--color-blush)] text-[var(--color-ink)]'
                          : 'border-[var(--color-sand)] bg-[var(--color-paper)] text-[var(--color-ink)] hover:border-[var(--color-rose-gold)]'
                      }`}
                    >
                      {variant.colour_hex ? (
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-[var(--color-sand)]"
                          style={{ backgroundColor: variant.colour_hex }}
                          aria-hidden="true"
                        />
                      ) : null}
                      <span>{variant.variant_label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Stock & Quantity + CTA */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              {availableStock > 5 ? (
                <Badge tone="success">In Stock</Badge>
              ) : availableStock > 0 ? (
                <Badge tone="warning">Limited Stock ({availableStock} left)</Badge>
              ) : (
                <Badge tone="error">Out of Stock</Badge>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex min-h-[46px] items-center rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-paper)]">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="inline-flex h-[44px] w-[44px] items-center justify-center hover:bg-[var(--color-cream)]"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="min-w-[2.5rem] text-center text-sm font-medium">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, availableStock), q + 1))}
                  aria-label="Increase quantity"
                  className="inline-flex h-[44px] w-[44px] items-center justify-center hover:bg-[var(--color-cream)]"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <Button
                variant="primary"
                size="lg"
                disabled={availableStock < 1}
                isLoading={adding}
                onClick={handleAddToCart}
                className="flex-1"
              >
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                <span>{availableStock < 1 ? 'Out of Stock' : 'Add to Bag'}</span>
              </Button>

              <Button
                variant="secondary"
                size="lg"
                onClick={() => toggleWishlist(product, selectedVariant?.id || null)}
                aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
              >
                <Heart
                  className={`h-4 w-4 ${
                    wishlisted
                      ? 'fill-[var(--color-rose-gold-dark)] text-[var(--color-rose-gold-dark)]'
                      : ''
                  }`}
                  aria-hidden="true"
                />
              </Button>
            </div>
          </div>

          {/* Delivery & Authenticity Summary */}
          <div className="space-y-2.5 rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-cream)] p-4 text-xs text-[var(--color-muted)]">
            <div className="flex items-start gap-2.5">
              <Truck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-rose-gold-dark)]" aria-hidden="true" />
              <div>
                <p className="font-medium text-[var(--color-ink)]">Delivery Across India</p>
                <p>
                  {shipping?.default_shipping_charge !== null &&
                  shipping?.default_shipping_charge !== undefined
                    ? `Standard shipping: ${formatInr(shipping.default_shipping_charge)}`
                    : 'Shipping charge calculated at checkout.'}
                  {shipping?.estimated_delivery_days
                    ? ` • Estimated delivery: ${shipping.estimated_delivery_days}`
                    : ''}
                </p>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--color-rose-gold-dark)]" aria-hidden="true" />
              <p>
                100% Authentic Product — sourced and fulfilled directly by VISTORA.{' '}
                <Link to="/return-refund-policy" className="underline">
                  View Return Policy
                </Link>
                .
              </p>
            </div>
          </div>

          {/* Description & Specifications */}
          <div className="space-y-4 border-t border-[var(--color-sand)] pt-5">
            {product.description ? (
              <div>
                <h2 className="font-[var(--font-serif)] text-xl font-medium text-[var(--color-ink)]">
                  Product Description
                </h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-[var(--color-muted)]">
                  {product.description}
                </p>
              </div>
            ) : null}

            {(product.skin_types?.length > 0 || product.concerns?.length > 0) ? (
              <div className="flex flex-wrap gap-2">
                {product.skin_types?.map((st) => (
                  <Badge key={st} tone="neutral">
                    Skin: {st}
                  </Badge>
                ))}
                {product.concerns?.map((cn) => (
                  <Badge key={cn} tone="blush">
                    {cn}
                  </Badge>
                ))}
              </div>
            ) : null}

            {product.specifications && Object.keys(product.specifications).length > 0 ? (
              <div>
                <h2 className="font-[var(--font-serif)] text-xl font-medium text-[var(--color-ink)]">
                  Specifications
                </h2>
                <dl className="mt-2 divide-y divide-[var(--color-sand)] border-y border-[var(--color-sand)] text-xs">
                  {Object.entries(product.specifications).map(([key, val]) => (
                    <div key={key} className="grid grid-cols-3 gap-2 py-2.5">
                      <dt className="font-medium text-[var(--color-ink)] capitalize">
                        {key.replace(/_/g, ' ')}
                      </dt>
                      <dd className="col-span-2 text-[var(--color-muted)]">{String(val)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Customer Reviews */}
      <div className="border-t border-[var(--color-sand)] pt-10">
        <h2 className="font-[var(--font-serif)] text-3xl font-medium text-[var(--color-ink)]">
          Customer Reviews
        </h2>

        <div className="mt-6 grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {reviews.length === 0 ? (
              <StateNotice
                kind="empty"
                title="No reviews yet for this product"
                description="Be the first verified shopper to share your honest experience."
              />
            ) : (
              reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1 text-[var(--color-rose-gold-dark)]">
                      {Array.from({ length: rev.rating }).map((_, i) => (
                        <Star key={i} className="h-4 w-4 fill-current" aria-hidden="true" />
                      ))}
                    </div>
                    {rev.is_verified_purchase ? (
                      <Badge tone="success">Verified Purchase</Badge>
                    ) : null}
                  </div>
                  {rev.title ? (
                    <h3 className="mt-2 font-[var(--font-serif)] text-lg font-medium">{rev.title}</h3>
                  ) : null}
                  <p className="mt-1.5 text-sm text-[var(--color-muted)]">{rev.comment}</p>
                  <p className="mt-3 text-xs font-medium text-[var(--color-taupe)]">
                    {rev.reviewer_name}
                  </p>
                </article>
              ))
            )}
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-cream)] p-6">
              <h3 className="font-[var(--font-serif)] text-2xl font-medium text-[var(--color-ink)]">
                Write a Review
              </h3>
              {!user ? (
                <div className="mt-4 space-y-3">
                  <p className="text-sm text-[var(--color-muted)]">
                    Sign in to submit a rating and review for this product.
                  </p>
                  <Link to="/login">
                    <Button variant="primary" size="sm">
                      Sign In to Review
                    </Button>
                  </Link>
                </div>
              ) : (
                <form onSubmit={handleReviewSubmit} className="mt-4 space-y-4">
                  <div>
                    <label
                      htmlFor="review-rating"
                      className="block text-xs font-medium tracking-[0.04em] text-[var(--color-ink)] uppercase"
                    >
                      Rating
                    </label>
                    <select
                      id="review-rating"
                      value={rating}
                      onChange={(e) => setRating(Number(e.target.value))}
                      className="mt-1.5 min-h-[42px] w-full rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-paper)] px-3 text-sm"
                    >
                      <option value={5}>5 Stars — Excellent</option>
                      <option value={4}>4 Stars — Very Good</option>
                      <option value={3}>3 Stars — Good</option>
                      <option value={2}>2 Stars — Fair</option>
                      <option value={1}>1 Star — Poor</option>
                    </select>
                  </div>

                  <Input
                    label="Review Title (Optional)"
                    value={reviewTitle}
                    onChange={(e) => setReviewTitle(e.target.value)}
                    placeholder="Summarize your experience"
                  />

                  <div>
                    <label
                      htmlFor="review-comment"
                      className="block text-xs font-medium tracking-[0.04em] text-[var(--color-ink)] uppercase"
                    >
                      Your Review *
                    </label>
                    <textarea
                      id="review-comment"
                      rows={4}
                      required
                      value={reviewComment}
                      onChange={(e) => setReviewComment(e.target.value)}
                      placeholder="Share texture, finish, skin feel, or fragrance notes..."
                      className="mt-1.5 w-full rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-3 text-sm"
                    />
                  </div>

                  {reviewError ? (
                    <p role="alert" className="text-xs font-medium text-[var(--color-error)]">
                      {reviewError}
                    </p>
                  ) : null}

                  <Button type="submit" variant="primary" isLoading={reviewSubmitting}>
                    Submit Review
                  </Button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 ? (
        <div className="border-t border-[var(--color-sand)] pt-10 space-y-6">
          <h2 className="font-[var(--font-serif)] text-3xl font-medium text-[var(--color-ink)]">
            You May Also Like
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 sm:gap-6">
            {relatedProducts.map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </div>
      ) : null}

      {/* Recently Viewed */}
      {otherRecentlyViewed.length > 0 ? (
        <div className="border-t border-[var(--color-sand)] pt-10 space-y-5">
          <h2 className="font-[var(--font-serif)] text-2xl font-medium text-[var(--color-ink)]">
            Recently Viewed
          </h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {otherRecentlyViewed.map((item) => (
              <Link
                key={item.id}
                to={`/product/${item.slug}`}
                className="flex items-center gap-3 rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-3 hover:border-[var(--color-rose-gold)]"
              >
                {item.primaryImage ? (
                  <img
                    src={item.primaryImage}
                    alt={item.name}
                    className="h-14 w-12 shrink-0 rounded-[var(--radius-sm)] object-cover"
                  />
                ) : null}
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-[var(--color-ink)]">{item.name}</p>
                  <p className="mt-0.5 text-xs text-[var(--color-rose-gold-dark)]">
                    {formatInr(item.selling_price)}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
