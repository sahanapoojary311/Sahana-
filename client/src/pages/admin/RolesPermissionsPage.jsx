import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck } from 'lucide-react';
import {
  AdminCard,
  ErrorAlert,
  LoadingState,
  PageHeader,
  SelectInput,
  StatusBadge,
} from '@/components/admin/AdminUI';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { useToast } from '@/contexts/ToastContext';
import { operationsService } from '@/services/operationsService';

export function RolesPermissionsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { isSuperAdmin } = useAdminAuth();
  const [selectedRoleId, setSelectedRoleId] = useState('');

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-roles-permissions'],
    queryFn: () => operationsService.listRolesAndPermissions(),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ roleId, permissionId, assigned }) =>
      operationsService.toggleRolePermission(roleId, permissionId, assigned),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-roles-permissions'] });
      toast.success('Permission updated');
    },
    onError: (err) => toast.error('Permission change failed', err.message),
  });

  const roles = data?.roles || [];
  const permissions = data?.permissions || [];
  const rolePermissions = data?.rolePermissions || [];

  const activeRole = useMemo(
    () => roles.find((r) => r.id === selectedRoleId) || roles[0] || null,
    [roles, selectedRoleId]
  );

  const assignedSet = useMemo(() => {
    const set = new Set();
    if (!activeRole) return set;
    for (const rp of rolePermissions) {
      if (rp.role_id === activeRole.id) set.add(rp.permission_id);
    }
    return set;
  }, [activeRole, rolePermissions]);

  const groupedPermissions = useMemo(() => {
    const groups = new Map();
    for (const perm of permissions) {
      if (!groups.has(perm.resource)) groups.set(perm.resource, []);
      groups.get(perm.resource).push(perm);
    }
    return Array.from(groups.entries());
  }, [permissions]);

  if (isLoading) return <LoadingState label="Loading RBAC matrix..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Security & Audit"
        title="Roles & Permissions Matrix"
        description="Configure role-based permissions for Super Admin, Admin, and future Staff roles (enforced by PostgreSQL RLS)."
      />

      <ErrorAlert message={isError ? error?.message : ''} onRetry={refetch} />

      <AdminCard
        title="Select Role to Inspect / Configure"
        description="Super Admin always retains full access. Other roles can be customized by Super Admin."
      >
        <div className="flex flex-wrap items-center gap-4">
          <SelectInput
            aria-label="Select role"
            value={activeRole?.id || ''}
            onChange={(e) => setSelectedRoleId(e.target.value)}
            className="max-w-sm"
          >
            {roles.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.slug})
              </option>
            ))}
          </SelectInput>
          {activeRole ? (
            <div className="flex items-center gap-2 text-xs text-[var(--color-muted)]">
              <ShieldCheck className="h-4 w-4 text-[var(--color-rose-gold-dark)]" aria-hidden="true" />
              <span>{activeRole.description}</span>
            </div>
          ) : null}
        </div>
      </AdminCard>

      {activeRole ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {groupedPermissions.map(([resource, perms]) => (
            <AdminCard key={resource} title={resource.replace(/_/g, ' ').toUpperCase()}>
              <div className="space-y-2">
                {perms.map((perm) => {
                  const isSuper = activeRole.slug === 'super_admin';
                  const checked = isSuper || assignedSet.has(perm.id);
                  return (
                    <label
                      key={perm.id}
                      className="flex cursor-pointer items-center justify-between gap-2 rounded border border-[var(--color-sand)]/70 px-3 py-2 text-xs hover:bg-[var(--color-ivory)]"
                    >
                      <span className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={isSuper || !isSuperAdmin || toggleMutation.isPending}
                          onChange={() =>
                            toggleMutation.mutate({
                              roleId: activeRole.id,
                              permissionId: perm.id,
                              assigned: checked,
                            })
                          }
                          className="accent-[var(--color-rose-gold-dark)]"
                        />
                        <span className="font-medium capitalize">{perm.action}</span>
                      </span>
                      <StatusBadge label={checked ? 'Allowed' : 'Denied'} tone={checked ? 'success' : 'neutral'} />
                    </label>
                  );
                })}
              </div>
            </AdminCard>
          ))}
        </div>
      ) : null}
    </div>
  );
}
