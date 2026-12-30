import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Truck } from 'lucide-react';
import { InvoiceModal } from '@/components/storefront/InvoiceModal';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { StateNotice } from '@/components/ui/StateNotice';
import { useStorefront } from '@/contexts/StorefrontContext';
import { formatInr } from '@/lib/format';
import {
  cancelCustomerOrder,
  fetchCustomerOrders,
  fetchOrderInvoice,
} from '@/services/storefrontService';
import { formatDateTime } from '@/utils/adminHelpers';

export function MyOrdersPage() {
  const queryClient = useQueryClient();
  const { user, customerProfile, authLoading, showNotice } = useStorefront();
  const [cancellingId, setCancellingId] = useState(null);
  const [cancelError, setCancelError] = useState('');
  const [activeInvoice, setActiveInvoice] = useState(null);
  const [loadingInvoiceId, setLoadingInvoiceId] = useState(null);

  const ordersQuery = useQuery({
    queryKey: ['customer-orders', customerProfile?.id],
    queryFn: () => fetchCustomerOrders(customerProfile.id),
    enabled: Boolean(customerProfile?.id),
  });

  if (authLoading) {
    return (
      <section className="vistora-container py-12">
        <StateNotice kind="loading" title="Loading your session..." />
      </section>
    );
  }

  if (!user) {
    return (
      <section className="vistora-container py-14 space-y-4">
        <StateNotice
          kind="info"
          title="Sign in to view your order history"
          description="Checked out as a guest? Use Order Tracking with your order number and email/phone."
          action={
            <div className="flex gap-2">
              <Link to="/login">
                <Button variant="primary" size="sm">
                  Sign In
                </Button>
              </Link>
              <Link to="/orders/track">
                <Button variant="secondary" size="sm">
                  Guest Tracking
                </Button>
              </Link>
            </div>
          }
        />
      </section>
    );
  }

  const handleCancelOrder = async (orderId) => {
    if (!window.confirm('Are you sure you want to cancel this order?')) return;
    setCancelError('');
    setCancellingId(orderId);
    try {
      await cancelCustomerOrder(orderId, 'Cancelled by customer from My Orders');
      showNotice('Order cancelled and stock restored.');
      queryClient.invalidateQueries({ queryKey: ['customer-orders', customerProfile?.id] });
    } catch (err) {
      setCancelError(err instanceof Error ? err.message : 'Unable to cancel order.');
    } finally {
      setCancellingId(null);
    }
  };

  const orders = ordersQuery.data || [];

  return (
    <section className="vistora-container py-12 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-sand)] pb-5">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-rose-gold-dark)] uppercase">
            Order History
          </p>
          <h1 className="mt-1 font-[var(--font-serif)] text-4xl font-medium text-[var(--color-ink)]">
            My Orders
          </h1>
        </div>
        <Link to="/orders/track">
          <Button variant="secondary" size="sm">
            Track by Order Number
          </Button>
        </Link>
      </div>

      {cancelError ? <StateNotice kind="error" title={cancelError} /> : null}

      {ordersQuery.isLoading ? (
        <StateNotice kind="loading" title="Loading your orders..." />
      ) : orders.length === 0 ? (
        <StateNotice
          kind="empty"
          title="You have not placed any orders yet"
          action={
            <Link to="/shop">
              <Button variant="primary" size="sm">
                Start Shopping
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          {orders.map((order) => {
            const canCancel = ['placed', 'confirmed'].includes(order.order_status);
            return (
              <article
                key={order.id}
                className="rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-6 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-sand)] pb-4">
                  <div>
                    <p className="text-sm font-semibold text-[var(--color-ink)]">
                      Order {order.order_number}
                    </p>
                    <p className="text-xs text-[var(--color-muted)]">
                      Placed on {formatDateTime(order.ordered_at)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={order.order_status === 'cancelled' ? 'error' : 'blush'}>
                      {order.order_status.replace(/_/g, ' ')}
                    </Badge>
                    <Badge tone={order.payment_status === 'paid' ? 'success' : 'neutral'}>
                      Payment: {order.payment_status}
                    </Badge>
                    <span className="ml-2 text-base font-semibold text-[var(--color-ink)]">
                      {formatInr(order.final_amount)}
                    </span>
                  </div>
                </div>

                <ul className="divide-y divide-[var(--color-sand)] text-xs">
                  {(order.items || []).map((item) => (
                    <li key={item.id} className="flex justify-between gap-4 py-2.5">
                      <div>
                        <p className="font-medium text-[var(--color-ink)]">
                          {item.product_name_snapshot} &times; {item.quantity}
                        </p>
                        {item.variant_description_snapshot ? (
                          <p className="text-[var(--color-muted)]">
                            {item.variant_description_snapshot}
                          </p>
                        ) : null}
                      </div>
                      <span className="font-medium text-[var(--color-ink)]">
                        {formatInr(item.line_total)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-sand)] pt-3 text-xs text-[var(--color-muted)]">
                  <div className="space-y-1">
                    <span>
                      Shipping: {formatInr(order.shipping_charge)} &bull; Tax: {formatInr(order.tax_amount)}
                    </span>
                    {order.razorpay_payment_id ? (
                      <p>Payment ID: {order.razorpay_payment_id}</p>
                    ) : null}
                    {order.tracking_number ? (
                      <p className="flex items-center gap-1.5 text-[var(--color-ink)]">
                        <Truck className="h-3.5 w-3.5 text-[var(--color-rose-gold-dark)]" aria-hidden="true" />
                        <span>
                          {order.courier_name ? `${order.courier_name}: ` : 'Tracking: '}
                          {order.tracking_url ? (
                            <a
                              href={order.tracking_url}
                              target="_blank"
                              rel="noreferrer"
                              className="underline text-[var(--color-rose-gold-dark)]"
                            >
                              {order.tracking_number}
                            </a>
                          ) : (
                            order.tracking_number
                          )}
                        </span>
                      </p>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {(order.payment_status === 'paid' || order.payment_method === 'cod' || order.invoice) ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        isLoading={loadingInvoiceId === order.id}
                        onClick={async () => {
                          setCancelError('');
                          setLoadingInvoiceId(order.id);
                          try {
                            const inv = await fetchOrderInvoice(order.id);
                            setActiveInvoice(inv);
                          } catch (err) {
                            setCancelError(err instanceof Error ? err.message : 'Unable to load invoice.');
                          } finally {
                            setLoadingInvoiceId(null);
                          }
                        }}
                      >
                        <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                        GST Invoice
                      </Button>
                    ) : null}
                    {canCancel ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        isLoading={cancellingId === order.id}
                        onClick={() => handleCancelOrder(order.id)}
                      >
                        Cancel Order
                      </Button>
                    ) : null}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
      <InvoiceModal invoice={activeInvoice} onClose={() => setActiveInvoice(null)} />
    </section>
  );
}
