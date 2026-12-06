import { Link } from 'react-router-dom';
import { Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { StateNotice } from '@/components/ui/StateNotice';
import { useStorefront } from '@/contexts/StorefrontContext';
import { formatInr } from '@/lib/format';

export function WishlistPage() {
  const { wishlistItems, toggleWishlist, addToCart } = useStorefront();

  return (
    <section className="vistora-container py-12 space-y-8">
      <div className="border-b border-[var(--color-sand)] pb-5">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-rose-gold-dark)] uppercase">
          Saved Essentials
        </p>
        <h1 className="mt-1 font-[var(--font-serif)] text-4xl font-medium text-[var(--color-ink)]">
          My Wishlist ({wishlistItems.length})
        </h1>
      </div>

      {wishlistItems.length === 0 ? (
        <StateNotice
          kind="empty"
          title="Your wishlist is empty"
          description="Tap the heart icon on any beauty product to save it here for later."
          action={
            <Link to="/shop">
              <Button variant="primary" size="sm">
                Explore Products
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {wishlistItems.map((item) => {
            const product = item.product;
            if (!product) return null;
            const outOfStock = Number(product.totalStock || 0) <= 0;

            return (
              <article
                key={`${item.product_id}-${item.variant_id || 'base'}`}
                className="flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-4"
              >
                <div>
                  <Link
                    to={`/product/${product.slug}`}
                    className="block aspect-[4/5] overflow-hidden rounded-[var(--radius-sm)] bg-[var(--color-cream)]"
                  >
                    {product.primaryImage ? (
                      <img
                        src={product.primaryImage}
                        alt={product.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-[var(--color-taupe)]">
                        <Heart className="h-5 w-5" aria-hidden="true" />
                      </div>
                    )}
                  </Link>
                  <p className="mt-3 text-[10px] font-semibold tracking-[0.1em] text-[var(--color-taupe)] uppercase">
                    {product.brand?.name}
                  </p>
                  <Link
                    to={`/product/${product.slug}`}
                    className="mt-1 block text-sm font-medium text-[var(--color-ink)] hover:text-[var(--color-rose-gold-dark)]"
                  >
                    {product.name}
                  </Link>
                  <p className="mt-1 text-sm font-semibold text-[var(--color-ink)]">
                    {formatInr(product.selling_price)}
                  </p>
                </div>

                <div className="mt-4 flex gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    disabled={outOfStock}
                    onClick={() => addToCart(product, item.variant_id || null, 1, true)}
                    className="flex-1"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{outOfStock ? 'Sold Out' : 'Move to Bag'}</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    aria-label={`Remove ${product.name} from wishlist`}
                    onClick={() => toggleWishlist(product, item.variant_id || null)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
