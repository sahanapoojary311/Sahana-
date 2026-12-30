import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StateNotice } from '@/components/ui/StateNotice';
import { useStorefront } from '@/contexts/StorefrontContext';
import { getCanonicalAppUrl } from '@/lib/env';
import { getSupabaseClient } from '@/lib/supabase';
import { ensureCustomerProfile } from '@/services/storefrontService';

export function CustomerAuthPage({ initialMode = 'login' }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { showNotice } = useStorefront();

  const [mode, setMode] = useState(initialMode);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const redirectTarget = location.state?.from || '/account';

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setStatusMsg('');

    const supabase = getSupabaseClient();
    if (!supabase) {
      setError('Supabase authentication is not configured.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'forgot') {
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${getCanonicalAppUrl()}/account`,
        });
        if (resetErr) throw resetErr;
        setStatusMsg('If an account exists for that email, a password reset link has been sent.');
      } else if (mode === 'register') {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${getCanonicalAppUrl()}/account`,
            data: { full_name: fullName.trim(), phone: phone.trim() },
          },
        });
        if (signUpErr) throw signUpErr;

        if (data.session) {
          await ensureCustomerProfile(fullName.trim(), phone.trim());
          showNotice('Welcome to VISTORA!');
          navigate(redirectTarget, { replace: true });
        } else {
          setStatusMsg('Registration successful. Please check your email to verify your account before signing in.');
          setMode('login');
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInErr) throw signInErr;
        await ensureCustomerProfile();
        showNotice('Signed in successfully.');
        navigate(redirectTarget, { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="vistora-container py-14">
      <div className="mx-auto max-w-md rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-8 shadow-[var(--shadow-subtle)]">
        <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-rose-gold-dark)] uppercase">
          Customer Portal
        </p>
        <h1 className="mt-1 font-[var(--font-serif)] text-3xl font-medium text-[var(--color-ink)]">
          {mode === 'register'
            ? 'Create Your Account'
            : mode === 'forgot'
              ? 'Reset Password'
              : 'Sign In to VISTORA'}
        </h1>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'register' ? (
            <>
              <Input
                label="Full Name"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Your full name"
              />
              <Input
                label="Mobile Number (Optional)"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="10-digit mobile number"
              />
            </>
          ) : null}

          <Input
            label="Email Address"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
          />

          {mode !== 'forgot' ? (
            <Input
              label="Password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 6 characters"
            />
          ) : null}

          {error ? <StateNotice kind="error" title={error} /> : null}
          {statusMsg ? <StateNotice kind="success" title={statusMsg} /> : null}

          <Button type="submit" variant="primary" size="lg" isLoading={submitting} className="w-full">
            {mode === 'register'
              ? 'Create Account'
              : mode === 'forgot'
                ? 'Send Reset Link'
                : 'Sign In'}
          </Button>
        </form>

        <div className="mt-6 flex flex-col gap-2 border-t border-[var(--color-sand)] pt-4 text-xs text-[var(--color-muted)]">
          {mode === 'login' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode('forgot');
                }}
                className="text-left hover:text-[var(--color-rose-gold-dark)]"
              >
                Forgot your password?
              </button>
              <p>
                New to VISTORA?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setMode('register');
                  }}
                  className="font-semibold text-[var(--color-rose-gold-dark)] underline"
                >
                  Create an account
                </button>
              </p>
            </>
          ) : (
            <button
              type="button"
              onClick={() => {
                setError('');
                setMode('login');
              }}
              className="text-left font-semibold text-[var(--color-rose-gold-dark)] underline"
            >
              Back to Sign In
            </button>
          )}
          <Link to="/orders/track" className="hover:text-[var(--color-ink)]">
            Track a guest order &rarr;
          </Link>
        </div>
      </div>
    </section>
  );
}
