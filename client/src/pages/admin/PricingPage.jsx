import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Tag } from 'lucide-react';
import {
  AdminButton,
  DataTable,
  EmptyState,
  ErrorAlert,
  FormField,
  LoadingState,
  Modal,
  PageHeader,
  SearchFilterBar,
  StatusBadge,
  TextInput,
  ToggleCheckbox,
} from '@/components/admin/AdminUI';
import { useToast } from '@/contexts/ToastContext';
import { catalogService } from '@/services/catalogService';
import { formatInr } from '@/utils/adminHelpers';

export function PricingPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [editTarget, setEditTarget] = useState(null);
  const [mrp, setMrp] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [isActive, setIsActive] = useState(true);

  const {
    data: productsData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-pricing-products', search],
    queryFn: () => catalogService.listProducts({ search, pageSize: 100 }),
  });

  const updatePricingMutation = useMutation({
    mutationFn: (payload) => catalogService.updatePricing(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-pricing-products'] });
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      toast.success('Pricing updated');
      setEditTarget(null);
    },
    onError: (err) => toast.error('Pricing update failed', err.message),
  });

  const flattenedRows = [];
  for (const p of productsData?.items || []) {
    flattenedRows.push({
      key: `p-${p.id}`,
      type: 'Product',
      productId: p.id,
      variantId: null,
      name: p.name,
      sku: p.sku,
      mrp: p.mrp,
      selling_price: p.selling_price,
      discount_percent: p.discount_percent,
      is_active: p.is_active,
    });
    for (const v of p.variants || []) {
      const effMrp = v.mrp ?? p.mrp;
      const effSelling = v.selling_price ?? p.selling_price;
      const disc = effMrp > 0 ? (((effMrp - effSelling) / effMrp) * 100).toFixed(2) : '0.00';
      flattenedRows.push({
        key: `v-${v.id}`,
        type: 'Variant',
        productId: p.id,
        variantId: v.id,
        name: `${p.name} — ${v.variant_label}`,
        sku: v.sku,
        mrp: effMrp,
        selling_price: effSelling,
        discount_percent: disc,
        is_active: v.is_active,
      });
    }
  }

  const columns = [
    {
      key: 'name',
      header: 'Product / Variant',
      render: (row) => (
        <div>
          <p className="font-medium text-[var(--color-ink)]">{row.name}</p>
          <p className="text-xs text-[var(--color-taupe)]">
            {row.type} &bull; SKU: {row.sku}
          </p>
        </div>
      ),
    },
    { key: 'mrp', header: 'MRP (INR)', render: (row) => formatInr(row.mrp) },
    {
      key: 'selling_price',
      header: 'Selling Price (INR)',
      render: (row) => <strong className="text-[var(--color-ink)]">{formatInr(row.selling_price)}</strong>,
    },
    {
      key: 'discount',
      header: 'Discount',
      render: (row) =>
        Number(row.discount_percent) > 0 ? (
          <StatusBadge label={`${row.discount_percent}% OFF`} tone="blush" />
        ) : (
          <span className="text-xs text-[var(--color-taupe)]">No discount</span>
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
      header: 'Edit',
      align: 'right',
      render: (row) => (
        <AdminButton
          variant="secondary"
          size="sm"
          onClick={() => {
            setEditTarget(row);
            setMrp(String(row.mrp));
            setSellingPrice(String(row.selling_price));
            setIsActive(Boolean(row.is_active));
          }}
        >
          <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
          Update Price
        </AdminButton>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Catalogue"
        title="Pricing & Discounts"
        description="Manage MRP, selling prices, and discounts across products and variants with strict validation (Selling Price <= MRP)."
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search products or SKUs..."
      />

      <ErrorAlert message={isError ? error?.message : ''} onRetry={refetch} />

      {isLoading ? (
        <LoadingState label="Loading pricing table..." />
      ) : (
        <DataTable
          columns={columns}
          rows={flattenedRows}
          rowKey="key"
          emptyState={
            <EmptyState
              icon={Tag}
              title="No pricing entries yet"
              description="Add products in Product Management to configure their MRP and selling prices here."
            />
          }
        />
      )}

      <Modal
        isOpen={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`Update Pricing: ${editTarget?.name || ''}`}
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const m = Number(mrp);
            const s = Number(sellingPrice);
            if (!Number.isFinite(m) || m < 0 || !Number.isFinite(s) || s < 0) {
              toast.error('Invalid price', 'MRP and Selling Price must be non-negative.');
              return;
            }
            if (s > m) {
              toast.error('Invalid price', 'Selling Price cannot exceed MRP.');
              return;
            }
            updatePricingMutation.mutate({
              productId: editTarget.productId,
              variantId: editTarget.variantId,
              mrp: m,
              sellingPrice: s,
              isActive,
            });
          }}
          className="space-y-4"
        >
          <FormField label="MRP (INR)" required>
            <TextInput
              type="number"
              step="0.01"
              min="0"
              value={mrp}
              onChange={(e) => setMrp(e.target.value)}
              required
            />
          </FormField>
          <FormField label="Selling Price (INR)" required hint="Cannot exceed MRP">
            <TextInput
              type="number"
              step="0.01"
              min="0"
              value={sellingPrice}
              onChange={(e) => setSellingPrice(e.target.value)}
              required
            />
          </FormField>
          <ToggleCheckbox label="Active" checked={isActive} onChange={setIsActive} />
          <div className="flex justify-end gap-2.5 pt-2">
            <AdminButton variant="secondary" onClick={() => setEditTarget(null)}>
              Cancel
            </AdminButton>
            <AdminButton type="submit" isLoading={updatePricingMutation.isPending}>
              Save Price
            </AdminButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
