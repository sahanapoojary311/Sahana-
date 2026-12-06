import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Boxes, Download, History, Plus, SlidersHorizontal } from 'lucide-react';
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
  SelectInput,
  StatusBadge,
  TextInput,
  TextareaInput,
} from '@/components/admin/AdminUI';
import { useToast } from '@/contexts/ToastContext';
import { inventoryService } from '@/services/inventoryService';
import { exportToCsv, formatDateTime } from '@/utils/adminHelpers';

const REASONS = [
  { value: 'stock_addition', label: 'Stock Addition' },
  { value: 'stock_reduction', label: 'Stock Reduction' },
  { value: 'manual_adjustment', label: 'Manual Adjustment' },
  { value: 'initial_stock', label: 'Initial Stock' },
  { value: 'damage_expired', label: 'Damaged / Expired' },
];

export function InventoryPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState('stock'); // 'stock' | 'history'
  const [search, setSearch] = useState('');
  const [stockFilter, setStockFilter] = useState('all');

  const [adjustModal, setAdjustModal] = useState(null);
  const [adjustMode, setAdjustMode] = useState('add'); // 'add' | 'reduce'
  const [quantityDelta, setQuantityDelta] = useState('1');
  const [reason, setReason] = useState('stock_addition');
  const [threshold, setThreshold] = useState('');
  const [notes, setNotes] = useState('');

  const [initModalOpen, setInitModalOpen] = useState(false);
  const [initTargetKey, setInitTargetKey] = useState('');
  const [initQty, setInitQty] = useState('10');
  const [initThreshold, setInitThreshold] = useState('5');

  const {
    data: inventory = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-inventory', search, stockFilter],
    queryFn: () => inventoryService.listInventory({ search, stockFilter }),
  });

  const { data: movements = [], isLoading: loadingMovements } = useQuery({
    queryKey: ['admin-inventory-movements'],
    queryFn: () => inventoryService.listMovements({ limit: 150 }),
    enabled: tab === 'history',
  });

  const { data: uninitialized = [] } = useQuery({
    queryKey: ['admin-inventory-uninitialized'],
    queryFn: () => inventoryService.listProductsWithoutInventory(),
    enabled: initModalOpen,
  });

  const adjustMutation = useMutation({
    mutationFn: (payload) => inventoryService.adjustStock(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-inventory'] });
      queryClient.invalidateQueries({ queryKey: ['admin-inventory-movements'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-summary'] });
      queryClient.invalidateQueries({ queryKey: ['admin-unread-notifications-count'] });
      toast.success('Inventory updated');
      setAdjustModal(null);
      setInitModalOpen(false);
    },
    onError: (err) => toast.error('Adjustment rejected', err.message),
  });

  const stockColumns = [
    {
      key: 'product',
      header: 'Product / Variant',
      render: (row) => (
        <div>
          <p className="font-medium text-[var(--color-ink)]">{row.product?.name || '—'}</p>
          <p className="text-xs text-[var(--color-taupe)]">
            {row.variant ? `${row.variant.variant_label} • ` : ''}
            SKU: {row.variant?.sku || row.product?.sku}
          </p>
        </div>
      ),
    },
    {
      key: 'stock_quantity',
      header: 'On Hand',
      render: (row) => <strong className="text-[var(--color-ink)]">{row.stock_quantity}</strong>,
    },
    { key: 'reserved_quantity', header: 'Reserved' },
    {
      key: 'available',
      header: 'Available',
      render: (row) => Math.max(0, row.stock_quantity - row.reserved_quantity),
    },
    { key: 'low_stock_threshold', header: 'Low Threshold' },
    {
      key: 'status',
      header: 'Stock Status',
      render: (row) => {
        if (row.stock_quantity === 0) return <StatusBadge label="Out of Stock" tone="error" />;
        if (row.stock_quantity <= row.low_stock_threshold) {
          return <StatusBadge label="Low Stock" tone="warning" />;
        }
        return <StatusBadge label="In Stock" tone="success" />;
      },
    },
    {
      key: 'actions',
      header: 'Adjust',
      align: 'right',
      render: (row) => (
        <AdminButton
          variant="secondary"
          size="sm"
          onClick={() => {
            setAdjustModal(row);
            setAdjustMode('add');
            setQuantityDelta('1');
            setReason('stock_addition');
            setThreshold(String(row.low_stock_threshold));
            setNotes('');
          }}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          Adjust Stock
        </AdminButton>
      ),
    },
  ];

  const movementColumns = [
    {
      key: 'created_at',
      header: 'Timestamp',
      render: (row) => <span className="text-xs">{formatDateTime(row.created_at)}</span>,
    },
    {
      key: 'product',
      header: 'Product / Variant',
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium">{row.product?.name}</p>
          {row.variant ? <p className="text-[var(--color-taupe)]">{row.variant.variant_label}</p> : null}
        </div>
      ),
    },
    {
      key: 'change_amount',
      header: 'Change',
      render: (row) => (
        <StatusBadge
          label={row.change_amount > 0 ? `+${row.change_amount}` : String(row.change_amount)}
          tone={row.change_amount > 0 ? 'success' : 'warning'}
        />
      ),
    },
    {
      key: 'qty',
      header: 'Qty (Prev -> New)',
      render: (row) => `${row.previous_qty} → ${row.new_qty}`,
    },
    {
      key: 'reason',
      header: 'Reason',
      render: (row) => <span className="text-xs capitalize">{row.reason.replace(/_/g, ' ')}</span>,
    },
    {
      key: 'actor',
      header: 'By',
      render: (row) => <span className="text-xs">{row.actor?.email || 'System'}</span>,
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Sourcing & Stock"
        title="Inventory Management"
        description="Transactional stock adjustments with negative-stock prevention and immutable movement history."
        actions={
          <div className="flex flex-wrap gap-2">
            <AdminButton
              variant="secondary"
              size="sm"
              onClick={() =>
                exportToCsv(
                  'vistora-inventory.csv',
                  inventory.map((r) => ({
                    product: r.product?.name,
                    variant: r.variant?.variant_label || 'Default',
                    sku: r.variant?.sku || r.product?.sku,
                    on_hand: r.stock_quantity,
                    reserved: r.reserved_quantity,
                    threshold: r.low_stock_threshold,
                  }))
                )
              }
              disabled={inventory.length === 0}
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export CSV
            </AdminButton>
            <AdminButton variant="primary" size="sm" onClick={() => setInitModalOpen(true)}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Initialize Stock
            </AdminButton>
          </div>
        }
      />

      <div className="mb-4 flex gap-2">
        <AdminButton
          variant={tab === 'stock' ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setTab('stock')}
        >
          Current Stock ({inventory.length})
        </AdminButton>
        <AdminButton
          variant={tab === 'history' ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setTab('history')}
        >
          <History className="h-3.5 w-3.5" aria-hidden="true" />
          Movement History
        </AdminButton>
      </div>

      {tab === 'stock' ? (
        <>
          <SearchFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search by product, variant, or SKU..."
          >
            <SelectInput
              aria-label="Filter stock status"
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value)}
              className="w-auto min-w-[160px]"
            >
              <option value="all">All Stock Levels</option>
              <option value="in_stock">Healthy Stock</option>
              <option value="low">Low Stock</option>
              <option value="out">Out of Stock</option>
            </SelectInput>
          </SearchFilterBar>
          <ErrorAlert message={isError ? error?.message : ''} onRetry={refetch} />
          {isLoading ? (
            <LoadingState label="Loading inventory levels..." />
          ) : (
            <DataTable
              columns={stockColumns}
              rows={inventory}
              emptyState={
                <EmptyState
                  icon={Boxes}
                  title="No inventory records yet"
                  description="Initialize stock for existing products or receive a supplier purchase order."
                />
              }
            />
          )}
        </>
      ) : loadingMovements ? (
        <LoadingState label="Loading immutable stock ledger..." />
      ) : (
        <DataTable
          columns={movementColumns}
          rows={movements}
          emptyState={
            <EmptyState
              icon={History}
              title="No stock movements recorded"
              description="Every stock addition, reduction, and purchase receipt is logged here permanently."
            />
          }
        />
      )}

      {/* Transactional Stock Adjustment Modal */}
      <Modal
        isOpen={Boolean(adjustModal)}
        onClose={() => setAdjustModal(null)}
        title={`Adjust Stock: ${adjustModal?.product?.name || ''}`}
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const qty = Math.abs(parseInt(quantityDelta, 10) || 0);
            const signedDelta = adjustMode === 'reduce' ? -qty : qty;
            adjustMutation.mutate({
              productId: adjustModal.product_id,
              variantId: adjustModal.variant_id,
              changeAmount: signedDelta,
              reason,
              notes,
              lowStockThreshold: threshold,
            });
          }}
          className="space-y-4"
        >
          <p className="rounded bg-[var(--color-cream)] p-3 text-xs">
            Current On-Hand: <strong>{adjustModal?.stock_quantity ?? 0}</strong> &bull; Reserved:{' '}
            <strong>{adjustModal?.reserved_quantity ?? 0}</strong>
          </p>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Adjustment Type">
              <SelectInput
                value={adjustMode}
                onChange={(e) => {
                  setAdjustMode(e.target.value);
                  setReason(e.target.value === 'add' ? 'stock_addition' : 'stock_reduction');
                }}
              >
                <option value="add">Add Stock (+)</option>
                <option value="reduce">Reduce Stock (-)</option>
              </SelectInput>
            </FormField>
            <FormField label="Quantity" required>
              <TextInput
                type="number"
                min="0"
                value={quantityDelta}
                onChange={(e) => setQuantityDelta(e.target.value)}
                required
              />
            </FormField>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <FormField label="Reason" required>
              <SelectInput value={reason} onChange={(e) => setReason(e.target.value)}>
                {REASONS.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </SelectInput>
            </FormField>
            <FormField label="Low-Stock Alert Threshold">
              <TextInput
                type="number"
                min="0"
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
              />
            </FormField>
          </div>

          <FormField label="Movement Notes">
            <TextareaInput
              rows={2}
              placeholder="Reason or batch reference..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </FormField>

          <div className="flex justify-end gap-2.5 pt-2">
            <AdminButton variant="secondary" onClick={() => setAdjustModal(null)}>
              Cancel
            </AdminButton>
            <AdminButton type="submit" isLoading={adjustMutation.isPending}>
              Commit Adjustment
            </AdminButton>
          </div>
        </form>
      </Modal>

      {/* Initialize Stock Modal */}
      <Modal
        isOpen={initModalOpen}
        onClose={() => setInitModalOpen(false)}
        title="Initialize Product Stock"
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!initTargetKey) return;
            const [productId, rawVar] = initTargetKey.split(':');
            const variantId = rawVar === 'default' ? null : rawVar;
            adjustMutation.mutate({
              productId,
              variantId,
              changeAmount: parseInt(initQty, 10) || 0,
              reason: 'initial_stock',
              notes: 'Initial inventory entry',
              lowStockThreshold: parseInt(initThreshold, 10) || 5,
            });
          }}
          className="space-y-4"
        >
          <FormField label="Product / Variant" required>
            <SelectInput
              value={initTargetKey}
              onChange={(e) => setInitTargetKey(e.target.value)}
              required
            >
              <option value="">Select item without stock...</option>
              {uninitialized.map((opt) => (
                <option
                  key={`${opt.product_id}:${opt.variant_id || 'default'}`}
                  value={`${opt.product_id}:${opt.variant_id || 'default'}`}
                >
                  {opt.label}
                </option>
              ))}
            </SelectInput>
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Opening Quantity" required>
              <TextInput
                type="number"
                min="1"
                value={initQty}
                onChange={(e) => setInitQty(e.target.value)}
                required
              />
            </FormField>
            <FormField label="Low Threshold">
              <TextInput
                type="number"
                min="0"
                value={initThreshold}
                onChange={(e) => setInitThreshold(e.target.value)}
              />
            </FormField>
          </div>
          <div className="flex justify-end gap-2.5 pt-2">
            <AdminButton variant="secondary" onClick={() => setInitModalOpen(false)}>
              Cancel
            </AdminButton>
            <AdminButton type="submit" isLoading={adjustMutation.isPending}>
              Save Initial Stock
            </AdminButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
