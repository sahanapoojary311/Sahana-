import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus, Tag, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StateNotice } from '@/components/ui/StateNotice';
import { useStorefront } from '@/contexts/StorefrontContext';
import { formatInr } from '@/lib/format';
import { calculateCheckoutSummary } from '@/services/storefrontService';

export function CartPage() {
  const { cartItems, updateCartQty, appliedCoupon, setAppliedCoupon } = useStorefront();
  const [couponInput, setCouponInput] = useState(appliedCoupon || '');
  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState('');
  const [loadingSummary, setLoadingSummary] = useState(false);

  useEffect(() => {
    if (cartItems.length === 0) {
      setSummary(null);
      setSummaryError('');
      return;
    }

    let cancelled = false;
    setLoadingSummary(true);
    setSummaryError('');
    calculateCheckoutSummary(cartItems, appliedCoupon || null, null)
      .then((res) => {
        if (!cancelled) setSummary(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setSummaryError(err instanceof Error ? err.message : 'Unable to calculate cart totals.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingSummary(false);
      });

    return () => {
      cancelled = true;
    };
  }, [cartItems, appliedCoupon]);

  const handleApplyCoupon = (event) => {
    event.preventDefault();
    setAppliedCoupon(couponInput.trim().toUpperCase());
  };

  return (
    <section className="vistora-container py-12 space-y-8">
      <div className="border-b border-[var(--color-sand)] pb-5">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-rose-gold-dark)] uppercase">
          Shopping Bag
        </p>
        <h1 className="mt-1 font-[var(--font-serif)] text-4xl font-medium text-[var(--color-ink)]">
          Your Cart
        </h1>
      </div>

      {cartItems.length === 0 ? (
        <StateNotice
          kind="empty"
          title="Your shopping bag is currently empty"
          description="Browse VISTORA beauty essentials to add items to your bag."
          action={
            <Link to="/shop">
              <Button variant="primary">Continue Shopping</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <ul className="divide-y divide-[var(--color-sand)] rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] px-5">
              {cartItems.map((item) => {
                const variant = item.variant_id
                  ? item.product?.variants?.find((v) => v.id === item.variant_id)
                  : null;
                const price = Number(variant?.selling_price ?? item.product?.selling_price ?? 0);

                return (
                  <li
                    key={`${item.product_id}-${item.variant_id || 'base'}`}
                    className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex gap-4">
                      <Link
                        to={`/product/${item.product?.slug}`}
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
                      <div>
                        <p className="text-[10px] font-semibold tracking-[0.1em] text-[var(--color-taupe)] uppercase">
                          {item.product?.brand?.name}
                        </p>
                        <Link
                          to={`/product/${item.product?.slug}`}
                          className="text-base font-medium text-[var(--color-ink)] hover:text-[var(--color-rose-gold-dark)]"
                        >
                          {item.product?.name}
                        </Link>
                        {variant ? (
                          <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                            {variant.variant_label}
                          </p>
                        ) : null}
                        <p className="mt-1.5 text-sm font-semibold text-[var(--color-ink)]">
                          {formatInr(price)}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:justify-end">
                      <div className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-ivory)]">
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQty(item.product_id, item.variant_id, item.quantity - 1)
                          }
                          aria-label={`Decrease quantity of ${item.product?.name}`}
                          className="inline-flex h-10 w-10 items-center justify-center hover:bg-[var(--color-cream)]"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span className="min-w-[2.25rem] text-center text-sm font-medium">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateCartQty(item.product_id, item.variant_id, item.quantity + 1)
                          }
                          aria-label={`Increase quantity of ${item.product?.name}`}
                          className="inline-flex h-10 w-10 items-center justify-center hover:bg-[var(--color-cream)]"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <div className="min-w-[84px] text-right text-sm font-semibold text-[var(--color-ink)]">
                        {formatInr(price * item.quantity)}
                      </div>

                      <button
                        type="button"
                        onClick={() => updateCartQty(item.product_id, item.variant_id, 0)}
                        aria-label={`Remove ${item.product?.name}`}
                        className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-muted)] hover:bg-[var(--color-error-bg)] hover:text-[var(--color-error)]"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <aside className="space-y-5 lg:col-span-4">
            <div className="rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-6 space-y-5">
              <h2 className="font-[var(--font-serif)] text-2xl font-medium text-[var(--color-ink)]">
                Order Summary
              </h2>

              <form onSubmit={handleApplyCoupon} className="space-y-2">
                <div className="flex items-end gap-2">
                  <div className="flex-1">
                    <Input
                      label="Promo / Coupon Code"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                      placeholder="Enter code"
                    />
                  </div>
                  <Button type="submit" variant="secondary" className="shrink-0">
                    <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Apply</span>
                  </Button>
                </div>
                {summary?.coupon_message ? (
                  <p
                    role="status"
                    className={`text-xs font-medium ${
                      summary.coupon_valid
                        ? 'text-[var(--color-success)]'
                        : 'text-[var(--color-error)]'
                    }`}
                  >
                    {summary.coupon_message}
                  </p>
                ) : null}
              </form>

              {summaryError ? (
                <StateNotice kind="error" title="Pricing check failed" description={summaryError} />
              ) : loadingSummary && !summary ? (
                <StateNotice kind="loading" title="Calculating server totals..." />
              ) : summary ? (
                <dl className="space-y-2.5 border-t border-[var(--color-sand)] pt-4 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-[var(--color-muted)]">Subtotal</dt>
                    <dd className="font-medium text-[var(--color-ink)]">
                      {formatInr(summary.subtotal)}
                    </dd>
                  </div>
                  {Number(summary.discount_amount) > 0 ? (
                    <div className="flex justify-between text-[var(--color-success)]">
                      <dt>Coupon Discount</dt>
                      <dd>-{formatInr(summary.discount_amount)}</dd>
                    </div>
                  ) : null}
                  <div className="flex justify-between">
                    <dt className="text-[var(--color-muted)]">Shipping</dt>
                    <dd className="font-medium text-[var(--color-ink)]">
                      {Number(summary.shipping_charge) === 0
                        ? 'Free / TBD'
                        : formatInr(summary.shipping_charge)}
                    </dd>
                  </div>
                  <div className="flex justify-between text-xs text-[var(--color-muted)]">
                    <dt>
                      GST {summary.prices_include_gst ? '(Included)' : '(Added)'}
                    </dt>
                    <dd>{formatInr(summary.tax_amount)}</dd>
                  </div>
                  <div className="flex justify-between border-t border-[var(--color-sand)] pt-3 text-base font-semibold text-[var(--color-ink)]">
                    <dt>Total</dt>
                    <dd>{formatInr(summary.final_amount)}</dd>
                  </div>
                </dl>
              ) : null}

              <Link to="/checkout" className="block">
                <Button variant="primary" size="lg" className="w-full" disabled={Boolean(summaryError)}>
                  Proceed to Checkout
                </Button>
              </Link>
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
