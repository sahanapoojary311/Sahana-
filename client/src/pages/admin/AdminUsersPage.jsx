import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Shield, UserCog } from 'lucide-react';
import {
  AdminButton,
  AdminCard,
  DataTable,
  EmptyState,
  ErrorAlert,
  FormField,
  LoadingState,
  Modal,
  PageHeader,
  SelectInput,
  StatusBadge,
} from '@/components/admin/AdminUI';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { useToast } from '@/contexts/ToastContext';
import { operationsService } from '@/services/operationsService';

export function AdminUsersPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { isSuperAdmin, user } = useAdminAuth();

  const [roleModalUser, setRoleModalUser] = useState(null);
  const [selectedRoleSlug, setSelectedRoleSlug] = useState('admin');
  const [selectedAccountType, setSelectedAccountType] = useState('admin');

  const {
    data: users = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-users-list'],
    queryFn: () => operationsService.listAdminAndStaffUsers(),
  });

  const { data: rbac } = useQuery({
    queryKey: ['admin-roles-lookup'],
    queryFn: () => operationsService.listRolesAndPermissions(),
  });

  const assignMutation = useMutation({
    mutationFn: ({ userId, roleSlug, accountType }) =>
      operationsService.assignRoleToUser(userId, roleSlug, accountType),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users-list'] });
      toast.success('Role assigned');
      setRoleModalUser(null);
    },
    onError: (err) => toast.error('Role assignment failed', err.message),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: ({ userId, isActive }) => operationsService.toggleUserActive(userId, isActive),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-users-list'] });
      toast.success('Account status updated');
    },
    onError: (err) => toast.error('Update failed', err.message),
  });

  const columns = [
    {
      key: 'email',
      header: 'Administrator / Staff Profile',
      render: (row) => (
        <div>
          <p className="font-medium text-[var(--color-ink)]">{row.full_name || 'Unnamed User'}</p>
          <p className="text-xs text-[var(--color-muted)]">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'account_type',
      header: 'Account Type',
      render: (row) => <StatusBadge label={row.account_type} tone="blush" />,
    },
    {
      key: 'roles',
      header: 'Assigned Roles',
      render: (row) => (
        <div className="flex flex-wrap gap-1">
          {(row.user_roles || [])
            .filter((ur) => ur.is_active && ur.role)
            .map((ur) => (
              <StatusBadge key={ur.id} label={ur.role.name} tone="info" />
            ))}
        </div>
      ),
    },
    {
      key: 'is_active',
      header: 'Status',
      render: (row) => (
        <StatusBadge label={row.is_active ? 'Active' : 'Disabled'} tone={row.is_active ? 'success' : 'error'} />
      ),
    },
    {
      key: 'actions',
      header: 'Manage',
      align: 'right',
      render: (row) =>
        isSuperAdmin ? (
          <div className="inline-flex gap-1.5">
            <AdminButton
              variant="secondary"
              size="sm"
              onClick={() => {
                setRoleModalUser(row);
                setSelectedAccountType(row.account_type || 'admin');
                setSelectedRoleSlug('admin');
              }}
            >
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              Assign Role
            </AdminButton>
            {row.id !== user?.id ? (
              <AdminButton
                variant="ghost"
                size="sm"
                onClick={() =>
                  toggleActiveMutation.mutate({ userId: row.id, isActive: !row.is_active })
                }
              >
                {row.is_active ? 'Disable' : 'Enable'}
              </AdminButton>
            ) : null}
          </div>
        ) : (
          <span className="text-xs text-[var(--color-taupe)]">Super Admin only</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Security & Audit"
        title="Administrator Accounts"
        description="Manage administrator profiles and role assignments. Passwords and Auth users are managed securely in Supabase Authentication."
      />

      <AdminCard
        title="Adding a New Administrator (Owner-Controlled Procedure)"
        description="Frontend code never uses Supabase service-role credentials or creates fake auth users."
      >
        <ol className="list-inside list-decimal space-y-1 text-xs text-[var(--color-muted)]">
          <li>Create the new user in <strong>Supabase Dashboard &rarr; Authentication &rarr; Users</strong>.</li>
          <li>The <code>on_auth_user_created</code> trigger automatically creates a non-privileged profile row.</li>
          <li>
            As Super Admin, promote and assign their role via the SQL bootstrap block in{' '}
            <code>database_setup.sql</code> or <code>assign_user_role()</code>.
          </li>
        </ol>
      </AdminCard>

      <ErrorAlert message={isError ? error?.message : ''} onRetry={refetch} />

      {isLoading ? (
        <LoadingState label="Loading administrator profiles..." />
      ) : (
        <DataTable
          columns={columns}
          rows={users}
          emptyState={
            <EmptyState
              icon={UserCog}
              title="No administrator records visible"
              description="Ensure you have completed the Super Admin bootstrap in database_setup.sql."
            />
          }
        />
      )}

      <Modal
        isOpen={Boolean(roleModalUser)}
        onClose={() => setRoleModalUser(null)}
        title={`Assign Role: ${roleModalUser?.email || ''}`}
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            assignMutation.mutate({
              userId: roleModalUser.id,
              roleSlug: selectedRoleSlug,
              accountType: selectedAccountType,
            });
          }}
          className="space-y-4"
        >
          <FormField label="Account Type">
            <SelectInput
              value={selectedAccountType}
              onChange={(e) => setSelectedAccountType(e.target.value)}
            >
              <option value="admin">Admin</option>
              <option value="staff">Staff (Future Staff Portal)</option>
              <option value="customer">Customer (Demote)</option>
            </SelectInput>
          </FormField>
          <FormField label="Role">
            <SelectInput
              value={selectedRoleSlug}
              onChange={(e) => setSelectedRoleSlug(e.target.value)}
            >
              {(rbac?.roles || []).map((r) => (
                <option key={r.id} value={r.slug}>
                  {r.name} ({r.slug})
                </option>
              ))}
            </SelectInput>
          </FormField>
          <div className="flex justify-end gap-2">
            <AdminButton variant="secondary" onClick={() => setRoleModalUser(null)}>
              Cancel
            </AdminButton>
            <AdminButton type="submit" isLoading={assignMutation.isPending}>
              Assign Role
            </AdminButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
