import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, MapPin, Plus, Users } from 'lucide-react';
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
import { operationsService } from '@/services/operationsService';
import { formatDate, formatInr } from '@/utils/adminHelpers';

const EMPTY_CUSTOMER = {
  full_name: '',
  email: '',
  phone: '',
  status: 'active',
  notes: '',
};

const EMPTY_ADDRESS = {
  label: 'Home',
  recipient_name: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  pincode: '',
};

export function CustomersPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_CUSTOMER);

  const [detailCustomer, setDetailCustomer] = useState(null);
  const [addrForm, setAddrForm] = useState(EMPTY_ADDRESS);

  const {
    data: customers = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-customers', search, status],
    queryFn: () => operationsService.listCustomers({ search, status }),
  });

  const saveMutation = useMutation({
    mutationFn: ({ payload, id }) => operationsService.saveCustomer(payload, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-customers'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-summary'] });
      toast.success(editing ? 'Customer updated' : 'Customer record created');
      setModalOpen(false);
      setEditing(null);
    },
    onError: (err) => toast.error('Unable to save customer', err.message),
  });

  const addAddressMutation = useMutation({
    mutationFn: ({ customerId, payload }) => operationsService.saveCustomerAddress(customerId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-customers'] });
      setAddrForm(EMPTY_ADDRESS);
      setDetailCustomer(null);
      toast.success('Address added');
    },
    onError: (err) => toast.error('Address error', err.message),
  });

  const columns = [
    {
      key: 'full_name',
      header: 'Customer',
      render: (row) => (
        <div>
          <p className="font-medium text-[var(--color-ink)]">{row.full_name}</p>
          <p className="text-xs text-[var(--color-muted)]">{row.email}</p>
        </div>
      ),
    },
    { key: 'phone', header: 'Phone', render: (row) => row.phone || '—' },
    {
      key: 'orders',
      header: 'Orders',
      render: (row) => `${row.orders?.length || 0} orders`,
    },
    {
      key: 'addresses',
      header: 'Addresses',
      render: (row) => `${row.addresses?.length || 0} saved`,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <StatusBadge
          label={row.status}
          tone={row.status === 'active' ? 'success' : row.status === 'blocked' ? 'error' : 'neutral'}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="inline-flex gap-1.5">
          <AdminButton variant="secondary" size="sm" onClick={() => setDetailCustomer(row)}>
            <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
            Addresses / Orders
          </AdminButton>
          <AdminButton
            variant="secondary"
            size="sm"
            onClick={() => {
              setEditing(row);
              setForm({
                full_name: row.full_name || '',
                email: row.email || '',
                phone: row.phone || '',
                status: row.status || 'active',
                notes: row.notes || '',
              });
              setModalOpen(true);
            }}
          >
            <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </AdminButton>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Sales & Customers"
        title="Customer Management"
        description="Permission-protected customer profiles, saved Indian addresses, and linked order history."
        actions={
          <AdminButton
            variant="primary"
            onClick={() => {
              setEditing(null);
              setForm(EMPTY_CUSTOMER);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Customer Record
          </AdminButton>
        }
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search customers by name, email, or phone..."
      >
        <SelectInput
          aria-label="Filter customer status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="w-auto min-w-[140px]"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="blocked">Blocked</option>
        </SelectInput>
      </SearchFilterBar>

      <ErrorAlert message={isError ? error?.message : ''} onRetry={refetch} />

      {isLoading ? (
        <LoadingState label="Loading customer profiles..." />
      ) : (
        <DataTable
          columns={columns}
          rows={customers}
          emptyState={
            <EmptyState
              icon={Users}
              title="No customer records yet"
              description="Customer records will populate once customers register or are added by an authorized admin."
            />
          }
        />
      )}

      {/* Create / Edit Customer */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Customer: ${editing.full_name}` : 'Add Customer Profile'}
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate({ payload: form, id: editing?.id || null });
          }}
          className="space-y-4"
        >
          <FormField label="Full Name" required>
            <TextInput
              value={form.full_name}
              onChange={(e) => setForm((p) => ({ ...p, full_name: e.target.value }))}
              required
            />
          </FormField>
          <FormField label="Email" required>
            <TextInput
              type="email"
              value={form.email}
              onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
              required
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Phone">
              <TextInput
                value={form.phone}
                onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              />
            </FormField>
            <FormField label="Status">
              <SelectInput
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="blocked">Blocked</option>
              </SelectInput>
            </FormField>
          </div>
          <FormField label="Admin Notes">
            <TextareaInput
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
            />
          </FormField>
          <div className="flex justify-end gap-2">
            <AdminButton variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </AdminButton>
            <AdminButton type="submit" isLoading={saveMutation.isPending}>
              Save Customer
            </AdminButton>
          </div>
        </form>
      </Modal>

      {/* Addresses & Order History Modal */}
      <Modal
        isOpen={Boolean(detailCustomer)}
        onClose={() => setDetailCustomer(null)}
        title={`Customer Details: ${detailCustomer?.full_name || ''}`}
        size="lg"
      >
        {detailCustomer ? (
          <div className="space-y-5 text-sm">
            <div>
              <h3 className="mb-2 font-[var(--font-serif)] text-base font-medium">Saved Addresses</h3>
              {detailCustomer.addresses?.length > 0 ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {detailCustomer.addresses.map((addr) => (
                    <div
                      key={addr.id}
                      className="rounded border border-[var(--color-sand)] bg-[var(--color-ivory)] p-3 text-xs"
                    >
                      <p className="font-semibold">
                        {addr.label} — {addr.recipient_name}
                      </p>
                      <p className="mt-1">
                        {addr.line1}
                        {addr.line2 ? `, ${addr.line2}` : ''}
                      </p>
                      <p>
                        {addr.city}, {addr.state} — {addr.pincode}
                      </p>
                      <p className="mt-1 text-[var(--color-muted)]">Phone: {addr.phone}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--color-muted)]">No addresses saved.</p>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addAddressMutation.mutate({ customerId: detailCustomer.id, payload: addrForm });
                }}
                className="mt-4 grid gap-3 rounded border border-[var(--color-sand)] p-3.5 sm:grid-cols-3"
              >
                <FormField label="Recipient Name" required>
                  <TextInput
                    value={addrForm.recipient_name}
                    onChange={(e) => setAddrForm((p) => ({ ...p, recipient_name: e.target.value }))}
                    required
                  />
                </FormField>
                <FormField label="Phone" required>
                  <TextInput
                    value={addrForm.phone}
                    onChange={(e) => setAddrForm((p) => ({ ...p, phone: e.target.value }))}
                    required
                  />
                </FormField>
                <FormField label="Label">
                  <TextInput
                    value={addrForm.label}
                    onChange={(e) => setAddrForm((p) => ({ ...p, label: e.target.value }))}
                  />
                </FormField>
                <FormField label="Address Line 1" required>
                  <TextInput
                    value={addrForm.line1}
                    onChange={(e) => setAddrForm((p) => ({ ...p, line1: e.target.value }))}
                    required
                  />
                </FormField>
                <FormField label="City" required>
                  <TextInput
                    value={addrForm.city}
                    onChange={(e) => setAddrForm((p) => ({ ...p, city: e.target.value }))}
                    required
                  />
                </FormField>
                <FormField label="State" required>
                  <TextInput
                    value={addrForm.state}
                    onChange={(e) => setAddrForm((p) => ({ ...p, state: e.target.value }))}
                    required
                  />
                </FormField>
                <FormField label="6-Digit Pincode" required>
                  <TextInput
                    value={addrForm.pincode}
                    onChange={(e) => setAddrForm((p) => ({ ...p, pincode: e.target.value }))}
                    required
                  />
                </FormField>
                <div className="flex items-end">
                  <AdminButton type="submit" size="sm" isLoading={addAddressMutation.isPending}>
                    + Add Address
                  </AdminButton>
                </div>
              </form>
            </div>

            <div>
              <h3 className="mb-2 font-[var(--font-serif)] text-base font-medium">Order History</h3>
              {detailCustomer.orders?.length > 0 ? (
                <ul className="divide-y divide-[var(--color-sand)] rounded border border-[var(--color-sand)] text-xs">
                  {detailCustomer.orders.map((ord) => (
                    <li key={ord.id} className="flex items-center justify-between px-3 py-2">
                      <span>
                        <strong>{ord.order_number}</strong> &bull; {formatDate(ord.ordered_at)}
                      </span>
                      <span>
                        {formatInr(ord.final_amount)} ({ord.order_status})
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-xs text-[var(--color-muted)]">No orders linked to this customer yet.</p>
              )}
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
