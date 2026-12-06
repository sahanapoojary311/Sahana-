import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Link2, PackageCheck, Plus, Trash2, Truck } from 'lucide-react';
import {
  AdminButton,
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
import { supplierService } from '@/services/supplierService';
import { formatDate, formatInr } from '@/utils/adminHelpers';

const EMPTY_SUPPLIER = {
  name: '',
  code: '',
  contact_person: '',
  phone: '',
  email: '',
  address: '',
  city: '',
  state: '',
  pincode: '',
  gstin: '',
  notes: '',
  is_active: true,
};

export function SuppliersPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [tab, setTab] = useState('suppliers'); // 'suppliers' | 'purchase_orders'
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_SUPPLIER);
  const [confirmDelete, setConfirmDelete] = useState(null);

  // Supplier-Product Mapping Modal
  const [linkSupplier, setLinkSupplier] = useState(null);
  const [linkForm, setLinkForm] = useState({
    product_id: '',
    supplier_sku: '',
    cost_price: '',
    min_order_qty: '1',
    lead_time_days: '',
    is_preferred: false,
  });

  // Purchase Order Modal
  const [poModalOpen, setPoModalOpen] = useState(false);
  const [poForm, setPoForm] = useState({
    po_number: `PO-${Date.now().toString().slice(-6)}`,
    supplier_id: '',
    expected_date: '',
    notes: '',
    items: [{ product_id: '', ordered_qty: 1, unit_cost: 0 }],
  });

  const [receivePoTarget, setReceivePoTarget] = useState(null);
  const [receiveQuantities, setReceiveQuantities] = useState({});

  const {
    data: suppliers = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-suppliers', search, status],
    queryFn: () => supplierService.listSuppliers({ search, status }),
  });

  const { data: purchaseOrders = [], isLoading: loadingPos } = useQuery({
    queryKey: ['admin-purchase-orders'],
    queryFn: () => supplierService.listPurchaseOrders(),
    enabled: tab === 'purchase_orders',
  });

  const { data: productsLookup } = useQuery({
    queryKey: ['admin-products-simple-lookup'],
    queryFn: () => catalogService.listProducts({ pageSize: 200 }),
  });

  const { data: supplierProducts = [], refetch: refetchLinks } = useQuery({
    queryKey: ['admin-supplier-products', linkSupplier?.id],
    queryFn: () => supplierService.listSupplierProducts(linkSupplier.id),
    enabled: Boolean(linkSupplier?.id),
  });

  const saveMutation = useMutation({
    mutationFn: ({ payload, id }) => supplierService.saveSupplier(payload, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-suppliers'] });
      toast.success(editing ? 'Supplier updated' : 'Supplier created');
      setModalOpen(false);
      setEditing(null);
      setForm(EMPTY_SUPPLIER);
    },
    onError: (err) => toast.error('Unable to save supplier', err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => supplierService.deleteSupplier(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-suppliers'] });
      toast.success('Supplier deleted');
      setConfirmDelete(null);
    },
    onError: (err) => {
      toast.error('Cannot delete supplier', err.message);
      setConfirmDelete(null);
    },
  });

  const createPoMutation = useMutation({
    mutationFn: (payload) => supplierService.createPurchaseOrder(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-purchase-orders'] });
      toast.success('Purchase order created');
      setPoModalOpen(false);
    },
    onError: (err) => toast.error('PO creation failed', err.message),
  });

  const receivePoMutation = useMutation({
    mutationFn: ({ poId, items }) => supplierService.receivePurchaseOrder(poId, items),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-purchase-orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin-inventory'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-summary'] });
      toast.success('Stock received into inventory');
      setReceivePoTarget(null);
    },
    onError: (err) => toast.error('Receiving failed', err.message),
  });

  const products = productsLookup?.items || [];

  const supplierColumns = [
    {
      key: 'name',
      header: 'Supplier',
      render: (row) => (
        <div>
          <p className="font-medium text-[var(--color-ink)]">{row.name}</p>
          <p className="text-xs text-[var(--color-taupe)]">
            {row.code ? `${row.code} • ` : ''}
            {row.gstin ? `GSTIN: ${row.gstin}` : 'No GSTIN recorded'}
          </p>
        </div>
      ),
    },
    {
      key: 'contact',
      header: 'Contact',
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium">{row.contact_person || '—'}</p>
          <p className="text-[var(--color-muted)]">{row.phone || row.email || '—'}</p>
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Location',
      render: (row) => [row.city, row.state].filter(Boolean).join(', ') || '—',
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
        <div className="inline-flex items-center gap-1.5">
          <AdminButton variant="secondary" size="sm" onClick={() => setLinkSupplier(row)}>
            <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
            Products
          </AdminButton>
          <AdminButton
            variant="secondary"
            size="sm"
            onClick={() => {
              setEditing(row);
              setForm({
                name: row.name || '',
                code: row.code || '',
                contact_person: row.contact_person || '',
                phone: row.phone || '',
                email: row.email || '',
                address: row.address || '',
                city: row.city || '',
                state: row.state || '',
                pincode: row.pincode || '',
                gstin: row.gstin || '',
                notes: row.notes || '',
                is_active: Boolean(row.is_active),
              });
              setModalOpen(true);
            }}
          >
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

  const poColumns = [
    {
      key: 'po_number',
      header: 'PO Number',
      render: (row) => (
        <div>
          <p className="font-medium">{row.po_number}</p>
          <p className="text-xs text-[var(--color-taupe)]">{formatDate(row.order_date)}</p>
        </div>
      ),
    },
    { key: 'supplier', header: 'Supplier', render: (row) => row.supplier?.name || '—' },
    { key: 'total', header: 'Total', render: (row) => formatInr(row.total_amount) },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <StatusBadge
          label={row.status.replace(/_/g, ' ')}
          tone={
            row.status === 'received'
              ? 'success'
              : row.status === 'cancelled'
                ? 'error'
                : 'info'
          }
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) =>
        row.status !== 'received' && row.status !== 'cancelled' ? (
          <AdminButton
            variant="primary"
            size="sm"
            onClick={() => {
              const initial = {};
              for (const item of row.items || []) {
                initial[item.id] = Math.max(0, item.ordered_qty - item.received_qty);
              }
              setReceiveQuantities(initial);
              setReceivePoTarget(row);
            }}
          >
            <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Receive Stock
          </AdminButton>
        ) : (
          <span className="text-xs text-[var(--color-taupe)]">Completed</span>
        ),
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Sourcing & Procurement"
        title="Suppliers & Purchase Orders"
        description="Manage own-inventory product suppliers, supplier-product links, and purchase order stock receiving."
        actions={
          tab === 'suppliers' ? (
            <AdminButton
              variant="primary"
              onClick={() => {
                setEditing(null);
                setForm(EMPTY_SUPPLIER);
                setModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Supplier
            </AdminButton>
          ) : (
            <AdminButton
              variant="primary"
              onClick={() => {
                setPoForm({
                  po_number: `PO-${Date.now().toString().slice(-6)}`,
                  supplier_id: suppliers[0]?.id || '',
                  expected_date: '',
                  notes: '',
                  items: [{ product_id: products[0]?.id || '', ordered_qty: 10, unit_cost: 0 }],
                });
                setPoModalOpen(true);
              }}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Create Purchase Order
            </AdminButton>
          )
        }
      />

      <div className="mb-4 flex gap-2">
        <AdminButton
          variant={tab === 'suppliers' ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setTab('suppliers')}
        >
          Suppliers
        </AdminButton>
        <AdminButton
          variant={tab === 'purchase_orders' ? 'primary' : 'secondary'}
          size="sm"
          onClick={() => setTab('purchase_orders')}
        >
          Purchase Orders &amp; Receiving
        </AdminButton>
      </div>

      {tab === 'suppliers' ? (
        <>
          <SearchFilterBar
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Search suppliers by name, GSTIN, contact..."
          >
            <SelectInput
              aria-label="Filter supplier status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-auto min-w-[140px]"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </SelectInput>
          </SearchFilterBar>
          <ErrorAlert message={isError ? error?.message : ''} onRetry={refetch} />
          {isLoading ? (
            <LoadingState label="Loading suppliers..." />
          ) : (
            <DataTable
              columns={supplierColumns}
              rows={suppliers}
              emptyState={
                <EmptyState
                  icon={Truck}
                  title="No suppliers recorded"
                  description="Add beauty distributors or brand suppliers you purchase inventory from."
                />
              }
            />
          )}
        </>
      ) : loadingPos ? (
        <LoadingState label="Loading purchase orders..." />
      ) : (
        <DataTable
          columns={poColumns}
          rows={purchaseOrders}
          emptyState={
            <EmptyState
              icon={PackageCheck}
              title="No purchase orders yet"
              description="Create a purchase order to track incoming stock from a supplier."
            />
          }
        />
      )}

      {/* Create / Edit Supplier Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Supplier: ${editing.name}` : 'Add Supplier'}
        size="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!form.name.trim()) {
              toast.error('Validation error', 'Supplier name is required.');
              return;
            }
            saveMutation.mutate({ payload: form, id: editing?.id || null });
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Supplier Name" required>
              <TextInput
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Supplier Code">
              <TextInput
                placeholder="SUP-01"
                value={form.code}
                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
              />
            </FormField>
            <FormField label="GSTIN (15 chars)">
              <TextInput
                placeholder="27AAAAA0000A1Z5"
                value={form.gstin}
                onChange={(e) => setForm((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))}
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Contact Person">
              <TextInput
                value={form.contact_person}
                onChange={(e) => setForm((p) => ({ ...p, contact_person: e.target.value }))}
              />
            </FormField>
            <FormField label="Phone">
              <TextInput
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              />
            </FormField>
            <FormField label="Email">
              <TextInput
                type="email"
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              />
            </FormField>
          </div>

          <FormField label="Address">
            <TextInput
              value={form.address}
              onChange={(e) => setForm((p) => ({ ...p, address: e.target.value }))}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="City">
              <TextInput
                value={form.city}
                onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
              />
            </FormField>
            <FormField label="State">
              <TextInput
                value={form.state}
                onChange={(e) => setForm((p) => ({ ...p, state: e.target.value }))}
              />
            </FormField>
            <FormField label="Pincode">
              <TextInput
                value={form.pincode}
                onChange={(e) => setForm((p) => ({ ...p, pincode: e.target.value }))}
              />
            </FormField>
          </div>

          <FormField label="Notes">
            <TextareaInput
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
            />
          </FormField>

          <ToggleCheckbox
            label="Active Supplier"
            checked={form.is_active}
            onChange={(v) => setForm((p) => ({ ...p, is_active: v }))}
          />

          <div className="flex justify-end gap-2.5 border-t border-[var(--color-sand)] pt-4">
            <AdminButton variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </AdminButton>
            <AdminButton type="submit" isLoading={saveMutation.isPending}>
              {editing ? 'Save Supplier' : 'Create Supplier'}
            </AdminButton>
          </div>
        </form>
      </Modal>

      {/* Supplier-Product Links Modal */}
      <Modal
        isOpen={Boolean(linkSupplier)}
        onClose={() => setLinkSupplier(null)}
        title={`Supplied Products: ${linkSupplier?.name || ''}`}
        size="lg"
      >
        <div className="space-y-4">
          {supplierProducts.length > 0 ? (
            <div className="overflow-x-auto rounded border border-[var(--color-sand)]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--color-cream)] uppercase">
                  <tr>
                    <th className="px-3 py-2">Product</th>
                    <th className="px-3 py-2">Supplier SKU</th>
                    <th className="px-3 py-2">Cost Price</th>
                    <th className="px-3 py-2">MOQ</th>
                    <th className="px-3 py-2 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-sand)]">
                  {supplierProducts.map((sp) => (
                    <tr key={sp.id}>
                      <td className="px-3 py-2 font-medium">{sp.product?.name}</td>
                      <td className="px-3 py-2">{sp.supplier_sku || '—'}</td>
                      <td className="px-3 py-2">{sp.cost_price !== null ? formatInr(sp.cost_price) : '—'}</td>
                      <td className="px-3 py-2">{sp.min_order_qty}</td>
                      <td className="px-3 py-2 text-right">
                        <AdminButton
                          variant="ghost"
                          size="sm"
                          onClick={async () => {
                            await supplierService.unlinkSupplierProduct(sp.id);
                            refetchLinks();
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-[var(--color-error)]" aria-hidden="true" />
                        </AdminButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-[var(--color-muted)]">No products linked to this supplier yet.</p>
          )}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!linkForm.product_id) return;
              try {
                await supplierService.linkSupplierProduct({
                  supplier_id: linkSupplier.id,
                  ...linkForm,
                });
                refetchLinks();
                setLinkForm({
                  product_id: '',
                  supplier_sku: '',
                  cost_price: '',
                  min_order_qty: '1',
                  lead_time_days: '',
                  is_preferred: false,
                });
                toast.success('Product linked to supplier');
              } catch (err) {
                toast.error('Link failed', err.message);
              }
            }}
            className="grid gap-3 rounded border border-[var(--color-sand)] bg-[var(--color-ivory)] p-3.5 sm:grid-cols-4"
          >
            <FormField label="Product" required>
              <SelectInput
                value={linkForm.product_id}
                onChange={(e) => setLinkForm((p) => ({ ...p, product_id: e.target.value }))}
                required
              >
                <option value="">Choose...</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </SelectInput>
            </FormField>
            <FormField label="Supplier SKU">
              <TextInput
                value={linkForm.supplier_sku}
                onChange={(e) => setLinkForm((p) => ({ ...p, supplier_sku: e.target.value }))}
              />
            </FormField>
            <FormField label="Cost Price (INR)">
              <TextInput
                type="number"
                step="0.01"
                value={linkForm.cost_price}
                onChange={(e) => setLinkForm((p) => ({ ...p, cost_price: e.target.value }))}
              />
            </FormField>
            <div className="flex items-end">
              <AdminButton type="submit" size="sm" className="w-full">
                Link Product
              </AdminButton>
            </div>
          </form>
        </div>
      </Modal>

      {/* Create Purchase Order Modal */}
      <Modal
        isOpen={poModalOpen}
        onClose={() => setPoModalOpen(false)}
        title="Create Purchase Order"
        size="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createPoMutation.mutate(poForm);
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="PO Number" required>
              <TextInput
                value={poForm.po_number}
                onChange={(e) => setPoForm((p) => ({ ...p, po_number: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Supplier" required>
              <SelectInput
                value={poForm.supplier_id}
                onChange={(e) => setPoForm((p) => ({ ...p, supplier_id: e.target.value }))}
                required
              >
                <option value="">Select supplier...</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </SelectInput>
            </FormField>
            <FormField label="Expected Date">
              <TextInput
                type="date"
                value={poForm.expected_date}
                onChange={(e) => setPoForm((p) => ({ ...p, expected_date: e.target.value }))}
              />
            </FormField>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase">Line Items</span>
              <AdminButton
                variant="secondary"
                size="sm"
                onClick={() =>
                  setPoForm((p) => ({
                    ...p,
                    items: [...p.items, { product_id: products[0]?.id || '', ordered_qty: 1, unit_cost: 0 }],
                  }))
                }
              >
                + Add Line
              </AdminButton>
            </div>
            {poForm.items.map((item, idx) => (
              <div key={idx} className="grid gap-2 sm:grid-cols-4">
                <SelectInput
                  value={item.product_id}
                  onChange={(e) => {
                    const next = [...poForm.items];
                    next[idx].product_id = e.target.value;
                    setPoForm((p) => ({ ...p, items: next }));
                  }}
                >
                  <option value="">Select product...</option>
                  {products.map((pr) => (
                    <option key={pr.id} value={pr.id}>
                      {pr.name}
                    </option>
                  ))}
                </SelectInput>
                <TextInput
                  type="number"
                  min="1"
                  placeholder="Qty"
                  value={item.ordered_qty}
                  onChange={(e) => {
                    const next = [...poForm.items];
                    next[idx].ordered_qty = e.target.value;
                    setPoForm((p) => ({ ...p, items: next }));
                  }}
                />
                <TextInput
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Unit Cost"
                  value={item.unit_cost}
                  onChange={(e) => {
                    const next = [...poForm.items];
                    next[idx].unit_cost = e.target.value;
                    setPoForm((p) => ({ ...p, items: next }));
                  }}
                />
                <AdminButton
                  variant="ghost"
                  size="sm"
                  disabled={poForm.items.length <= 1}
                  onClick={() =>
                    setPoForm((p) => ({ ...p, items: p.items.filter((_, i) => i !== idx) }))
                  }
                >
                  Remove
                </AdminButton>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2.5 border-t border-[var(--color-sand)] pt-4">
            <AdminButton variant="secondary" onClick={() => setPoModalOpen(false)}>
              Cancel
            </AdminButton>
            <AdminButton type="submit" isLoading={createPoMutation.isPending}>
              Create Purchase Order
            </AdminButton>
          </div>
        </form>
      </Modal>

      {/* Receive Purchase Order Modal */}
      <Modal
        isOpen={Boolean(receivePoTarget)}
        onClose={() => setReceivePoTarget(null)}
        title={`Receive Stock: ${receivePoTarget?.po_number || ''}`}
      >
        <div className="space-y-4">
          {(receivePoTarget?.items || []).map((item) => {
            const remaining = Math.max(0, item.ordered_qty - item.received_qty);
            return (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded border border-[var(--color-sand)] p-3 text-sm"
              >
                <div>
                  <p className="font-medium">{item.product?.name}</p>
                  <p className="text-xs text-[var(--color-muted)]">
                    Ordered: {item.ordered_qty} &bull; Received: {item.received_qty} &bull; Remaining:{' '}
                    {remaining}
                  </p>
                </div>
                <TextInput
                  type="number"
                  min="0"
                  max={remaining}
                  value={receiveQuantities[item.id] ?? 0}
                  onChange={(e) =>
                    setReceiveQuantities((p) => ({ ...p, [item.id]: Number(e.target.value) }))
                  }
                  className="w-24"
                />
              </div>
            );
          })}
          <div className="flex justify-end gap-2.5 pt-2">
            <AdminButton variant="secondary" onClick={() => setReceivePoTarget(null)}>
              Cancel
            </AdminButton>
            <AdminButton
              isLoading={receivePoMutation.isPending}
              onClick={() =>
                receivePoMutation.mutate({
                  poId: receivePoTarget.id,
                  items: Object.entries(receiveQuantities).map(([po_item_id, receive_qty]) => ({
                    po_item_id,
                    receive_qty: Number(receive_qty) || 0,
                  })),
                })
              }
            >
              Confirm Stock Receipt
            </AdminButton>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => deleteMutation.mutate(confirmDelete.id)}
        isLoading={deleteMutation.isPending}
        title="Delete Supplier"
        message={`Delete "${confirmDelete?.name}"? Suppliers referenced by products or purchase orders cannot be deleted.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
