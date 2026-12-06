import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Award,
  Boxes,
  FolderTree,
  Package,
  ShoppingBag,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import {
  AdminButton,
  AdminCard,
  EmptyState,
  ErrorAlert,
  LoadingState,
  PageHeader,
  StatCard,
  StatusBadge,
} from '@/components/admin/AdminUI';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { dashboardService } from '@/services/dashboardService';
import { formatDateTime, formatInr, formatNumber } from '@/utils/adminHelpers';

export function AdminDashboardPage() {
  const { profile, roles, authReady } = useAdminAuth();

  const {
    data: summary,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-dashboard-summary'],
    queryFn: () => dashboardService.getSummary(),
    enabled: authReady,
    retry: false,
  });

  const { data: lowStock = [] } = useQuery({
    queryKey: ['admin-dashboard-low-stock'],
    queryFn: () => dashboardService.getLowStockItems(6),
    enabled: authReady,
    retry: false,
  });

  const { data: recentActivity = [] } = useQuery({
    queryKey: ['admin-dashboard-activity'],
    queryFn: () => dashboardService.getRecentActivity(6),
    enabled: authReady,
    retry: false,
  });

  if (isLoading) {
    return <LoadingState label="Loading VISTORA store metrics..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Executive Overview"
        title={`Welcome, ${profile?.full_name || 'Administrator'}`}
        description={`Real-time database summary for VISTORA • Active role: ${roles.join(', ') || 'admin'}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Link to="/admin/products">
              <AdminButton variant="primary" size="sm">
                Manage Products
              </AdminButton>
            </Link>
            <Link to="/admin/inventory">
              <AdminButton variant="secondary" size="sm">
                Stock Adjustments
              </AdminButton>
            </Link>
          </div>
        }
      />

      <ErrorAlert message={isError ? error?.message : ''} onRetry={refetch} />

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Products"
          value={formatNumber(summary?.total_products ?? 0)}
          hint={`${formatNumber(summary?.active_products ?? 0)} active • ${formatNumber(
            summary?.inactive_products ?? 0
          )} inactive`}
          icon={Package}
        />
        <StatCard
          label="Brands & Categories"
          value={`${formatNumber(summary?.total_brands ?? 0)} / ${formatNumber(
            summary?.total_categories ?? 0
          )}`}
          hint="Brands / Categories & Subcategories"
          icon={FolderTree}
        />
        <StatCard
          label="Total Customers"
          value={formatNumber(summary?.total_customers ?? 0)}
          hint="Registered & managed customer records"
          icon={Users}
        />
        <StatCard
          label="Paid Sales Revenue"
          value={formatInr(summary?.total_sales ?? 0)}
          hint={
            Number(summary?.total_orders ?? 0) === 0
              ? 'No orders recorded yet'
              : `${formatNumber(summary?.total_orders ?? 0)} total orders`
          }
          icon={TrendingUp}
          tone="success"
        />
      </div>

      {/* Order & Inventory KPI Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total Orders"
          value={formatNumber(summary?.total_orders ?? 0)}
          hint={`${formatNumber(summary?.pending_orders ?? 0)} pending • ${formatNumber(
            summary?.completed_orders ?? 0
          )} delivered`}
          icon={ShoppingBag}
        />
        <StatCard
          label="Cancelled Orders"
          value={formatNumber(summary?.cancelled_orders ?? 0)}
          hint="Historical cancelled order count"
          icon={XCircle}
          tone={Number(summary?.cancelled_orders ?? 0) > 0 ? 'warning' : 'neutral'}
        />
        <StatCard
          label="Total Inventory Units"
          value={formatNumber(summary?.total_inventory_quantity ?? 0)}
          hint="Across all active products & variants"
          icon={Boxes}
        />
        <StatCard
          label="Stock Alerts"
          value={`${formatNumber(summary?.low_stock_count ?? 0)} Low / ${formatNumber(
            summary?.out_of_stock_count ?? 0
          )} Out`}
          hint="Products at or below threshold"
          icon={AlertTriangle}
          tone={
            Number(summary?.out_of_stock_count ?? 0) > 0
              ? 'error'
              : Number(summary?.low_stock_count ?? 0) > 0
                ? 'warning'
                : 'success'
          }
        />
      </div>

      {/* Lower Split: Low Stock + Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <AdminCard
          title="Low & Out-of-Stock Products"
          description="Items requiring replenishment attention"
          actions={
            <Link to="/admin/inventory">
              <AdminButton variant="secondary" size="sm">
                View Inventory
              </AdminButton>
            </Link>
          }
        >
          {lowStock.length === 0 ? (
            <EmptyState
              icon={Boxes}
              title="No low-stock alerts"
              description="Inventory alerts will appear here once products are stocked and fall to or below their threshold."
            />
          ) : (
            <ul className="divide-y divide-[var(--color-sand)]/70">
              {lowStock.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[var(--color-ink)]">
                      {item.product?.name || 'Unnamed Product'}
                    </p>
                    <p className="text-xs text-[var(--color-muted)]">
                      {item.variant ? `${item.variant.variant_label} • ` : ''}
                      SKU: {item.variant?.sku || item.product?.sku}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <StatusBadge
                      label={item.stock_quantity === 0 ? 'Out of Stock' : `${item.stock_quantity} left`}
                      tone={item.stock_quantity === 0 ? 'error' : 'warning'}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>

        <AdminCard
          title="Recent Admin Activity"
          description="Latest audited administrative operations"
          actions={
            <Link to="/admin/activity-logs">
              <AdminButton variant="secondary" size="sm">
                Full Audit Log
              </AdminButton>
            </Link>
          }
        >
          {recentActivity.length === 0 ? (
            <EmptyState
              icon={Award}
              title="No activity logged yet"
              description="Administrative actions such as product updates, stock changes, and settings edits will be recorded here."
            />
          ) : (
            <ul className="divide-y divide-[var(--color-sand)]/70">
              {recentActivity.map((log) => (
                <li key={log.id} className="py-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-[var(--color-ink)]">
                      {log.summary || log.action_type}
                    </span>
                    <span className="shrink-0 text-[11px] text-[var(--color-taupe)]">
                      {formatDateTime(log.created_at)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--color-muted)]">
                    {log.actor_email || 'System'} &bull; {log.entity_type}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </AdminCard>
      </div>
    </div>
  );
}
