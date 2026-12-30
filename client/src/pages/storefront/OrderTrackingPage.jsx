import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileText, Truck } from 'lucide-react';
import { InvoiceModal } from '@/components/storefront/InvoiceModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StateNotice } from '@/components/ui/StateNotice';
import { formatInr } from '@/lib/format';
import { fetchOrderInvoice, trackOrderStatus } from '@/services/storefrontService';
import { formatDateTime } from '@/utils/adminHelpers';

export function OrderTrackingPage() {
  const [searchParams] = useSearchParams();
  const [orderNumber, setOrderNumber] = useState(searchParams.get('order') || '');
  const [contact, setContact] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [searched, setSearched] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState(null);
  const [loadingInvoice, setLoadingInvoice] = useState(false);

  const handleLookup = async (event) => {
    event.preventDefault();
    setError('');
    setSearched(false);

    if (!orderNumber.trim() || !contact.trim()) {
      setError('Enter both your Order Number and Email or Phone.');
      return;
    }

    setLoading(true);
    try {
      const data = await trackOrderStatus(orderNumber.trim(), contact.trim());
      setResult(data);
      setSearched(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to look up order.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="vistora-container py-12 space-y-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="border-b border-[var(--color-sand)] pb-5">
          <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-rose-gold-dark)] uppercase">
            Live Order Lookup
          </p>
          <h1 className="mt-1 font-[var(--font-serif)] text-4xl font-medium text-[var(--color-ink)]">
            Track Your Order
          </h1>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Enter your VISTORA order number along with the email address or mobile number used at
            checkout.
          </p>
        </div>

        <form
          onSubmit={handleLookup}
          noValidate
          className="rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-6 space-y-4"
        >
          <Input
            label="Order Number"
            required
            value={orderNumber}
            onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
            placeholder="e.g. VIS-20261204-XXXXXX"
          />
          <Input
            label="Order Email or Mobile Number"
            required
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="you@example.com or 10-digit phone"
          />
          {error ? <StateNotice kind="error" title={error} /> : null}
          <Button type="submit" variant="primary" isLoading={loading}>
            Track Order
          </Button>
        </form>

        {searched && !result ? (
          <StateNotice
            kind="empty"
            title="No matching order found"
            description="Please verify your order number and matching checkout email/phone."
          />
        ) : null}

        {result ? (
          <div className="rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-sand)] pb-4">
              <div>
                <h2 className="font-[var(--font-serif)] text-2xl font-medium">
                  Order {result.order_number}
                </h2>
                <p className="text-xs text-[var(--color-muted)]">
                  Placed {formatDateTime(result.ordered_at)} &bull; Delivering to{' '}
                  {result.delivery_city}, {result.delivery_state}
                </p>
              </div>
              <div className="flex gap-2">
                <Badge tone="blush">{String(result.order_status).replace(/_/g, ' ')}</Badge>
                <Badge tone={result.payment_status === 'paid' ? 'success' : 'neutral'}>
                  {result.payment_status}
                </Badge>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold tracking-[0.08em] uppercase">Items</h3>
              <ul className="mt-2 divide-y divide-[var(--color-sand)] text-xs">
                {(result.items || []).map((item, idx) => (
                  <li key={idx} className="flex justify-between py-2">
                    <span>
                      {item.product_name} &times; {item.quantity}
                    </span>
                    <span className="font-medium">{formatInr(item.line_total)}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-right text-sm font-semibold">
                Total: {formatInr(result.final_amount)}
              </p>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-sand)] pt-3 text-xs text-[var(--color-muted)]">
                <div className="space-y-1">
                  {result.razorpay_payment_id ? (
                    <p>Razorpay Payment ID: {result.razorpay_payment_id}</p>
                  ) : null}
                  {result.tracking_number ? (
                    <p className="flex items-center gap-1.5 text-[var(--color-ink)]">
                      <Truck className="h-3.5 w-3.5 text-[var(--color-rose-gold-dark)]" aria-hidden="true" />
                      <span>
                        {result.courier_name ? `${result.courier_name}: ` : 'Tracking #: '}
                        {result.tracking_url ? (
                          <a
                            href={result.tracking_url}
                            target="_blank"
                            rel="noreferrer"
                            className="underline text-[var(--color-rose-gold-dark)]"
                          >
                            {result.tracking_number}
                          </a>
                        ) : (
                          result.tracking_number
                        )}
                      </span>
                    </p>
                  ) : null}
                </div>
                {result.order_id && (result.payment_status === 'paid' || result.payment_method === 'cod') ? (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    isLoading={loadingInvoice}
                    onClick={async () => {
                      setError('');
                      setLoadingInvoice(true);
                      try {
                        const inv = await fetchOrderInvoice(
                          result.order_id,
                          contact.includes('@') ? contact.trim() : null
                        );
                        setActiveInvoice(inv);
                      } catch (err) {
                        setError(err instanceof Error ? err.message : 'Unable to load GST invoice.');
                      } finally {
                        setLoadingInvoice(false);
                      }
                    }}
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    {result.invoice_number ? `Invoice ${result.invoice_number}` : 'View GST Invoice'}
                  </Button>
                ) : null}
              </div>
            </div>

            {(result.history || []).length > 0 ? (
              <div className="border-t border-[var(--color-sand)] pt-4">
                <h3 className="text-xs font-semibold tracking-[0.08em] uppercase">Status Timeline</h3>
                <ol className="mt-3 space-y-2 text-xs">
                  {result.history.map((step, i) => (
                    <li key={i} className="flex items-start justify-between gap-4">
                      <div>
                        <span className="font-semibold uppercase text-[var(--color-ink)]">
                          {String(step.new_status).replace(/_/g, ' ')}
                        </span>
                        {step.comment ? (
                          <p className="text-[var(--color-muted)]">{step.comment}</p>
                        ) : null}
                      </div>
                      <span className="shrink-0 text-[var(--color-taupe)]">
                        {formatDateTime(step.created_at)}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
      <InvoiceModal invoice={activeInvoice} onClose={() => setActiveInvoice(null)} />
    </section>
  );
}
