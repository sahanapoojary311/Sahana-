import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CreditCard, Eye, RefreshCw, RotateCcw } from 'lucide-react';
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
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { useToast } from '@/contexts/ToastContext';
import { operationsService } from '@/services/operationsService';
import { formatDateTime, formatInr } from '@/utils/adminHelpers';

const PAYMENT_STATUSES = [
  'all',
  'paid',
  'created',
  'attempted',
  'authorized',
  'failed',
  'cancelled',
  'partially_refunded',
  'refunded',
];

const SORT_OPTIONS = [
  { value: 'created_at:desc', label: 'Newest First' },
  { value: 'created_at:asc', label: 'Oldest First' },
  { value: 'amount:desc', label: 'Highest Amount' },
  { value: 'amount:asc', label: 'Lowest Amount' },
  { value: 'status:asc', label: 'Status (A–Z)' },
];

const PAGE_SIZE = 15;

function getPaymentTone(status) {
  if (status === 'paid' || status === 'captured') return 'success';
  if (status === 'failed' || status === 'cancelled') return 'error';
  if (status === 'refunded' || status === 'partially_refunded') return 'warning';
  return 'info';
}

function getRemainingRefundable(payment) {
  const totalRefunded = (payment?.refunds || [])
    .filter((r) => r.status !== 'failed')
    .reduce((sum, r) => sum + Number(r.amount || 0), 0);
  return Math.max(0, Number((Number(payment?.amount || 0) - totalRefunded).toFixed(2)));
}

export function PaymentsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { can } = useAdminAuth();
  const canUpdatePayments = can('payments', 'update');

  const [status, setStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [sortOption, setSortOption] = useState('created_at:desc');
  const [page, setPage] = useState(1);

  const [detailTarget, setDetailTarget] = useState(null);
  const [refundTarget, setRefundTarget] = useState(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('');

  const [sortBy, sortDir] = sortOption.split(':');

  const {
    data: payments = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-payments', status, search, sortBy, sortDir],
    queryFn: () => operationsService.listPayments({ status, search, sortBy, sortDir }),
  });

  const paginatedPayments = payments.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const reconcileMutation = useMutation({
    mutationFn: (paymentId) => operationsService.reconcilePayment(paymentId),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      toast.success(
        res?.already_paid || res?.payment_status === 'paid'
          ? 'Payment verified & reconciled'
          : 'Reconciliation checked',
        res?.message || ''
      );
    },
    onError: (err) => toast.error('Reconciliation failed', err.message),
  });

  const refundMutation = useMutation({
    mutationFn: ({ paymentId, amount, reason }) =>
      operationsService.issueRefund(paymentId, { amount, reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      toast.success('Refund initiated via Razorpay');
      setRefundTarget(null);
      setRefundAmount('');
      setRefundReason('');
    },
    onError: (err) => toast.error('Refund failed', err.message),
  });

  const columns = [
    {
      key: 'order',
      header: 'Order & Customer',
      render: (row) => (
        <div className="text-xs">
          <p className="font-semibold text-[var(--color-ink)]">
            {row.order?.order_number || row.order_id}
          </p>
          <p>{row.order?.customer_name_snapshot || '—'}</p>
          <p className="text-[var(--color-muted)]">{row.order?.customer_email_snapshot || ''}</p>
        </div>
      ),
    },
    {
      key: 'gateway_ids',
      header: 'Razorpay IDs',
      render: (row) => (
        <div className="space-y-0.5 text-xs">
          <p>
            <span className="text-[var(--color-muted)]">Order: </span>
            <code className="font-mono">{row.razorpay_order_id || '—'}</code>
          </p>
          <p>
            <span className="text-[var(--color-muted)]">Payment: </span>
            <code className="font-mono">{row.razorpay_payment_id || '—'}</code>
          </p>
        </div>
      ),
    },
    {
      key: 'method',
      header: 'Method',
      render: (row) => (
        <div className="text-xs">
          <span className="uppercase">{row.payment_method_type || row.gateway || 'razorpay'}</span>
          {row.method_details?.vpa_masked ? (
            <p className="text-[11px] text-[var(--color-muted)]">{row.method_details.vpa_masked}</p>
          ) : row.method_details?.card_last4 ? (
            <p className="text-[11px] text-[var(--color-muted)]">
              {row.method_details.card_network || 'Card'} •••• {row.method_details.card_last4}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (row) => (
        <div className="text-xs">
          <strong className="text-sm">{formatInr(row.amount)}</strong>
          {(row.refunds || []).length > 0 ? (
            <p className="text-[var(--color-warning)]">
              Refunds: {row.refunds.length} (
              {formatInr(row.refunds.reduce((s, r) => s + Number(r.amount || 0), 0))})
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <div className="space-y-1">
          <StatusBadge label={row.status} tone={getPaymentTone(row.status)} />
          <p className="text-[11px] text-[var(--color-taupe)]">
            {formatDateTime(row.paid_at || row.created_at)}
          </p>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="inline-flex flex-wrap justify-end gap-1.5">
          <AdminButton variant="secondary" size="sm" onClick={() => setDetailTarget(row)}>
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            Details
          </AdminButton>
          {canUpdatePayments &&
          row.razorpay_order_id &&
          row.status !== 'paid' &&
          row.status !== 'refunded' ? (
            <AdminButton
              variant="secondary"
              size="sm"
              isLoading={reconcileMutation.isPending}
              onClick={() => reconcileMutation.mutate(row.id)}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Reconcile
            </AdminButton>
          ) : null}
          {canUpdatePayments &&
          ['paid', 'partially_refunded'].includes(row.status) &&
          row.razorpay_payment_id &&
          getRemainingRefundable(row) > 0 ? (
            <AdminButton
              variant="secondary"
              size="sm"
              onClick={() => {
                setRefundTarget(row);
                setRefundAmount(String(getRemainingRefundable(row)));
                setRefundReason('');
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Refund
            </AdminButton>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Payments & Reconciliation"
        title="Razorpay Transactions"
        description="Inspect Razorpay Order & Payment IDs, payment attempts, webhook confirmations, reconcile pending orders, and process refunds."
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search by Order #, Customer Email, Razorpay Order or Payment ID..."
      >
        <SelectInput
          aria-label="Filter payment status"
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="w-auto min-w-[165px]"
        >
          {PAYMENT_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st === 'all' ? 'All Statuses' : st.replace(/_/g, ' ')}
            </option>
          ))}
        </SelectInput>
        <SelectInput
          aria-label="Sort payments"
          value={sortOption}
          onChange={(e) => {
            setSortOption(e.target.value);
            setPage(1);
          }}
          className="w-auto min-w-[165px]"
        >
          {SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </SelectInput>
      </SearchFilterBar>

      <ErrorAlert message={isError ? error?.message : ''} onRetry={refetch} />

      {isLoading ? (
        <LoadingState label="Loading Razorpay transactions..." />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={paginatedPayments}
            emptyState={
              <EmptyState
                icon={CreditCard}
                title="No payment transactions yet"
                description="Online Razorpay checkout attempts and verified payments will appear here."
              />
            }
          />
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={payments.length}
            onPageChange={setPage}
          />
        </>
      )}

      {/* Payment Detail Modal */}
      <Modal
        isOpen={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title={`Transaction Details (${detailTarget?.order?.order_number || ''})`}
        size="lg"
      >
        {detailTarget ? (
          <div className="space-y-4 text-xs">
            <div className="grid gap-3 rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-ivory)] p-3.5 sm:grid-cols-2">
              <div className="space-y-1">
                <p>
                  <span className="text-[var(--color-muted)]">Internal Payment ID: </span>
                  <code className="font-mono">{detailTarget.id}</code>
                </p>
                <p>
                  <span className="text-[var(--color-muted)]">Internal Order ID: </span>
                  <code className="font-mono">{detailTarget.order_id}</code>
                </p>
                <p>
                  <span className="text-[var(--color-muted)]">Customer ID: </span>
                  <code className="font-mono">{detailTarget.customer_id || 'Guest'}</code>
                </p>
                <p>
                  <span className="text-[var(--color-muted)]">Customer: </span>
                  {detailTarget.order?.customer_name_snapshot || '—'} (
                  {detailTarget.order?.customer_email_snapshot || '—'})
                </p>
              </div>
              <div className="space-y-1">
                <p>
                  <span className="text-[var(--color-muted)]">Razorpay Order ID: </span>
                  <code className="font-mono">{detailTarget.razorpay_order_id || '—'}</code>
                </p>
                <p>
                  <span className="text-[var(--color-muted)]">Razorpay Payment ID: </span>
                  <code className="font-mono">{detailTarget.razorpay_payment_id || '—'}</code>
                </p>
                <p>
                  <span className="text-[var(--color-muted)]">Server Verified: </span>
                  <strong>{detailTarget.verified_server_side ? 'Yes' : 'No'}</strong>
                </p>
                <p>
                  <span className="text-[var(--color-muted)]">Amount: </span>
                  <strong>
                    {formatInr(detailTarget.amount)} ({detailTarget.currency || 'INR'})
                  </strong>
                </p>
              </div>
            </div>

            {detailTarget.failure_reason ? (
              <div className="rounded-[var(--radius-sm)] border border-[var(--color-error)]/30 bg-[var(--color-error-bg)] px-3 py-2 text-[var(--color-error)]">
                <strong>Failure / Cancellation Reason:</strong> {detailTarget.failure_reason}
              </div>
            ) : null}

            <div>
              <h4 className="mb-2 font-semibold text-[var(--color-ink)]">Payment Attempts</h4>
              {(detailTarget.attempts || []).length === 0 ? (
                <p className="text-[var(--color-muted)]">No attempt records logged.</p>
              ) : (
                <ul className="space-y-1.5">
                  {detailTarget.attempts.map((att) => (
                    <li
                      key={att.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--color-sand)] px-3 py-1.5"
                    >
                      <span>
                        Attempt #{att.attempt_number} &bull;{' '}
                        <strong className="uppercase">{att.status}</strong>
                        {att.error_description ? ` — ${att.error_description}` : ''}
                      </span>
                      <span className="text-[var(--color-muted)]">
                        {formatDateTime(att.created_at)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h4 className="mb-2 font-semibold text-[var(--color-ink)]">Refund History</h4>
              {(detailTarget.refunds || []).length === 0 ? (
                <p className="text-[var(--color-muted)]">No refunds issued for this transaction.</p>
              ) : (
                <ul className="space-y-1.5">
                  {detailTarget.refunds.map((ref) => (
                    <li
                      key={ref.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--color-sand)] px-3 py-1.5"
                    >
                      <span>
                        <code className="font-mono">{ref.razorpay_refund_id}</code> &bull;{' '}
                        <strong>{formatInr(ref.amount)}</strong> ({ref.status})
                        {ref.reason ? ` — ${ref.reason}` : ''}
                      </span>
                      <span className="text-[var(--color-muted)]">
                        {formatDateTime(ref.processed_at || ref.created_at)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Refund Modal */}
      <Modal
        isOpen={Boolean(refundTarget)}
        onClose={() => setRefundTarget(null)}
        title={`Issue Refund (${refundTarget?.order?.order_number || ''})`}
      >
        {refundTarget ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              refundMutation.mutate({
                paymentId: refundTarget.id,
                amount: refundAmount,
                reason: refundReason,
              });
            }}
            className="space-y-4"
          >
            <p className="text-xs text-[var(--color-muted)]">
              Razorpay Payment ID: <code>{refundTarget.razorpay_payment_id}</code> &bull; Remaining
              Refundable: <strong>{formatInr(getRemainingRefundable(refundTarget))}</strong>
            </p>
            <FormField label="Refund Amount (INR)" required>
              <TextInput
                type="number"
                step="0.01"
                min="1"
                max={String(getRemainingRefundable(refundTarget))}
                value={refundAmount}
                onChange={(e) => setRefundAmount(e.target.value)}
                required
              />
            </FormField>
            <FormField label="Reason">
              <TextareaInput
                rows={2}
                placeholder="Customer return / cancellation reason..."
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
              />
            </FormField>
            <div className="flex justify-end gap-2">
              <AdminButton variant="secondary" onClick={() => setRefundTarget(null)}>
                Cancel
              </AdminButton>
              <AdminButton type="submit" isLoading={refundMutation.isPending}>
                Confirm Refund
              </AdminButton>
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
