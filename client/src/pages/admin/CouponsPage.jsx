import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BadgePercent, Edit2, Plus, Trash2 } from 'lucide-react';
import {
  AdminButton,
  AdminCard,
  ConfirmDialog,
  DataTable,
  EmptyState,
  ErrorAlert,
  FormField,
  LoadingState,
  Modal,
  PageHeader,
  SearchFilterBar,
  SelectInput,
  StatusBadge,
  TextInput,
  TextareaInput,
  ToggleCheckbox,
} from '@/components/admin/AdminUI';
import { useToast } from '@/contexts/ToastContext';
import { catalogService } from '@/services/catalogService';
import { taxCouponService } from '@/services/taxCouponService';
import { formatDateTime, formatInr } from '@/utils/adminHelpers';

const EMPTY_COUPON = {
  code: '',
  title: '',
  description: '',
  discount_type: 'percentage',
  discount_value: '',
  min_order_amount: '0',
  max_discount_amount: '',
  usage_limit: '',
  per_customer_limit: '1',
  applies_to_all_products: true,
  eligible_product_ids: [],
  eligible_category_ids: [],
  starts_at: new Date().toISOString().slice(0, 16),
  expires_at: '',
  is_active: true,
};

export function CouponsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_COUPON);
  const [confirmDelete, setConfirmDelete] = useState(null);

  // Coupon validator tester
  const [testCode, setTestCode] = useState('');
  const [testSubtotal, setTestSubtotal] = useState('1500');
  const [testResult, setTestResult] = useState(null);

  const {
    data: coupons = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-coupons', search, status],
    queryFn: () => taxCouponService.listCoupons({ search, status }),
  });

  const { data: productsLookup } = useQuery({
    queryKey: ['admin-products-coupon-lookup'],
    queryFn: () => catalogService.listProducts({ pageSize: 200 }),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['admin-categories-coupon-lookup'],
    queryFn: () => catalogService.listCategories(),
  });

  const saveMutation = useMutation({
    mutationFn: ({ payload, id }) => taxCouponService.saveCoupon(payload, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-coupons'] });
      toast.success(editing ? 'Coupon updated' : 'Coupon created');
      setModalOpen(false);
      setEditing(null);
    },
    onError: (err) => toast.error('Unable to save coupon', err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => taxCouponService.deleteCoupon(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-coupons'] });
      toast.success('Coupon deleted');
      setConfirmDelete(null);
    },
    onError: (err) => {
      toast.error('Cannot delete coupon', err.message);
      setConfirmDelete(null);
    },
  });

  const openEdit = (c) => {
    setEditing(c);
    setForm({
      code: c.code || '',
      title: c.title || '',
      description: c.description || '',
      discount_type: c.discount_type || 'percentage',
      discount_value: String(c.discount_value ?? ''),
      min_order_amount: String(c.min_order_amount ?? 0),
      max_discount_amount: c.max_discount_amount !== null ? String(c.max_discount_amount) : '',
      usage_limit: c.usage_limit !== null ? String(c.usage_limit) : '',
      per_customer_limit: String(c.per_customer_limit ?? 1),
      applies_to_all_products: Boolean(c.applies_to_all_products),
      eligible_product_ids: (c.coupon_products || []).map((x) => x.product_id),
      eligible_category_ids: (c.coupon_categories || []).map((x) => x.category_id),
      starts_at: c.starts_at ? new Date(c.starts_at).toISOString().slice(0, 16) : '',
      expires_at: c.expires_at ? new Date(c.expires_at).toISOString().slice(0, 16) : '',
      is_active: Boolean(c.is_active),
    });
    setModalOpen(true);
  };

  const toggleSelection = (key, id) => {
    setForm((prev) => {
      const current = prev[key] || [];
      const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id];
      return { ...prev, [key]: next };
    });
  };

  const columns = [
    {
      key: 'code',
      header: 'Coupon Code',
      render: (row) => (
        <div>
          <p className="font-semibold tracking-wider text-[var(--color-rose-gold-dark)]">{row.code}</p>
          <p className="text-xs text-[var(--color-muted)]">{row.title || '—'}</p>
        </div>
      ),
    },
    {
      key: 'discount',
      header: 'Discount',
      render: (row) =>
        row.discount_type === 'percentage'
          ? `${row.discount_value}%${row.max_discount_amount ? ` (max ${formatInr(row.max_discount_amount)})` : ''}`
          : `${formatInr(row.discount_value)} flat`,
    },
    {
      key: 'rules',
      header: 'Min Order / Usage',
      render: (row) => (
        <div className="text-xs">
          <p>Min: {formatInr(row.min_order_amount)}</p>
          <p className="text-[var(--color-taupe)]">
            Used: {row.used_count} / {row.usage_limit || '∞'}
          </p>
        </div>
      ),
    },
    {
      key: 'validity',
      header: 'Validity',
      render: (row) => (
        <div className="text-xs">
          <p>Start: {formatDateTime(row.starts_at)}</p>
          <p className="text-[var(--color-taupe)]">
            {row.expires_at ? `End: ${formatDateTime(row.expires_at)}` : 'No expiry'}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <StatusBadge label={row.is_active ? 'Active' : 'Inactive'} tone={row.is_active ? 'success' : 'neutral'} />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="inline-flex gap-1.5">
          <AdminButton variant="secondary" size="sm" onClick={() => openEdit(row)}>
            <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </AdminButton>
          <AdminButton variant="ghost" size="sm" onClick={() => setConfirmDelete(row)}>
            <Trash2 className="h-3.5 w-3.5 text-[var(--color-error)]" aria-hidden="true" />
          </AdminButton>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Promotions"
        title="Coupons & Promotions"
        description="Configure discount rules, usage caps, validity dates, and eligible products or categories."
        actions={
          <AdminButton
            variant="primary"
            onClick={() => {
              setEditing(null);
              setForm({ ...EMPTY_COUPON, starts_at: new Date().toISOString().slice(0, 16) });
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Create Coupon
          </AdminButton>
        }
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search coupon code or title..."
      >
        <SelectInput
          aria-label="Filter coupon status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="w-auto min-w-[140px]"
        >
          <option value="all">All</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </SelectInput>
      </SearchFilterBar>

      <ErrorAlert message={isError ? error?.message : ''} onRetry={refetch} />

      {isLoading ? (
        <LoadingState label="Loading coupons..." />
      ) : (
        <DataTable
          columns={columns}
          rows={coupons}
          emptyState={
            <EmptyState
              icon={BadgePercent}
              title="No coupons configured"
              description="Create promotional discount codes with minimum order and usage limits."
            />
          }
        />
      )}

      {/* Database Coupon Validator */}
      <AdminCard
        title="Test Coupon Validation (Database RPC)"
        description="Verify coupon rules directly via PostgreSQL validate_coupon_code()."
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              const res = await taxCouponService.validateCoupon({
                code: testCode,
                orderSubtotal: testSubtotal,
              });
              setTestResult(res);
            } catch (err) {
              toast.error('Validation check failed', err.message);
            }
          }}
          className="flex flex-wrap items-end gap-3"
        >
          <FormField label="Coupon Code">
            <TextInput
              placeholder="GLOW15"
              value={testCode}
              onChange={(e) => setTestCode(e.target.value.toUpperCase())}
              className="w-44"
            />
          </FormField>
          <FormField label="Order Subtotal (INR)">
            <TextInput
              type="number"
              value={testSubtotal}
              onChange={(e) => setTestSubtotal(e.target.value)}
              className="w-40"
            />
          </FormField>
          <AdminButton type="submit" variant="secondary">
            Validate Rules
          </AdminButton>
        </form>
        {testResult ? (
          <div className="mt-3 rounded border border-[var(--color-sand)] bg-[var(--color-ivory)] p-3 text-xs">
            {testResult.valid ? (
              <span className="font-semibold text-[var(--color-success)]">
                Valid! Calculated discount: {formatInr(testResult.discount_amount)}
              </span>
            ) : (
              <span className="font-semibold text-[var(--color-error)]">
                Rejected: {testResult.reason}
              </span>
            )}
          </div>
        ) : null}
      </AdminCard>

      {/* Create / Edit Coupon Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Coupon: ${editing.code}` : 'Create Coupon'}
        size="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate({
              id: editing?.id || null,
              payload: {
                ...form,
                starts_at: new Date(form.starts_at).toISOString(),
                expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
              },
            });
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Coupon Code" required>
              <TextInput
                placeholder="WELCOME10"
                value={form.code}
                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                required
              />
            </FormField>
            <FormField label="Promotion Title">
              <TextInput
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <FormField label="Discount Type">
              <SelectInput
                value={form.discount_type}
                onChange={(e) => setForm((p) => ({ ...p, discount_type: e.target.value }))}
              >
                <option value="percentage">Percentage (%)</option>
                <option value="flat">Flat Amount (INR)</option>
              </SelectInput>
            </FormField>
            <FormField label="Discount Value" required>
              <TextInput
                type="number"
                step="0.01"
                min="0.01"
                value={form.discount_value}
                onChange={(e) => setForm((p) => ({ ...p, discount_value: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Min Order (INR)">
              <TextInput
                type="number"
                step="0.01"
                min="0"
                value={form.min_order_amount}
                onChange={(e) => setForm((p) => ({ ...p, min_order_amount: e.target.value }))}
              />
            </FormField>
            <FormField label="Max Discount (INR)">
              <TextInput
                type="number"
                step="0.01"
                min="0"
                value={form.max_discount_amount}
                onChange={(e) => setForm((p) => ({ ...p, max_discount_amount: e.target.value }))}
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-4">
            <FormField label="Total Usage Limit">
              <TextInput
                type="number"
                min="1"
                placeholder="Unlimited"
                value={form.usage_limit}
                onChange={(e) => setForm((p) => ({ ...p, usage_limit: e.target.value }))}
              />
            </FormField>
            <FormField label="Per-Customer Limit" required>
              <TextInput
                type="number"
                min="1"
                value={form.per_customer_limit}
                onChange={(e) => setForm((p) => ({ ...p, per_customer_limit: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Start Date & Time" required>
              <TextInput
                type="datetime-local"
                value={form.starts_at}
                onChange={(e) => setForm((p) => ({ ...p, starts_at: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Expiry Date & Time">
              <TextInput
                type="datetime-local"
                value={form.expires_at}
                onChange={(e) => setForm((p) => ({ ...p, expires_at: e.target.value }))}
              />
            </FormField>
          </div>

          <FormField label="Description">
            <TextareaInput
              rows={2}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
          </FormField>

          <div className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-ivory)] p-4">
            <ToggleCheckbox
              label="Applies to all products"
              checked={form.applies_to_all_products}
              onChange={(v) => setForm((p) => ({ ...p, applies_to_all_products: v }))}
            />

            {!form.applies_to_all_products ? (
              <div className="grid gap-4 pt-2 sm:grid-cols-2">
                <div>
                  <p className="mb-1.5 text-xs font-semibold">Eligible Categories</p>
                  <div className="max-h-36 space-y-1 overflow-y-auto rounded border border-[var(--color-sand)] bg-[var(--color-paper)] p-2 text-xs">
                    {categories.map((cat) => (
                      <label key={cat.id} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={form.eligible_category_ids.includes(cat.id)}
                          onChange={() => toggleSelection('eligible_category_ids', cat.id)}
                        />
                        <span>{cat.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-xs font-semibold">Eligible Products</p>
                  <div className="max-h-36 space-y-1 overflow-y-auto rounded border border-[var(--color-sand)] bg-[var(--color-paper)] p-2 text-xs">
                    {(productsLookup?.items || []).map((prod) => (
                      <label key={prod.id} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={form.eligible_product_ids.includes(prod.id)}
                          onChange={() => toggleSelection('eligible_product_ids', prod.id)}
                        />
                        <span>{prod.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}

            <ToggleCheckbox
              label="Active"
              checked={form.is_active}
              onChange={(v) => setForm((p) => ({ ...p, is_active: v }))}
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-[var(--color-sand)] pt-4">
            <AdminButton variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </AdminButton>
            <AdminButton type="submit" isLoading={saveMutation.isPending}>
              {editing ? 'Save Coupon' : 'Create Coupon'}
            </AdminButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => deleteMutation.mutate(confirmDelete.id)}
        isLoading={deleteMutation.isPending}
        title="Delete Coupon"
        message={`Delete coupon "${confirmDelete?.code}"? Redeemed coupons are protected and should be deactivated instead.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
