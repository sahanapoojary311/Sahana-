import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Activity, Download } from 'lucide-react';
import {
  AdminButton,
  DataTable,
  EmptyState,
  ErrorAlert,
  LoadingState,
  PageHeader,
  SearchFilterBar,
  SelectInput,
  StatusBadge,
} from '@/components/admin/AdminUI';
import { operationsService } from '@/services/operationsService';
import { exportToCsv, formatDateTime } from '@/utils/adminHelpers';

export function ActivityLogsPage() {
  const [search, setSearch] = useState('');
  const [entityType, setEntityType] = useState('all');

  const {
    data: logs = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-activity-logs', search, entityType],
    queryFn: () => operationsService.listActivityLogs({ search, entityType, limit: 150 }),
  });

  const columns = [
    {
      key: 'created_at',
      header: 'Timestamp',
      render: (row) => <span className="text-xs">{formatDateTime(row.created_at)}</span>,
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium">{row.actor_email || 'System'}</p>
          <p className="text-[var(--color-taupe)]">{row.actor_role || '—'}</p>
        </div>
      ),
    },
    {
      key: 'action_type',
      header: 'Action',
      render: (row) => <StatusBadge label={row.action_type.replace(/_/g, ' ')} tone="blush" />,
    },
    {
      key: 'entity',
      header: 'Affected Record',
      render: (row) => (
        <span className="text-xs">
          {row.entity_type} {row.entity_id ? `(${row.entity_id.slice(0, 8)}…)` : ''}
        </span>
      ),
    },
    {
      key: 'summary',
      header: 'Summary',
      render: (row) => <span className="text-xs text-[var(--color-muted)]">{row.summary || '—'}</span>,
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Security & Audit"
        title="Admin Activity Logs"
        description="Immutable audit trail of administrative changes, inventory adjustments, pricing updates, and role assignments."
        actions={
          <AdminButton
            variant="secondary"
            size="sm"
            onClick={() =>
              exportToCsv(
                'vistora-activity-logs.csv',
                logs.map((l) => ({
                  timestamp: l.created_at,
                  actor: l.actor_email,
                  role: l.actor_role,
                  action: l.action_type,
                  entity_type: l.entity_type,
                  entity_id: l.entity_id,
                  summary: l.summary,
                }))
              )
            }
            disabled={logs.length === 0}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </AdminButton>
        }
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by admin email, action, or summary..."
      >
        <SelectInput
          aria-label="Filter entity type"
          value={entityType}
          onChange={(e) => setEntityType(e.target.value)}
          className="w-auto min-w-[160px]"
        >
          <option value="all">All Record Types</option>
          <option value="product">Product</option>
          <option value="brand">Brand</option>
          <option value="category">Category</option>
          <option value="inventory">Inventory</option>
          <option value="supplier">Supplier</option>
          <option value="coupon">Coupon</option>
          <option value="order">Order</option>
          <option value="user_role">Roles &amp; Access</option>
        </SelectInput>
      </SearchFilterBar>

      <ErrorAlert message={isError ? error?.message : ''} onRetry={refetch} />

      {isLoading ? (
        <LoadingState label="Loading activity logs..." />
      ) : (
        <DataTable
          columns={columns}
          rows={logs}
          emptyState={
            <EmptyState
              icon={Activity}
              title="No activity logs yet"
              description="Audit entries are created automatically when administrators perform mutations."
            />
          }
        />
      )}
    </div>
  );
}
