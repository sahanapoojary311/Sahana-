import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StateNotice } from '@/components/ui/StateNotice';
import { useStorefront } from '@/contexts/StorefrontContext';
import { formatInr } from '@/lib/format';
import {
  calculateCheckoutSummary,
  fetchCustomerAddresses,
  placeCustomerOrder,
} from '@/services/storefrontService';

const INDIAN_STATES = [
  'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Delhi', 'Goa',
  'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka',
  'Kerala', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland',
  'Odisha', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura',
  'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

const EMPTY_ADDRESS = {
  recipient_name: '',
  phone: '',
  line1: '',
  line2: '',
  landmark: '',
  city: '',
  state: 'Maharashtra',
  pincode: '',
  country: 'India',
};

export function CheckoutPage() {
  const {
    user,
    customerProfile,
    cartItems,
    appliedCoupon,
    setAppliedCoupon,
    clearCartLocal,
  } = useStorefront();

  const [savedAddresses, setSavedAddresses] = useState([]);
  const [selectedAddressId, setSelectedAddressId] = useState('new');
  const [deliveryAddress, setDeliveryAddress] = useState(EMPTY_ADDRESS);
  const [billingSame, setBillingSame] = useState(true);
  const [billingAddress, setBillingAddress] = useState(EMPTY_ADDRESS);
  const [guestEmail, setGuestEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [couponInput, setCouponInput] = useState(appliedCoupon || '');
  const [paymentMethod, setPaymentMethod] = useState('online');

  const [summary, setSummary] = useState(null);
  const [summaryError, setSummaryError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  useEffect(() => {
    if (!customerProfile?.id) {
      setSavedAddresses([]);
      return;
    }
    fetchCustomerAddresses(customerProfile.id)
      .then((rows) => {
        setSavedAddresses(rows);
        const def = rows.find((r) => r.is_default_shipping) || rows[0];
        if (def) {
          setSelectedAddressId(def.id);
          setDeliveryAddress({
            recipient_name: def.recipient_name,
            phone: def.phone,
            line1: def.line1,
            line2: def.line2 || '',
            landmark: def.landmark || '',
            city: def.city,
            state: def.state,
            pincode: def.pincode,
            country: def.country || 'India',
          });
        }
      })
      .catch(() => {});
  }, [customerProfile]);

  useEffect(() => {
    if (cartItems.length === 0 || confirmedOrder) return;
    let cancelled = false;
    setSummaryError('');
    calculateCheckoutSummary(cartItems, appliedCoupon || null, deliveryAddress.state)
      .then((res) => {
        if (!cancelled) setSummary(res);
      })
      .catch((err) => {
        if (!cancelled) {
          setSummaryError(err instanceof Error ? err.message : 'Unable to validate checkout.');
        }
      });

    return () => {
      cancelled = true;
    };
  }, [cartItems, appliedCoupon, deliveryAddress.state, confirmedOrder]);

  const handleSelectSavedAddress = (addrId) => {
    setSelectedAddressId(addrId);
    if (addrId === 'new') {
      setDeliveryAddress(EMPTY_ADDRESS);
      return;
    }
    const found = savedAddresses.find((a) => a.id === addrId);
    if (found) {
      setDeliveryAddress({
        recipient_name: found.recipient_name,
        phone: found.phone,
        line1: found.line1,
        line2: found.line2 || '',
        landmark: found.landmark || '',
        city: found.city,
        state: found.state,
        pincode: found.pincode,
        country: found.country || 'India',
      });
    }
  };

  const handlePlaceOrder = async (event) => {
    event.preventDefault();
    setOrderError('');

    if (!deliveryAddress.recipient_name.trim() || !deliveryAddress.line1.trim() || !deliveryAddress.city.trim()) {
      setOrderError('Please complete all required delivery address fields.');
      return;
    }
    if (!/^[0-9]{6}$/.test(deliveryAddress.pincode.trim())) {
      setOrderError('Please enter a valid 6-digit Indian pincode.');
      return;
    }
    if (!user && (!guestEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail.trim()))) {
      setOrderError('Please enter a valid email address for guest order updates.');
      return;
    }

    setSubmitting(true);
    try {
      const result = await placeCustomerOrder({
        items: cartItems,
        deliveryAddress,
        billingAddress: billingSame ? deliveryAddress : billingAddress,
        couponCode: appliedCoupon || null,
        paymentMethod,
        guestEmail: user ? null : guestEmail.trim(),
        guestPhone: deliveryAddress.phone.trim(),
        notes,
      });

      setConfirmedOrder(result);
      await clearCartLocal();
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'Could not place your order.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <section className="vistora-container py-14">
        <div className="mx-auto max-w-2xl rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-8 text-center shadow-[var(--shadow-subtle)] space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--color-success-bg)] text-[var(--color-success)]">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </div>
          <Badge tone="success">Order Recorded</Badge>
          <h1 className="font-[var(--font-serif)] text-4xl font-medium text-[var(--color-ink)]">
            Thank You for Your Order
          </h1>
          <p className="text-sm text-[var(--color-muted)]">
            Your order number is{' '}
            <strong className="text-[var(--color-ink)]">{confirmedOrder.order_number}</strong> for{' '}
            <strong className="text-[var(--color-ink)]">
              {formatInr(confirmedOrder.final_amount)}
            </strong>
            . Payment status:{' '}
            <strong className="uppercase">{confirmedOrder.payment_status}</strong>.
          </p>
          <p className="text-xs text-[var(--color-muted)]">
            Online payment gateway processing will be connected in the Payment &amp; GST phase. You
            can track your order anytime using your order number and email or phone.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link to={`/orders/track?order=${encodeURIComponent(confirmedOrder.order_number)}`}>
              <Button variant="primary">Track Order</Button>
            </Link>
            {user ? (
              <Link to="/orders">
                <Button variant="secondary">View My Orders</Button>
              </Link>
            ) : null}
            <Link to="/shop">
              <Button variant="ghost">Continue Shopping</Button>
            </Link>
          </div>
        </div>
      </section>
    );
  }

  if (cartItems.length === 0) {
    return (
      <section className="vistora-container py-12">
        <StateNotice
          kind="empty"
          title="Your bag is empty"
          description="Add products to your shopping bag before checking out."
          action={
            <Link to="/shop">
              <Button variant="primary" size="sm">
                Browse Products
              </Button>
            </Link>
          }
        />
      </section>
    );
  }

  return (
    <section className="vistora-container py-12 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--color-sand)] pb-5">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-rose-gold-dark)] uppercase">
            Secure Checkout
          </p>
          <h1 className="mt-1 font-[var(--font-serif)] text-4xl font-medium text-[var(--color-ink)]">
            Delivery &amp; Order Review
          </h1>
        </div>
        {!user ? (
          <p className="text-xs text-[var(--color-muted)]">
            Checking out as Guest &bull;{' '}
            <Link to="/login" className="font-medium text-[var(--color-rose-gold-dark)] underline">
              Sign in for saved addresses
            </Link>
          </p>
        ) : null}
      </div>

      <form onSubmit={handlePlaceOrder} className="grid gap-10 lg:grid-cols-12">
        <div className="space-y-8 lg:col-span-7">
          {!user ? (
            <div className="rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-6 space-y-4">
              <h2 className="font-[var(--font-serif)] text-2xl font-medium">Guest Contact</h2>
              <Input
                label="Email Address"
                type="email"
                required
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                placeholder="you@example.com"
                hint="Used to send order confirmation and look up order tracking."
              />
            </div>
          ) : null}

          <div className="rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-6 space-y-5">
            <h2 className="font-[var(--font-serif)] text-2xl font-medium">Delivery Address</h2>

            {savedAddresses.length > 0 ? (
              <div className="space-y-2">
                <p className="text-xs font-medium tracking-[0.04em] uppercase">
                  Choose Saved Address
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {savedAddresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => handleSelectSavedAddress(addr.id)}
                      className={`rounded-[var(--radius-sm)] border p-3 text-left text-xs ${
                        selectedAddressId === addr.id
                          ? 'border-[var(--color-rose-gold-dark)] bg-[var(--color-blush)]'
                          : 'border-[var(--color-sand)] bg-[var(--color-ivory)]'
                      }`}
                    >
                      <p className="font-semibold text-[var(--color-ink)]">
                        {addr.label} — {addr.recipient_name}
                      </p>
                      <p className="mt-1 text-[var(--color-muted)]">
                        {addr.line1}, {addr.city}, {addr.state} {addr.pincode}
                      </p>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => handleSelectSavedAddress('new')}
                    className={`rounded-[var(--radius-sm)] border p-3 text-left text-xs ${
                      selectedAddressId === 'new'
                        ? 'border-[var(--color-rose-gold-dark)] bg-[var(--color-blush)]'
                        : 'border-[var(--color-sand)] bg-[var(--color-ivory)]'
                    }`}
                  >
                    + Enter a Different Address
                  </button>
                </div>
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <Input
                label="Recipient Full Name"
                required
                value={deliveryAddress.recipient_name}
                onChange={(e) =>
                  setDeliveryAddress((p) => ({ ...p, recipient_name: e.target.value }))
                }
              />
              <Input
                label="Mobile Number"
                type="tel"
                required
                value={deliveryAddress.phone}
                onChange={(e) => setDeliveryAddress((p) => ({ ...p, phone: e.target.value }))}
                placeholder="10-digit mobile number"
              />
              <div className="sm:col-span-2">
                <Input
                  label="Address Line 1"
                  required
                  value={deliveryAddress.line1}
                  onChange={(e) => setDeliveryAddress((p) => ({ ...p, line1: e.target.value }))}
                  placeholder="House/Flat No., Building, Street"
                />
              </div>
              <Input
                label="Address Line 2 (Optional)"
                value={deliveryAddress.line2}
                onChange={(e) => setDeliveryAddress((p) => ({ ...p, line2: e.target.value }))}
              />
              <Input
                label="Landmark (Optional)"
                value={deliveryAddress.landmark}
                onChange={(e) => setDeliveryAddress((p) => ({ ...p, landmark: e.target.value }))}
              />
              <Input
                label="City"
                required
                value={deliveryAddress.city}
                onChange={(e) => setDeliveryAddress((p) => ({ ...p, city: e.target.value }))}
              />
              <div>
                <label
                  htmlFor="checkout-state"
                  className="block text-xs font-medium tracking-[0.04em] text-[var(--color-ink)] uppercase"
                >
                  State *
                </label>
                <select
                  id="checkout-state"
                  value={deliveryAddress.state}
                  onChange={(e) => setDeliveryAddress((p) => ({ ...p, state: e.target.value }))}
                  className="mt-1.5 min-h-[44px] w-full rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-paper)] px-3 text-sm"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <Input
                label="Pincode"
                required
                maxLength={6}
                value={deliveryAddress.pincode}
                onChange={(e) => setDeliveryAddress((p) => ({ ...p, pincode: e.target.value }))}
                placeholder="6-digit pincode"
              />
            </div>

            <label className="flex items-center gap-2 text-sm text-[var(--color-ink)]">
              <input
                type="checkbox"
                checked={billingSame}
                onChange={(e) => setBillingSame(e.target.checked)}
                className="h-4 w-4 accent-[var(--color-rose-gold-dark)]"
              />
              <span>Billing address is the same as delivery address</span>
            </label>

            {!billingSame ? (
              <div className="grid gap-4 border-t border-[var(--color-sand)] pt-4 sm:grid-cols-2">
                <Input
                  label="Billing Recipient Name"
                  required
                  value={billingAddress.recipient_name}
                  onChange={(e) =>
                    setBillingAddress((p) => ({ ...p, recipient_name: e.target.value }))
                  }
                />
                <Input
                  label="Billing City"
                  required
                  value={billingAddress.city}
                  onChange={(e) => setBillingAddress((p) => ({ ...p, city: e.target.value }))}
                />
                <div className="sm:col-span-2">
                  <Input
                    label="Billing Address Line 1"
                    required
                    value={billingAddress.line1}
                    onChange={(e) => setBillingAddress((p) => ({ ...p, line1: e.target.value }))}
                  />
                </div>
              </div>
            ) : null}
          </div>

          <div className="rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-6 space-y-4">
            <h2 className="font-[var(--font-serif)] text-2xl font-medium">Payment Method</h2>
            <div className="space-y-2.5 text-sm">
              <label className="flex cursor-pointer items-start gap-3 rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-ivory)] p-3.5">
                <input
                  type="radio"
                  name="paymentMethod"
                  value="online"
                  checked={paymentMethod === 'online'}
                  onChange={() => setPaymentMethod('online')}
                  className="mt-1 accent-[var(--color-rose-gold-dark)]"
                />
                <div>
                  <p className="font-medium text-[var(--color-ink)]">
                    Online Payment (UPI / Cards / Net Banking / Wallets)
                  </p>
                  <p className="text-xs text-[var(--color-muted)]">
                    Order will be placed with pending payment status until live gateway integration is activated.
                  </p>
                </div>
              </label>

              {summary?.cod_enabled ? (
                <label className="flex cursor-pointer items-start gap-3 rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-ivory)] p-3.5">
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="cod"
                    checked={paymentMethod === 'cod'}
                    onChange={() => setPaymentMethod('cod')}
                    className="mt-1 accent-[var(--color-rose-gold-dark)]"
                  />
                  <div>
                    <p className="font-medium text-[var(--color-ink)]">Cash on Delivery (COD)</p>
                    <p className="text-xs text-[var(--color-muted)]">
                      Pay upon doorstep delivery.
                    </p>
                  </div>
                </label>
              ) : null}
            </div>

            <Input
              label="Delivery Instructions (Optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional note for delivery..."
            />
          </div>
        </div>

        {/* Right: Server-Validated Order Summary */}
        <aside className="lg:col-span-5">
          <div className="sticky top-24 rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-6 space-y-5">
            <h2 className="font-[var(--font-serif)] text-2xl font-medium">Order Summary</h2>

            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Input
                  label="Coupon Code"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Optional promo code"
                />
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setAppliedCoupon(couponInput.trim().toUpperCase())}
              >
                Apply
              </Button>
            </div>

            {summary?.coupon_message ? (
              <p
                className={`text-xs font-medium ${
                  summary.coupon_valid ? 'text-[var(--color-success)]' : 'text-[var(--color-error)]'
                }`}
              >
                {summary.coupon_message}
              </p>
            ) : null}

            {summaryError ? (
              <StateNotice kind="error" title="Checkout validation error" description={summaryError} />
            ) : summary ? (
              <>
                <ul className="divide-y divide-[var(--color-sand)] text-xs">
                  {(summary.items || []).map((line) => (
                    <li
                      key={`${line.product_id}-${line.variant_id || 'base'}`}
                      className="flex justify-between gap-2 py-2.5"
                    >
                      <div>
                        <p className="font-medium text-[var(--color-ink)]">
                          {line.product_name} &times; {line.quantity}
                        </p>
                        {line.variant_label ? (
                          <p className="text-[var(--color-muted)]">{line.variant_label}</p>
                        ) : null}
                      </div>
                      <span className="font-semibold text-[var(--color-ink)]">
                        {formatInr(line.line_total)}
                      </span>
                    </li>
                  ))}
                </ul>

                <dl className="space-y-2 border-t border-[var(--color-sand)] pt-4 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-[var(--color-muted)]">Subtotal</dt>
                    <dd>{formatInr(summary.subtotal)}</dd>
                  </div>
                  {Number(summary.discount_amount) > 0 ? (
                    <div className="flex justify-between text-[var(--color-success)]">
                      <dt>Discount</dt>
                      <dd>-{formatInr(summary.discount_amount)}</dd>
                    </div>
                  ) : null}
                  <div className="flex justify-between">
                    <dt className="text-[var(--color-muted)]">Shipping</dt>
                    <dd>{formatInr(summary.shipping_charge)}</dd>
                  </div>
                  <div className="flex justify-between text-xs text-[var(--color-muted)]">
                    <dt>
                      GST {summary.prices_include_gst ? '(Included)' : '(Added)'}
                    </dt>
                    <dd>{formatInr(summary.tax_amount)}</dd>
                  </div>
                  <div className="flex justify-between border-t border-[var(--color-sand)] pt-3 text-base font-semibold text-[var(--color-ink)]">
                    <dt>Total Payable</dt>
                    <dd>{formatInr(summary.final_amount)}</dd>
                  </div>
                </dl>
              </>
            ) : (
              <StateNotice kind="loading" title="Validating items and taxes..." />
            )}

            {orderError ? (
              <StateNotice kind="error" title="Order could not be placed" description={orderError} />
            ) : null}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={submitting}
              disabled={Boolean(summaryError) || !summary}
              className="w-full"
            >
              Place Order
            </Button>
          </div>
        </aside>
      </form>
    </section>
  );
}
