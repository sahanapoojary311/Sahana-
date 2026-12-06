import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useStorefront } from '@/contexts/StorefrontContext';
import { formatInr } from '@/lib/format';

export function CartDrawer() {
  const {
    isCartDrawerOpen,
    setCartDrawerOpen,
    cartItems,
    cartCount,
    cartSubtotal,
    updateCartQty,
  } = useStorefront();

  useEffect(() => {
    if (!isCartDrawerOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setCartDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isCartDrawerOpen, setCartDrawerOpen]);

  if (!isCartDrawerOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
      className="fixed inset-0 z-50 flex justify-end"
    >
      <div
        className="fixed inset-0 bg-[var(--color-ink)]/40"
        onClick={() => setCartDrawerOpen(false)}
        aria-hidden="true"
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-[var(--color-ivory)] shadow-[var(--shadow-drawer)]">
        <div className="flex items-center justify-between border-b border-[var(--color-sand)] bg-[var(--color-paper)] px-5 py-4">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-4 w-4 text-[var(--color-rose-gold-dark)]" aria-hidden="true" />
            <h2 className="font-[var(--font-serif)] text-xl font-medium text-[var(--color-ink)]">
              Your Bag ({cartCount})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCartDrawerOpen(false)}
            aria-label="Close shopping bag"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-ink)] hover:bg-[var(--color-cream)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5">
          {cartItems.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center space-y-4 text-center">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--color-blush)] text-[var(--color-rose-gold-dark)]">
                <ShoppingBag className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="font-[var(--font-serif)] text-xl text-[var(--color-ink)]">
                  Your bag is empty
                </p>
                <p className="text-xs text-[var(--color-muted)]">
                  Explore skincare, makeup, fragrances, and self-care essentials.
                </p>
              </div>
              <Link to="/shop" onClick={() => setCartDrawerOpen(false)}>
                <Button variant="primary" size="sm">
                  Browse Products
                </Button>
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-[var(--color-sand)]">
              {cartItems.map((item) => {
                const variant = item.variant_id
                  ? item.product?.variants?.find((v) => v.id === item.variant_id)
                  : null;
                const price = Number(variant?.selling_price ?? item.product?.selling_price ?? 0);

                return (
                  <li
                    key={`${item.product_id}-${item.variant_id || 'base'}`}
                    className="flex gap-4 py-4"
                  >
                    <Link
                      to={`/product/${item.product?.slug}`}
                      onClick={() => setCartDrawerOpen(false)}
                      className="h-24 w-20 shrink-0 overflow-hidden rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-cream)]"
                    >
                      {item.product?.primaryImage ? (
                        <img
                          src={item.product.primaryImage}
                          alt={item.product.name}
                          className="h-full w-full object-cover"
                        />
                      ) : null}
                    </Link>

                    <div className="flex flex-1 flex-col justify-between">
                      <div>
                        <Link
                          to={`/product/${item.product?.slug}`}
                          onClick={() => setCartDrawerOpen(false)}
                          className="text-sm font-medium text-[var(--color-ink)] hover:text-[var(--color-rose-gold-dark)]"
                        >
                          {item.product?.name}
                        </Link>
                        {variant ? (
                          <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                            {variant.variant_label}
                          </p>
                        ) : null}
                        <p className="mt-1 text-xs font-semibold text-[var(--color-ink)]">
                          {formatInr(price)}
                        </p>
                      </div>

                      <div className="mt-2 flex items-center justify-between">
                        <div className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-paper)]">
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(item.product_id, item.variant_id, item.quantity - 1)
                            }
                            aria-label={`Decrease quantity of ${item.product?.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center text-[var(--color-ink)] hover:bg-[var(--color-cream)]"
                          >
                            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                          <span className="min-w-[2rem] text-center text-xs font-medium">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateCartQty(item.product_id, item.variant_id, item.quantity + 1)
                            }
                            aria-label={`Increase quantity of ${item.product?.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center text-[var(--color-ink)] hover:bg-[var(--color-cream)]"
                          >
                            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => updateCartQty(item.product_id, item.variant_id, 0)}
                          aria-label={`Remove ${item.product?.name} from bag`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-muted)] hover:bg-[var(--color-error-bg)] hover:text-[var(--color-error)]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {cartItems.length > 0 ? (
          <div className="space-y-3 border-t border-[var(--color-sand)] bg-[var(--color-paper)] p-5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[var(--color-muted)]">Estimated Subtotal</span>
              <span className="font-semibold text-[var(--color-ink)]">
                {formatInr(cartSubtotal)}
              </span>
            </div>
            <p className="text-[11px] text-[var(--color-muted)]">
              Shipping, coupon discounts, and GST breakdown are calculated on the server at checkout.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <Link to="/cart" onClick={() => setCartDrawerOpen(false)}>
                <Button variant="secondary" className="w-full">
                  View Bag
                </Button>
              </Link>
              <Link to="/checkout" onClick={() => setCartDrawerOpen(false)}>
                <Button variant="primary" className="w-full">
                  Checkout
                </Button>
              </Link>
            </div>
          </div>
        ) : null}
      </aside>
    </div>
  );
}
