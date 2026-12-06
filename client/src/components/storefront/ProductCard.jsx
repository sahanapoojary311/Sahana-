import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ShoppingBag } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { useStorefront } from '@/contexts/StorefrontContext';
import { formatInr } from '@/lib/format';

export function ProductCard({ product }) {
  const { addToCart, toggleWishlist, isInWishlist } = useStorefront();
  const [adding, setAdding] = useState(false);

  const wishlisted = isInWishlist(product.id);
  const outOfStock = Number(product.totalStock || 0) <= 0;
  const hasDiscount = Number(product.mrp) > Number(product.selling_price);
  const swatches = (product.variants || []).filter((v) => v.colour_hex).slice(0, 4);

  let badge = null;
  if (outOfStock) {
    badge = { label: 'Sold Out', tone: 'neutral' };
  } else if (product.is_new_arrival) {
    badge = { label: 'New', tone: 'blush' };
  } else if (product.is_best_seller) {
    badge = { label: 'Best Seller', tone: 'blush' };
  } else if (hasDiscount) {
    badge = { label: `${Math.round(Number(product.discount_percent || 0))}% Off`, tone: 'info' };
  }

  const handleQuickAdd = async () => {
    if (outOfStock || adding) return;
    setAdding(true);
    try {
      await addToCart(product, null, 1, true);
    } finally {
      setAdding(false);
    }
  };

  return (
    <article className="group flex flex-col bg-[var(--color-paper)] transition-colors">
      {/* 4:5 Portrait Media Area */}
      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-cream)]">
        <Link
          to={`/product/${product.slug}`}
          className="block h-full w-full"
          aria-label={`View ${product.name}`}
        >
          {product.primaryImage ? (
            <>
              <img
                src={product.primaryImage}
                alt={product.images?.[0]?.alt_text || product.name}
                loading="lazy"
                className={`h-full w-full object-cover transition-all duration-300 ${
                  product.secondaryImage && product.secondaryImage !== product.primaryImage
                    ? 'group-hover:opacity-0'
                    : 'group-hover:scale-[1.03]'
                }`}
              />
              {product.secondaryImage && product.secondaryImage !== product.primaryImage ? (
                <img
                  src={product.secondaryImage}
                  alt=""
                  aria-hidden="true"
                  loading="lazy"
                  className="absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                />
              ) : null}
            </>
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center p-4 text-center">
              <span className="font-[var(--font-serif)] text-lg text-[var(--color-taupe)]">
                VISTORA
              </span>
              <span className="mt-1 text-[11px] text-[var(--color-muted)]">No image uploaded</span>
            </div>
          )}
        </Link>

        {badge ? (
          <div className="pointer-events-none absolute top-2.5 left-2.5">
            <Badge tone={badge.tone}>{badge.label}</Badge>
          </div>
        ) : null}

        <button
          type="button"
          onClick={() => toggleWishlist(product)}
          aria-label={wishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
          aria-pressed={wishlisted}
          className="absolute top-1.5 right-1.5 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[var(--color-paper)]/90 text-[var(--color-ink)] shadow-[var(--shadow-subtle)] transition-colors hover:bg-[var(--color-blush)]"
        >
          <Heart
            className={`h-[18px] w-[18px] ${
              wishlisted ? 'fill-[var(--color-rose-gold-dark)] text-[var(--color-rose-gold-dark)]' : ''
            }`}
            aria-hidden="true"
          />
        </button>
      </div>

      {/* Product Information */}
      <div className="flex flex-1 flex-col justify-between pt-3 pb-1">
        <div>
          {product.brand?.name ? (
            <p className="text-[10px] font-semibold tracking-[0.12em] text-[var(--color-taupe)] uppercase">
              {product.brand.name}
            </p>
          ) : null}
          <h3 className="mt-1 font-[var(--font-sans)] text-sm font-medium leading-snug text-[var(--color-ink)]">
            <Link
              to={`/product/${product.slug}`}
              className="line-clamp-2 hover:text-[var(--color-rose-gold-dark)]"
            >
              {product.name}
            </Link>
          </h3>

          <div className="mt-1.5 flex flex-wrap items-baseline gap-2">
            <span className="text-sm font-semibold text-[var(--color-ink)]">
              {formatInr(product.selling_price)}
            </span>
            {hasDiscount ? (
              <span className="text-xs text-[var(--color-taupe)] line-through">
                {formatInr(product.mrp)}
              </span>
            ) : null}
          </div>

          {swatches.length > 0 ? (
            <div className="mt-2 flex items-center gap-1.5" aria-label="Available shades">
              {swatches.map((swatch) => (
                <span
                  key={swatch.id}
                  title={swatch.shade_name || swatch.colour_name || swatch.variant_label}
                  className="h-3.5 w-3.5 rounded-full border border-[var(--color-sand)]"
                  style={{ backgroundColor: swatch.colour_hex }}
                />
              ))}
              {product.variants.length > swatches.length ? (
                <span className="text-[11px] text-[var(--color-muted)]">
                  +{product.variants.length - swatches.length}
                </span>
              ) : null}
            </div>
          ) : null}
        </div>

        <div className="mt-3">
          {product.has_variants && product.variants?.length > 0 ? (
            <Link
              to={`/product/${product.slug}`}
              className="inline-flex min-h-[40px] w-full items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-ivory)] px-3 text-xs font-medium tracking-[0.08em] text-[var(--color-ink)] uppercase transition-colors hover:border-[var(--color-rose-gold)] hover:text-[var(--color-rose-gold-dark)]"
            >
              Select Options
            </Link>
          ) : (
            <button
              type="button"
              disabled={outOfStock || adding}
              onClick={handleQuickAdd}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-1.5 rounded-[var(--radius-sm)] border border-[var(--color-rose-gold)] bg-[var(--color-paper)] px-3 text-xs font-medium tracking-[0.08em] text-[var(--color-rose-gold-dark)] uppercase transition-colors hover:bg-[var(--color-rose-gold)] hover:text-[var(--color-white)] disabled:cursor-not-allowed disabled:border-[var(--color-sand)] disabled:text-[var(--color-taupe)] disabled:hover:bg-[var(--color-paper)]"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{outOfStock ? 'Out of Stock' : adding ? 'Adding...' : 'Add to Bag'}</span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
