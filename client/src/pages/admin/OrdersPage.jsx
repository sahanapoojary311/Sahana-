import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Eye, FileText, ShoppingBag, Truck } from 'lucide-react';
import { InvoiceModal } from '@/components/storefront/InvoiceModal';
import {
  AdminButton,
  DataTable,
  EmptyState,
  ErrorAlert,
  FormField,
  LoadingState,
  Modal,
  PageHeader,
  Pagination,
  SearchFilterBar,
  SelectInput,
  StatusBadge,
  TextInput,
  TextareaInput,
} from '@/components/admin/AdminUI';
import { useToast } from '@/contexts/ToastContext';
import { operationsService } from '@/services/operationsService';
import { formatDateTime, formatInr } from '@/utils/adminHelpers';

const ORDER_STATUSES = [
  'placed',
  'confirmed',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'return_requested',
  'returned',
];

function getOrderTone(status) {
  if (status === 'delivered') return 'success';
  if (status === 'cancelled' || status === 'returned') return 'error';
  if (status === 'return_requested') return 'warning';
  return 'info';
}

export function OrdersPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [newStatus, setNewStatus] = useState('');
  const [statusComment, setStatusComment] = useState('');
  const [shipForm, setShipForm] = useState({
    courier_name: '',
    tracking_number: '',
    tracking_url: '',
    shipping_method: '',
  });
  const [activeInvoice, setActiveInvoice] = useState(null);
  const [loadingInvoice, setLoadingInvoice] = useState(false);

  const {
    data: ordersResult,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-orders', search, status, page],
    queryFn: () => operationsService.listOrders({ search, status, page, pageSize }),
  });

  const {
    data: orderDetail,
    isLoading: loadingDetail,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: ['admin-order-detail', selectedOrderId],
    queryFn: () => operationsService.getOrderDetail(selectedOrderId),
    enabled: Boolean(selectedOrderId),
  });

  const statusMutation = useMutation({
    mutationFn: ({ orderId, nextStatus, comment }) =>
      operationsService.updateOrderStatus(orderId, nextStatus, comment),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-summary'] });
      refetchDetail();
      setStatusComment('');
      toast.success('Order status updated');
    },
    onError: (err) => toast.error('Status update failed', err.message),
  });

  const shipmentMutation = useMutation({
    mutationFn: ({ orderId, payload }) => operationsService.updateOrderShipment(orderId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      refetchDetail();
      toast.success('Shipment tracking updated');
    },
    onError: (err) => toast.error('Shipment update failed', err.message),
  });

  const columns = [
    {
      key: 'order_number',
      header: 'Order #',
      render: (row) => (
        <div>
          <p className="font-semibold text-[var(--color-ink)]">{row.order_number}</p>
          <p className="text-xs text-[var(--color-taupe)]">{formatDateTime(row.ordered_at)}</p>
        </div>
      ),
    },
    {
      key: 'customer',
      header: 'Customer',
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium">{row.customer_name_snapshot}</p>
          <p className="text-[var(--color-muted)]">{row.customer_email_snapshot}</p>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Final Amount',
      render: (row) => <strong>{formatInr(row.final_amount)}</strong>,
    },
    {
      key: 'payment',
      header: 'Payment',
      render: (row) => (
        <StatusBadge
          label={`${row.payment_method.toUpperCase()} • ${row.payment_status}`}
          tone={row.payment_status === 'paid' ? 'success' : row.payment_status === 'failed' ? 'error' : 'warning'}
        />
      ),
    },
    {
      key: 'order_status',
      header: 'Order Status',
      render: (row) => (
        <StatusBadge label={row.order_status.replace(/_/g, ' ')} tone={getOrderTone(row.order_status)} />
      ),
    },
    {
      key: 'actions',
      header: 'Inspect',
      align: 'right',
      render: (row) => (
        <AdminButton
          variant="secondary"
          size="sm"
          onClick={() => {
            setSelectedOrderId(row.id);
            setNewStatus(row.order_status);
            setShipForm({
              courier_name: row.courier_name || '',
              tracking_number: row.tracking_number || '',
              tracking_url: row.tracking_url || '',
              shipping_method: row.shipping_method || '',
            });
          }}
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
          Details
        </AdminButton>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Sales & Fulfilment"
        title="Order Management"
        description="View genuine order snapshots, tax breakdowns, billing/delivery addresses, and manage order status history."
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        searchPlaceholder="Search by order number, customer name, or email..."
      >
        <SelectInput
          aria-label="Filter order status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="w-auto min-w-[165px]"
        >
          <option value="all">All Order Statuses</option>
          {ORDER_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st.replace(/_/g, ' ')}
            </option>
          ))}
        </SelectInput>
      </SearchFilterBar>

      <ErrorAlert message={isError ? error?.message : ''} onRetry={refetch} />

      {isLoading ? (
        <LoadingState label="Loading orders..." />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={ordersResult?.items || []}
            emptyState={
              <EmptyState
                icon={ShoppingBag}
                title="No orders recorded yet"
                description="Orders placed once the customer checkout phase is connected will appear here with full price and GST snapshots."
              />
            }
          />
          <Pagination
            page={page}
            pageSize={pageSize}
            total={ordersResult?.total || 0}
            onPageChange={setPage}
          />
        </>
      )}

      <Modal
        isOpen={Boolean(selectedOrderId)}
        onClose={() => setSelectedOrderId(null)}
        title={orderDetail ? `Order ${orderDetail.order_number}` : 'Order Details'}
        size="lg"
      >
        {loadingDetail ? (
          <LoadingState label="Loading order snapshot..." />
        ) : orderDetail ? (
          <div className="space-y-5 text-sm">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="rounded border border-[var(--color-sand)] bg-[var(--color-ivory)] p-3.5 text-xs">
                <p className="font-semibold uppercase text-[var(--color-muted)]">Billing Snapshot</p>
                <p className="mt-1 font-medium text-[var(--color-ink)]">
                  {orderDetail.customer_name_snapshot}
                </p>
                <p>{orderDetail.customer_email_snapshot}</p>
                <pre className="mt-2 whitespace-pre-wrap font-sans text-[var(--color-muted)]">
                  {JSON.stringify(orderDetail.billing_address_snapshot, null, 2)}
                </pre>
              </div>
              <div className="rounded border border-[var(--color-sand)] bg-[var(--color-ivory)] p-3.5 text-xs">
                <p className="font-semibold uppercase text-[var(--color-muted)]">Delivery Snapshot</p>
                <pre className="mt-2 whitespace-pre-wrap font-sans text-[var(--color-muted)]">
                  {JSON.stringify(orderDetail.delivery_address_snapshot, null, 2)}
                </pre>
              </div>
            </div>

            <div>
              <h3 className="mb-2 font-[var(--font-serif)] text-base font-medium">
                Order Items &amp; Tax Snapshots
              </h3>
              <div className="overflow-x-auto rounded border border-[var(--color-sand)]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--color-cream)] uppercase">
                    <tr>
                      <th className="px-3 py-2">Product</th>
                      <th className="px-3 py-2">SKU</th>
                      <th className="px-3 py-2">Qty</th>
                      <th className="px-3 py-2">Price</th>
                      <th className="px-3 py-2">Tax</th>
                      <th className="px-3 py-2 text-right">Line Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--color-sand)]">
                    {(orderDetail.items || []).map((item) => (
                      <tr key={item.id}>
                        <td className="px-3 py-2">
                          <p className="font-medium">{item.product_name_snapshot}</p>
                          {item.variant_description_snapshot ? (
                            <p className="text-[var(--color-taupe)]">{item.variant_description_snapshot}</p>
                          ) : null}
                        </td>
                        <td className="px-3 py-2">{item.sku_snapshot}</td>
                        <td className="px-3 py-2">{item.quantity}</td>
                        <td className="px-3 py-2">{formatInr(item.selling_price_snapshot)}</td>
                        <td className="px-3 py-2">
                          {item.applied_tax_rate}% ({formatInr(item.cgst_amount + item.sgst_amount + item.igst_amount)})
                        </td>
                        <td className="px-3 py-2 text-right font-medium">{formatInr(item.line_total)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 rounded border border-[var(--color-sand)] bg-[var(--color-cream)] p-4 text-xs">
              <div>
                <p>Subtotal: {formatInr(orderDetail.subtotal)}</p>
                <p>Discount: -{formatInr(orderDetail.discount_amount)}</p>
                <p>Shipping: {formatInr(orderDetail.shipping_charge)}</p>
                {orderDetail.razorpay_order_id ? (
                  <p className="mt-1">Razorpay Order: {orderDetail.razorpay_order_id}</p>
                ) : null}
                {orderDetail.razorpay_payment_id ? (
                  <p>Razorpay Payment: {orderDetail.razorpay_payment_id}</p>
                ) : null}
              </div>
              <div className="text-right space-y-1">
                <p>Taxable: {formatInr(orderDetail.taxable_amount)}</p>
                <p>CGST: {formatInr(orderDetail.cgst_amount)}</p>
                <p>SGST: {formatInr(orderDetail.sgst_amount)}</p>
                <p>IGST: {formatInr(orderDetail.igst_amount)}</p>
                <p className="mt-1 text-sm font-semibold text-[var(--color-ink)]">
                  Final Amount: {formatInr(orderDetail.final_amount)}
                </p>
                <div className="pt-1">
                  <AdminButton
                    type="button"
                    variant="secondary"
                    size="sm"
                    isLoading={loadingInvoice}
                    onClick={async () => {
                      setLoadingInvoice(true);
                      try {
                        const inv = await operationsService.fetchOrderInvoice(orderDetail.id);
                        setActiveInvoice(inv);
                      } catch (err) {
                        toast.error('Invoice error', err.message);
                      } finally {
                        setLoadingInvoice(false);
                      }
                    }}
                  >
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                    {orderDetail.invoice?.invoice_number
                      ? `GST Invoice (${orderDetail.invoice.invoice_number})`
                      : 'Generate / View GST Invoice'}
                  </AdminButton>
                </div>
              </div>
            </div>

            {/* Shipment Tracking */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                shipmentMutation.mutate({ orderId: orderDetail.id, payload: shipForm });
              }}
              className="space-y-3 rounded border border-[var(--color-sand)] p-4"
            >
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-[var(--color-rose-gold-dark)]" aria-hidden="true" />
                <h3 className="font-[var(--font-serif)] text-base font-medium">
                  Shipment &amp; Courier Tracking
                </h3>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label="Courier Partner">
                  <TextInput
                    placeholder="e.g. Delhivery, Shiprocket, BlueDart"
                    value={shipForm.courier_name}
                    onChange={(e) => setShipForm((p) => ({ ...p, courier_name: e.target.value }))}
                  />
                </FormField>
                <FormField label="Tracking Number / AWB">
                  <TextInput
                    placeholder="AWB / Tracking code"
                    value={shipForm.tracking_number}
                    onChange={(e) => setShipForm((p) => ({ ...p, tracking_number: e.target.value }))}
                  />
                </FormField>
                <FormField label="Tracking URL">
                  <TextInput
                    placeholder="https://..."
                    value={shipForm.tracking_url}
                    onChange={(e) => setShipForm((p) => ({ ...p, tracking_url: e.target.value }))}
                  />
                </FormField>
                <FormField label="Shipping Method">
                  <TextInput
                    placeholder="e.g. Standard / Express"
                    value={shipForm.shipping_method}
                    onChange={(e) => setShipForm((p) => ({ ...p, shipping_method: e.target.value }))}
                  />
                </FormField>
              </div>
              <div className="flex justify-end">
                <AdminButton type="submit" variant="secondary" size="sm" isLoading={shipmentMutation.isPending}>
                  Save Tracking Info
                </AdminButton>
              </div>
            </form>

            {/* Update Status */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                statusMutation.mutate({
                  orderId: orderDetail.id,
                  nextStatus: newStatus,
                  comment: statusComment,
                });
              }}
              className="space-y-3 rounded border border-[var(--color-sand)] p-4"
            >
              <h3 className="font-[var(--font-serif)] text-base font-medium">Update Order Status</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField label="Next Status">
                  <SelectInput value={newStatus} onChange={(e) => setNewStatus(e.target.value)}>
                    {ORDER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st.replace(/_/g, ' ')}
                      </option>
                    ))}
                  </SelectInput>
                </FormField>
                <FormField label="Comment">
                  <TextareaInput
                    rows={1}
                    placeholder="Optional note..."
                    value={statusComment}
                    onChange={(e) => setStatusComment(e.target.value)}
                  />
                </FormField>
              </div>
              <div className="flex justify-end">
                <AdminButton type="submit" size="sm" isLoading={statusMutation.isPending}>
                  Save Status Transition
                </AdminButton>
              </div>
            </form>

            {/* Status History */}
            {orderDetail.history?.length > 0 ? (
              <div>
                <h3 className="mb-2 font-[var(--font-serif)] text-base font-medium">Status History</h3>
                <ul className="space-y-1.5 text-xs">
                  {orderDetail.history.map((h) => (
                    <li key={h.id} className="rounded border border-[var(--color-sand)] px-3 py-2">
                      <strong>{h.new_status}</strong>{' '}
                      {h.previous_status ? `(from ${h.previous_status})` : ''} &bull;{' '}
                      {formatDateTime(h.created_at)}
                      {h.comment ? ` — ${h.comment}` : ''}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </div>
        ) : null}
      </Modal>
      <InvoiceModal invoice={activeInvoice} onClose={() => setActiveInvoice(null)} />
    </div>
  );
}
