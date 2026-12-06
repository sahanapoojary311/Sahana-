import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Lock } from 'lucide-react';
import { VistoraLogo } from '@/components/ui/VistoraLogo';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import {
  AdminButton,
  ErrorAlert,
  FormField,
  LoadingState,
  TextInput,
} from '@/components/admin/AdminUI';

export function AdminLoginPage() {
  const {
    configured,
    session,
    isAdmin,
    loading,
    authError,
    signIn,
    requestPasswordReset,
  } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [mode, setMode] = useState('login'); // 'login' | 'reset'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [resetSent, setResetSent] = useState(false);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--color-ivory)] p-6">
        <div className="w-full max-w-sm">
          <LoadingState label="Checking active session..." />
        </div>
      </div>
    );
  }

  if (session && isAdmin) {
    const dest = location.state?.from || '/admin';
    return <Navigate to={dest} replace />;
  }

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both your administrator email and password.');
      return;
    }

    setSubmitting(true);
    try {
      await signIn(email, password);
      navigate(location.state?.from || '/admin', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    setResetSent(false);
    if (!email.trim()) {
      setError('Please enter your administrator email address.');
      return;
    }
    setSubmitting(true);
    try {
      await requestPasswordReset(email);
      setResetSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send password reset email.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[var(--color-ivory)] px-4 py-12">
      <div className="w-full max-w-md rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-8 shadow-[var(--shadow-subtle)]">
        <div className="mb-6 flex flex-col items-center text-center">
          <VistoraLogo variant="wordmark" />
          <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[var(--color-blush)] px-3 py-1 text-[11px] font-semibold tracking-[0.08em] text-[var(--color-rose-gold-dark)] uppercase">
            <Lock className="h-3 w-3" aria-hidden="true" />
            Administrator Portal
          </div>
          <h1 className="mt-3 font-[var(--font-serif)] text-2xl font-medium text-[var(--color-ink)]">
            {mode === 'login' ? 'Sign In to Admin Panel' : 'Reset Admin Password'}
          </h1>
          <p className="mt-1 text-xs text-[var(--color-muted)]">
            {mode === 'login'
              ? 'Authorized VISTORA administrators only.'
              : 'Enter your registered administrator email to receive a reset link.'}
          </p>
        </div>

        {!configured ? (
          <ErrorAlert message="Supabase environment variables are missing in client/.env." />
        ) : null}

        <ErrorAlert message={error || authError} />

        {resetSent ? (
          <div
            role="status"
            className="mb-4 rounded-[var(--radius-md)] border border-[var(--color-success)]/30 bg-[var(--color-success-bg)] p-3.5 text-xs text-[var(--color-success)]"
          >
            Password reset link sent if an account exists for <strong>{email}</strong>. Check your
            inbox.
          </div>
        ) : null}

        {mode === 'login' ? (
          <form onSubmit={handleLogin} noValidate className="space-y-4">
            <FormField label="Email Address" htmlFor="admin-email" required>
              <TextInput
                id="admin-email"
                type="email"
                autoComplete="email"
                placeholder="admin@vistora.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </FormField>

            <FormField label="Password" htmlFor="admin-password" required>
              <TextInput
                id="admin-password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </FormField>

            <AdminButton
              type="submit"
              variant="primary"
              className="w-full"
              isLoading={submitting}
              disabled={!configured}
            >
              Sign In
            </AdminButton>

            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={() => {
                  setMode('reset');
                  setError('');
                  setResetSent(false);
                }}
                className="text-xs font-medium text-[var(--color-rose-gold-dark)] underline underline-offset-4 hover:text-[var(--color-ink)] cursor-pointer"
              >
                Forgot password?
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={handleReset} noValidate className="space-y-4">
            <FormField label="Administrator Email" htmlFor="reset-email" required>
              <TextInput
                id="reset-email"
                type="email"
                autoComplete="email"
                placeholder="admin@vistora.in"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </FormField>

            <AdminButton
              type="submit"
              variant="primary"
              className="w-full"
              isLoading={submitting}
              disabled={!configured}
            >
              Send Reset Link
            </AdminButton>

            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className="text-xs font-medium text-[var(--color-rose-gold-dark)] underline underline-offset-4 hover:text-[var(--color-ink)] cursor-pointer"
              >
                Back to Sign In
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
