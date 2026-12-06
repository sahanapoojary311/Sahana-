import { Navigate, useLocation } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { AdminButton, LoadingState } from '@/components/admin/AdminUI';

/**
 * Guards Admin routes by verifying:
 * 1. Supabase session exists
 * 2. Database-verified active Admin profile & role via get_my_admin_context()
 * 3. Optional granular resource/action permission check
 */
export function ProtectedAdminRoute({ children, resource, action = 'read' }) {
  const { configured, session, isAdmin, loading, authError, can, signOut } = useAdminAuth();
  const location = useLocation();

  if (!configured) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-ivory)] p-6">
        <div className="max-w-md rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-6 text-center">
          <ShieldAlert className="mx-auto h-8 w-8 text-[var(--color-error)]" aria-hidden="true" />
          <h1 className="mt-3 font-[var(--font-serif)] text-2xl font-medium">
            Supabase Configuration Missing
          </h1>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            Configure <code>VITE_SUPABASE_URL</code> and{' '}
            <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> in <code>client/.env</code> before accessing
            the VISTORA Admin Panel.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-ivory)] p-6">
        <div className="w-full max-w-sm">
          <LoadingState label="Verifying administrator session..." />
        </div>
      </div>
    );
  }

  if (!session) {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
  }

  if (!isAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-ivory)] p-6">
        <div className="max-w-lg rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-8 text-center shadow-[var(--shadow-subtle)]">
          <ShieldAlert className="mx-auto h-9 w-9 text-[var(--color-error)]" aria-hidden="true" />
          <h1 className="mt-3 font-[var(--font-serif)] text-2xl font-medium text-[var(--color-ink)]">
            Unauthorized Access
          </h1>
          <p className="mt-2 text-sm text-[var(--color-muted)]">
            {authError ||
              'Your account is signed in, but does not have an active VISTORA Administrator role in PostgreSQL. If you are the project owner, complete the Super Admin bootstrap procedure in database_setup.sql.'}
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <AdminButton variant="secondary" onClick={() => signOut()}>
              Sign Out
            </AdminButton>
          </div>
        </div>
      </div>
    );
  }

  if (resource && !can(resource, action)) {
    return (
      <div className="rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-8 text-center">
        <ShieldAlert className="mx-auto h-8 w-8 text-[var(--color-warning)]" aria-hidden="true" />
        <h2 className="mt-3 font-[var(--font-serif)] text-2xl font-medium text-[var(--color-ink)]">
          Access Restricted
        </h2>
        <p className="mt-1.5 text-sm text-[var(--color-muted)]">
          Your role does not include permission to access <strong>{resource}</strong> ({action}).
        </p>
      </div>
    );
  }

  return children;
}
