import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, FileText, RefreshCw, ShieldCheck } from 'lucide-react';
import { InvoiceModal } from '@/components/storefront/InvoiceModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StateNotice } from '@/components/ui/StateNotice';
import { useStorefront } from '@/contexts/StorefrontContext';
import { formatInr } from '@/lib/format';
import {
  calculateCheckoutSummary,
  cancelCustomerOrder,
  createRazorpayOrder,
  fetchCustomerAddresses,
  fetchOrderInvoice,
  finalizeCodOrder,
  placeCustomerOrder,
  recordRazorpayFailure,
  verifyRazorpayPayment,
} from '@/services/storefrontService';

function loadRazorpayCheckoutScript() {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector('script[src="https://checkout.razorpay.com/v1/checkout.js"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener('error', () => resolve(false));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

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
  const [verifyingPayment, setVerifyingPayment] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [pendingOnlineOrder, setPendingOnlineOrder] = useState(null);
  const [cancellingPending, setCancellingPending] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState(null);
  const [activeInvoice, setActiveInvoice] = useState(null);
  const [invoiceLoading, setInvoiceLoading] = useState(false);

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
    calculateCheckoutSummary(
      cartItems,
      appliedCoupon || null,
      deliveryAddress.state,
      deliveryAddress.pincode
    )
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
  }, [cartItems, appliedCoupon, deliveryAddress.state, deliveryAddress.pincode, confirmedOrder]);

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

  const launchRazorpayCheckout = async (orderResult, checkoutGuestEmail) => {
    const loaded = await loadRazorpayCheckoutScript();
    if (!loaded || !window.Razorpay) {
      throw new Error('Unable to load Razorpay Checkout. Please check your connection and retry.');
    }

    const rzpData = await createRazorpayOrder(orderResult.order_id, checkoutGuestEmail);

    await new Promise((resolve, reject) => {
      let settled = false;
      const rzp = new window.Razorpay({
        key: rzpData.key_id,
        amount: rzpData.amount_paise,
        currency: rzpData.currency,
        name: rzpData.store_name || 'VISTORA',
        description: `Order ${rzpData.order_number}`,
        order_id: rzpData.razorpay_order_id,
        prefill: rzpData.prefill,
        theme: { color: '#733b43' },
        handler: async (response) => {
          settled = true;
          setVerifyingPayment(true);
          try {
            const verified = await verifyRazorpayPayment({
              orderId: orderResult.order_id,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
              guestEmail: checkoutGuestEmail,
            });
            setPendingOnlineOrder(null);
            setConfirmedOrder({
              ...orderResult,
              ...verified,
              guest_email: checkoutGuestEmail,
            });
            await clearCartLocal();
            resolve();
          } catch (verifyErr) {
            reject(verifyErr);
          } finally {
            setVerifyingPayment(false);
          }
        },
        modal: {
          ondismiss: async () => {
            if (settled) return;
            settled = true;
            await recordRazorpayFailure({
              orderId: orderResult.order_id,
              razorpayOrderId: rzpData.razorpay_order_id,
              status: 'cancelled',
              reason: 'Customer closed Razorpay payment modal',
              guestEmail: checkoutGuestEmail,
            }).catch(() => {});
            reject(
              new Error(
                `Payment was cancelled for order ${orderResult.order_number}. You can retry payment safely below.`
              )
            );
          },
        },
      });

      rzp.on('payment.failed', async (resp) => {
        if (settled) return;
        settled = true;
        const errMeta = resp?.error || {};
        await recordRazorpayFailure({
          orderId: orderResult.order_id,
          razorpayOrderId: errMeta?.metadata?.order_id || rzpData.razorpay_order_id,
          razorpayPaymentId: errMeta?.metadata?.payment_id || null,
          status: 'failed',
          reason: errMeta?.description || 'Payment failed at gateway',
          errorCode: errMeta?.code || null,
          guestEmail: checkoutGuestEmail,
        }).catch(() => {});
        reject(
          new Error(
            errMeta?.description ||
              `Payment failed for order ${orderResult.order_number}. Please try again.`
          )
        );
      });

      rzp.open();
    });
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
    if (summary && summary.serviceable === false) {
      setOrderError(summary.serviceability_message || 'Delivery is not available for this pincode.');
      return;
    }
    if (!user && (!guestEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(guestEmail.trim()))) {
      setOrderError('Please enter a valid email address for guest order updates.');
      return;
    }

    if (!['online', 'cod'].includes(paymentMethod)) {
      setOrderError('Please select a valid payment method (Online Payment or Cash on Delivery).');
      return;
    }
    if (paymentMethod === 'cod' && summary && !summary.cod_enabled) {
      setOrderError('Cash on Delivery is currently disabled in Store Settings.');
      return;
    }

    const checkoutGuestEmail = user ? null : guestEmail.trim();
    setSubmitting(true);
    try {
      const orderResult =
        pendingOnlineOrder && paymentMethod === 'online'
          ? pendingOnlineOrder
          : await placeCustomerOrder({
              items: cartItems,
              deliveryAddress,
              billingAddress: billingSame ? deliveryAddress : billingAddress,
              couponCode: appliedCoupon || null,
              paymentMethod,
              guestEmail: checkoutGuestEmail,
              guestPhone: deliveryAddress.phone.trim(),
              notes,
            });

      if (paymentMethod === 'online') {
        if (orderResult?.payment_method && orderResult.payment_method !== 'online') {
          throw new Error('Order payment method mismatch: expected online payment.');
        }
        setPendingOnlineOrder(orderResult);
        await launchRazorpayCheckout(orderResult, checkoutGuestEmail);
      } else {
        if (orderResult?.payment_method && orderResult.payment_method !== 'cod') {
          throw new Error('Order payment method mismatch: expected COD.');
        }
        const codMeta = await finalizeCodOrder(orderResult.order_id, checkoutGuestEmail).catch(
          () => ({})
        );
        setPendingOnlineOrder(null);
        setConfirmedOrder({
          ...orderResult,
          payment_method: 'cod',
          invoice_number: codMeta?.invoice_number || null,
          guest_email: checkoutGuestEmail,
        });
        await clearCartLocal();
      }
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'Could not complete your order.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleViewInvoice = async () => {
    if (!confirmedOrder?.order_id) return;
    setInvoiceLoading(true);
    try {
      const inv = await fetchOrderInvoice(
        confirmedOrder.order_id,
        confirmedOrder.guest_email || null
      );
      setActiveInvoice(inv);
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'Invoice is not ready yet.');
    } finally {
      setInvoiceLoading(false);
    }
  };

  const handleCancelPendingOrder = async () => {
    if (!pendingOnlineOrder?.order_id) return;
    setCancellingPending(true);
    setOrderError('');
    try {
      if (user) {
        await cancelCustomerOrder(
          pendingOnlineOrder.order_id,
          'Cancelled before online payment completion'
        );
      }
      setPendingOnlineOrder(null);
    } catch (err) {
      setOrderError(err instanceof Error ? err.message : 'Could not cancel pending order.');
    } finally {
      setCancellingPending(false);
    }
  };

  if (confirmedOrder) {
    const isPaid = String(confirmedOrder.payment_status).toLowerCase() === 'paid';
    return (
      <section className="vistora-container py-14">
        <div className="mx-auto max-w-2xl rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-8 text-center shadow-[var(--shadow-subtle)] space-y-5">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--color-success-bg)] text-[var(--color-success)]">
            <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
          </div>
          <Badge tone={isPaid ? 'success' : 'blush'}>
            {isPaid ? 'Payment Verified & Confirmed' : 'COD Order Placed'}
          </Badge>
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
          {confirmedOrder.razorpay_payment_id || confirmedOrder.invoice_number ? (
            <p className="text-xs text-[var(--color-muted)]">
              {confirmedOrder.razorpay_payment_id ? (
                <>
                  Razorpay Payment ID:{' '}
                  <strong className="text-[var(--color-ink)]">
                    {confirmedOrder.razorpay_payment_id}
                  </strong>
                </>
              ) : null}
              {confirmedOrder.razorpay_payment_id && confirmedOrder.invoice_number ? ' • ' : ''}
              {confirmedOrder.invoice_number ? (
                <>
                  GST Invoice:{' '}
                  <strong className="text-[var(--color-ink)]">{confirmedOrder.invoice_number}</strong>
                </>
              ) : null}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={handleViewInvoice}
              isLoading={invoiceLoading}
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              View GST Invoice
            </Button>
            <Link to={`/orders/track?order=${encodeURIComponent(confirmedOrder.order_number)}`}>
              <Button variant="primary">Track Order</Button>
            </Link>
            {user ? (
              <Link to="/orders">
                <Button variant="ghost">View My Orders</Button>
              </Link>
            ) : null}
            <Link to="/shop">
              <Button variant="ghost">Continue Shopping</Button>
            </Link>
          </div>
        </div>
        <InvoiceModal invoice={activeInvoice} onClose={() => setActiveInvoice(null)} />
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
            <h2 className="font-[var(--font-serif)] text-2xl font-medium">Payment Options</h2>
            <div className="space-y-3 text-sm">
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-[var(--radius-sm)] border p-3.5 transition ${
                  paymentMethod === 'online'
                    ? 'border-[var(--color-rose-gold-dark)] bg-[var(--color-blush)]/40'
                    : 'border-[var(--color-sand)] bg-[var(--color-ivory)]'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="online"
                  checked={paymentMethod === 'online'}
                  onChange={() => {
                    setPaymentMethod('online');
                    setOrderError('');
                  }}
                  className="mt-1 accent-[var(--color-rose-gold-dark)]"
                />
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-[var(--color-ink)]">
                      Online Payment via Razorpay
                    </p>
                    <Badge tone="blush">UPI &bull; Cards &bull; Net Banking &bull; Wallets</Badge>
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                    Opens Razorpay Checkout (supports Test Mode &amp; all enabled payment methods)
                    and confirms your order only after server-side payment verification.
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 rounded-[var(--radius-sm)] border p-3.5 transition ${
                  summary && !summary.cod_enabled
                    ? 'cursor-not-allowed border-[var(--color-sand)] bg-[var(--color-cream)] opacity-70'
                    : paymentMethod === 'cod'
                      ? 'cursor-pointer border-[var(--color-rose-gold-dark)] bg-[var(--color-blush)]/40'
                      : 'cursor-pointer border-[var(--color-sand)] bg-[var(--color-ivory)]'
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="cod"
                  disabled={Boolean(summary && !summary.cod_enabled)}
                  checked={paymentMethod === 'cod'}
                  onChange={() => {
                    setPaymentMethod('cod');
                    setOrderError('');
                  }}
                  className="mt-1 accent-[var(--color-rose-gold-dark)]"
                />
                <div className="flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-[var(--color-ink)]">
                      Offline Payment — Cash on Delivery (COD)
                    </p>
                    {summary && !summary.cod_enabled ? (
                      <Badge tone="neutral">Disabled in Store Settings</Badge>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                    {summary && !summary.cod_enabled
                      ? 'Offline COD is currently disabled. Turn on "Cash on Delivery (COD) Enabled" in Admin -> Store & Shipping Settings.'
                      : 'Place order now and pay cash or UPI at doorstep upon delivery.'}
                  </p>
                </div>
              </label>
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
                    <dt>Taxable Value</dt>
                    <dd>{formatInr(summary.taxable_amount)}</dd>
                  </div>
                  {summary.is_intra_state ? (
                    <>
                      <div className="flex justify-between text-xs text-[var(--color-muted)]">
                        <dt>CGST {summary.prices_include_gst ? '(Incl.)' : ''}</dt>
                        <dd>{formatInr(summary.cgst_amount)}</dd>
                      </div>
                      <div className="flex justify-between text-xs text-[var(--color-muted)]">
                        <dt>SGST {summary.prices_include_gst ? '(Incl.)' : ''}</dt>
                        <dd>{formatInr(summary.sgst_amount)}</dd>
                      </div>
                    </>
                  ) : (
                    <div className="flex justify-between text-xs text-[var(--color-muted)]">
                      <dt>IGST {summary.prices_include_gst ? '(Incl.)' : ''}</dt>
                      <dd>{formatInr(summary.igst_amount)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-[var(--color-sand)] pt-3 text-base font-semibold text-[var(--color-ink)]">
                    <dt>Total Payable</dt>
                    <dd>{formatInr(summary.final_amount)}</dd>
                  </div>
                </dl>
              </>
            ) : (
              <StateNotice kind="loading" title="Validating items and taxes..." />
            )}

            {summary && summary.serviceable === false ? (
              <StateNotice
                kind="error"
                title="Delivery unavailable at this pincode"
                description={summary.serviceability_message}
              />
            ) : null}

            {verifyingPayment ? (
              <StateNotice
                kind="loading"
                title="Verifying payment with Razorpay..."
                description="Please do not refresh while we confirm your payment server-side."
              />
            ) : null}

            {orderError ? (
              <StateNotice kind="error" title="Checkout Notice" description={orderError} />
            ) : null}

            {pendingOnlineOrder ? (
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={cancellingPending}
                  onClick={handleCancelPendingOrder}
                  className="text-xs font-medium text-[var(--color-muted)] underline hover:text-[var(--color-ink)] disabled:opacity-50"
                >
                  {cancellingPending
                    ? 'Cancelling pending order...'
                    : `Cancel Pending Order (${pendingOnlineOrder.order_number}) & Reset Checkout`}
                </button>
              </div>
            ) : null}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              isLoading={submitting || verifyingPayment}
              disabled={Boolean(summaryError) || !summary || summary.serviceable === false}
              className="w-full"
            >
              {pendingOnlineOrder && paymentMethod === 'online' ? (
                <>
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  Retry Razorpay Payment ({pendingOnlineOrder.order_number})
                </>
              ) : paymentMethod === 'online' ? (
                <>
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Pay {summary ? formatInr(summary.final_amount) : ''} Online via Razorpay
                </>
              ) : (
                'Place Offline Order (Cash on Delivery)'
              )}
            </Button>
          </div>
        </aside>
      </form>
    </section>
  );
}
