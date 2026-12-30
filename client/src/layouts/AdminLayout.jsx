import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  Award,
  BadgePercent,
  Bell,
  Boxes,
  CreditCard,
  FolderTree,
  Image,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  ReceiptText,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Tag,
  Truck,
  Users,
  UserCog,
  X,
} from 'lucide-react';
import { VistoraLogo } from '@/components/ui/VistoraLogo';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { requireSupabase, execQuery } from '@/services/supabaseService';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { to: '/admin', end: true, label: 'Dashboard', icon: LayoutDashboard, resource: 'dashboard' },
      { to: '/admin/notifications', label: 'Notifications', icon: Bell, resource: 'notifications' },
    ],
  },
  {
    label: 'Catalogue',
    items: [
      { to: '/admin/products', label: 'Products', icon: Package, resource: 'products' },
      { to: '/admin/brands', label: 'Brands', icon: Award, resource: 'brands' },
      { to: '/admin/categories', label: 'Categories', icon: FolderTree, resource: 'categories' },
      { to: '/admin/pricing', label: 'Pricing & Discounts', icon: Tag, resource: 'pricing' },
    ],
  },
  {
    label: 'Sourcing & Stock',
    items: [
      { to: '/admin/suppliers', label: 'Suppliers & POs', icon: Truck, resource: 'suppliers' },
      { to: '/admin/inventory', label: 'Inventory', icon: Boxes, resource: 'inventory' },
    ],
  },
  {
    label: 'Sales & Customers',
    items: [
      { to: '/admin/orders', label: 'Orders', icon: ShoppingBag, resource: 'orders' },
      { to: '/admin/payments', label: 'Payments', icon: CreditCard, resource: 'payments' },
      { to: '/admin/customers', label: 'Customers', icon: Users, resource: 'customers' },
      { to: '/admin/coupons', label: 'Coupons', icon: BadgePercent, resource: 'coupons' },
    ],
  },
  {
    label: 'Content & Configuration',
    items: [
      { to: '/admin/banners', label: 'Banners', icon: Image, resource: 'banners' },
      { to: '/admin/taxes', label: 'GST & Taxes', icon: ReceiptText, resource: 'taxes' },
      { to: '/admin/settings', label: 'Store & Shipping', icon: Settings, resource: 'settings' },
    ],
  },
  {
    label: 'Security & Audit',
    items: [
      { to: '/admin/roles', label: 'Roles & Permissions', icon: ShieldCheck, resource: 'admins' },
      { to: '/admin/users', label: 'Administrators', icon: UserCog, resource: 'admins' },
      { to: '/admin/activity-logs', label: 'Activity Logs', icon: Activity, resource: 'activity_logs' },
    ],
  },
];

export function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { profile, roles, can, signOut, authReady } = useAdminAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const canReadNotifications = authReady && can('notifications', 'read');

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['admin-unread-notifications-count'],
    queryFn: async () => {
      const supabase = requireSupabase();
      const { count } = await execQuery(
        supabase
          .from('admin_notifications')
          .select('*', { count: 'exact', head: true })
          .eq('is_read', false),
        'Failed to load unread count'
      );
      return count || 0;
    },
    enabled: canReadNotifications,
    staleTime: 30_000,
    retry: false,
  });

  useEffect(() => {
    if (!sidebarOpen) return undefined;
    const handleEsc = (e) => {
      if (e.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [sidebarOpen]);

  const handleLogout = async () => {
    await signOut();
    queryClient.clear();
    navigate('/admin/login', { replace: true });
  };

  const renderNav = (onItemClick) => (
    <nav aria-label="Admin navigation" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {NAV_GROUPS.map((group) => {
        const visibleItems = group.items.filter((item) => can(item.resource, 'read'));
        if (visibleItems.length === 0) return null;

        return (
          <div key={group.label}>
            <p className="mb-1.5 px-3 text-[10px] font-semibold tracking-[0.14em] text-[var(--color-taupe)] uppercase">
              {group.label}
            </p>
            <div className="space-y-0.5">
              {visibleItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={onItemClick}
                    className={({ isActive }) =>
                      `flex min-h-[40px] items-center justify-between gap-2.5 rounded-[var(--radius-md)] px-3 py-2 text-xs font-medium transition-colors ${
                        isActive
                          ? 'bg-[var(--color-blush)] text-[var(--color-rose-gold-dark)]'
                          : 'text-[var(--color-ink)] hover:bg-[var(--color-cream)]'
                      }`
                    }
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    {item.to === '/admin/notifications' && unreadCount > 0 ? (
                      <span className="inline-flex min-w-[20px] items-center justify-center rounded-full bg-[var(--color-rose-gold-dark)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--color-white)]">
                        {unreadCount}
                      </span>
                    ) : null}
                  </NavLink>
                );
              })}
            </div>
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-[var(--color-ivory)] text-[var(--color-ink)]">
      <a href="#admin-main-content" className="skip-link">
        Skip to admin content
      </a>

      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-[var(--color-sand)] bg-[var(--color-paper)] lg:flex">
        <div className="flex h-16 items-center justify-between border-b border-[var(--color-sand)] px-5">
          <Link to="/admin" aria-label="VISTORA Admin Home">
            <VistoraLogo variant="wordmark" showTagline={false} />
          </Link>
          <span className="rounded-[var(--radius-sm)] bg-[var(--color-cream)] px-2 py-0.5 text-[10px] font-semibold tracking-[0.08em] text-[var(--color-rose-gold-dark)] uppercase">
            Admin
          </span>
        </div>
        {renderNav()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {sidebarOpen ? (
        <div role="dialog" aria-modal="true" aria-label="Admin menu" className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[var(--color-ink)]/45"
            onClick={() => setSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col bg-[var(--color-paper)] shadow-[var(--shadow-drawer)]">
            <div className="flex h-16 items-center justify-between border-b border-[var(--color-sand)] px-4">
              <VistoraLogo variant="wordmark" showTagline={false} />
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close admin menu"
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-ink)]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            {renderNav(() => setSidebarOpen(false))}
          </aside>
        </div>
      ) : null}

      {/* Main Content Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-[var(--color-sand)] bg-[var(--color-paper)]/95 px-4 backdrop-blur-[2px] sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open admin menu"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-ink)] lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="hidden sm:block">
              <p className="text-xs font-medium text-[var(--color-muted)]">
                VISTORA Operations Console &bull; INR (₹)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/admin/notifications"
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-ivory)] text-[var(--color-ink)] hover:bg-[var(--color-cream)]"
            >
              <Bell className="h-4 w-4" aria-hidden="true" />
              {unreadCount > 0 ? (
                <span className="absolute -top-1 -right-1 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[var(--color-rose-gold-dark)] px-1 text-[10px] font-bold text-[var(--color-white)]">
                  {unreadCount}
                </span>
              ) : null}
            </Link>

            <div className="hidden text-right sm:block">
              <p className="text-xs font-semibold text-[var(--color-ink)]">
                {profile?.full_name || profile?.email || 'Administrator'}
              </p>
              <p className="text-[11px] tracking-[0.04em] text-[var(--color-taupe)] uppercase">
                {roles.join(', ') || 'admin'}
              </p>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-ivory)] px-3 text-xs font-medium text-[var(--color-ink)] transition-colors hover:border-[var(--color-rose-gold)] hover:bg-[var(--color-cream)] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>
        </header>

        <main id="admin-main-content" className="flex-1 p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-[1320px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
