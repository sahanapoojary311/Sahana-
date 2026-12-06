import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { VistoraLogo } from '@/components/ui/VistoraLogo';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { AdminButton, ErrorAlert, FormField, TextInput } from '@/components/admin/AdminUI';

export function AdminResetPasswordPage() {
  const { updatePassword } = useAdminAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      await updatePassword(password);
      setSuccess(true);
      setTimeout(() => navigate('/admin/login', { replace: true }), 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update password.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[var(--color-ivory)] px-4 py-12">
      <div className="w-full max-w-md rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-8 shadow-[var(--shadow-subtle)]">
        <div className="mb-6 flex flex-col items-center text-center">
          <VistoraLogo variant="wordmark" />
          <h1 className="mt-4 font-[var(--font-serif)] text-2xl font-medium text-[var(--color-ink)]">
            Set New Password
          </h1>
        </div>
        <ErrorAlert message={error} />
        {success ? (
          <div
            role="status"
            className="rounded-[var(--radius-md)] border border-[var(--color-success)]/30 bg-[var(--color-success-bg)] p-4 text-center text-sm text-[var(--color-success)]"
          >
            Password updated. Redirecting to Admin Sign In...
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <FormField label="New Password" htmlFor="new-password" required>
              <TextInput
                id="new-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </FormField>
            <FormField label="Confirm Password" htmlFor="confirm-password" required>
              <TextInput
                id="confirm-password"
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                required
              />
            </FormField>
            <AdminButton type="submit" className="w-full" isLoading={submitting}>
              Update Password
            </AdminButton>
          </form>
        )}
      </div>
    </div>
  );
}
