import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { MailCheck, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StateNotice } from '@/components/ui/StateNotice';
import { useStorefront } from '@/contexts/StorefrontContext';
import { getCanonicalAppUrl } from '@/lib/env';
import { getSupabaseClient } from '@/lib/supabase';
import { ensureCustomerProfile } from '@/services/storefrontService';

function isEmailUnconfirmedError(err) {
  if (!err || typeof err !== 'object') return false;
  const msg = String(err.message || '');
  const code = String(err.code || '');
  return code === 'email_not_confirmed' || /email not confirmed/i.test(msg);
}

function formatAuthError(err) {
  if (!err) return 'Authentication failed.';
  const raw = err instanceof Error ? err.message : String(err.message || err);
  const code = typeof err === 'object' && err !== null ? String(err.code || '') : '';

  if (code === 'over_email_send_rate_limit' || /rate limit|too many requests|429/i.test(raw)) {
    return 'Email sending limit reached temporarily. Please wait a few minutes and try again, or contact support.';
  }
  if (/error sending confirmation email|smtp|mailer/i.test(raw)) {
    return 'Could not deliver the verification email right now. Please try "Resend Verification Email" shortly or verify Supabase SMTP settings.';
  }
  if (/user already registered/i.test(raw)) {
    return 'An account with this email is already registered. Please sign in or reset your password.';
  }
  if (isEmailUnconfirmedError(err)) {
    return 'Your email address has not been verified yet. Please click the verification link in your email or resend it below.';
  }
  return raw || 'Authentication failed.';
}

export function CustomerAuthPage({ initialMode = 'login' }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { showNotice } = useStorefront();

  const [mode, setMode] = useState(initialMode);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pendingEmail, setPendingEmail] = useState('');
  const [unconfirmedEmail, setUnconfirmedEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const redirectTarget = location.state?.from || '/account';

  const getEmailRedirectUrl = () => {
    const base = getCanonicalAppUrl();
    return base ? `${base}/account` : '/account';
  };

  const handleResendVerification = async (targetEmail) => {
    const cleanTarget = String(targetEmail || pendingEmail || email)
      .trim()
      .toLowerCase();
    if (!cleanTarget) {
      setError('Enter the email address you registered with to resend the verification email.');
      return;
    }

    const supabase = getSupabaseClient();
    if (!supabase) {
      setError('Supabase authentication is not configured.');
      return;
    }

    setError('');
    setStatusMsg('');
    setResending(true);
    try {
      const { error: resendErr } = await supabase.auth.resend({
        type: 'signup',
        email: cleanTarget,
        options: {
          emailRedirectTo: getEmailRedirectUrl(),
        },
      });
      if (resendErr) throw resendErr;
      setStatusMsg(
        `A fresh verification link has been requested for ${cleanTarget}. Please check your inbox and Spam/Junk folder.`
      );
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setResending(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    setStatusMsg('');
    setUnconfirmedEmail('');

    const supabase = getSupabaseClient();
    if (!supabase) {
      setError('Supabase authentication is not configured.');
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    setSubmitting(true);
    try {
      if (mode === 'forgot') {
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: getEmailRedirectUrl(),
        });
        if (resetErr) throw resetErr;
        setStatusMsg('If an account exists for that email, a password reset link has been sent.');
      } else if (mode === 'register') {
        if (fullName.trim().length < 2) {
          setError('Please enter your full name.');
          return;
        }

        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: getEmailRedirectUrl(),
            data: { full_name: fullName.trim(), phone: phone.trim() },
          },
        });
        if (signUpErr) throw signUpErr;

        // Supabase returns empty identities array without an error when an email is already registered
        if (
          !data?.session &&
          data?.user &&
          Array.isArray(data.user.identities) &&
          data.user.identities.length === 0
        ) {
          setError(
            'An account with this email already exists. Please sign in, reset your password, or check if you still need to verify it.'
          );
          return;
        }

        if (data?.session) {
          await ensureCustomerProfile(fullName.trim(), phone.trim());
          showNotice('Welcome to VISTORA!');
          navigate(redirectTarget, { replace: true });
        } else if (data?.user) {
          setPendingEmail(cleanEmail);
          setMode('verify_pending');
          setStatusMsg(
            `Verification link requested for ${cleanEmail}. Please click the link in your email to activate your account before signing in.`
          );
        } else {
          setError('Unable to complete registration. Please try again.');
        }
      } else {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (signInErr) {
          if (isEmailUnconfirmedError(signInErr)) {
            setUnconfirmedEmail(cleanEmail);
          }
          throw signInErr;
        }
        await ensureCustomerProfile();
        showNotice('Signed in successfully.');
        navigate(redirectTarget, { replace: true });
      }
    } catch (err) {
      setError(formatAuthError(err));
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
          {mode === 'verify_pending'
            ? 'Verify Your Email'
            : mode === 'register'
              ? 'Create Your Account'
              : mode === 'forgot'
                ? 'Reset Password'
                : 'Sign In to VISTORA'}
        </h1>

        {mode === 'verify_pending' ? (
          <div className="mt-6 space-y-5">
            <div className="rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-ivory)] p-4 text-sm text-[var(--color-ink)]">
              <div className="flex items-start gap-3">
                <MailCheck
                  className="mt-0.5 h-5 w-5 shrink-0 text-[var(--color-rose-gold-dark)]"
                  aria-hidden="true"
                />
                <div className="space-y-1.5">
                  <p className="font-medium">Verification pending for:</p>
                  <p className="font-mono text-xs font-semibold break-all text-[var(--color-rose-gold-dark)]">
                    {pendingEmail || email}
                  </p>
                  <p className="text-xs leading-relaxed text-[var(--color-muted)]">
                    Open the email from VISTORA and click the verification link to activate your
                    account. Check your Spam or Promotions folder if it does not arrive within a
                    minute.
                  </p>
                </div>
              </div>
            </div>

            {error ? <StateNotice kind="error" title={error} /> : null}
            {statusMsg ? <StateNotice kind="success" title={statusMsg} /> : null}

            <div className="space-y-3">
              <Button
                type="button"
                variant="secondary"
                size="lg"
                isLoading={resending}
                onClick={() => handleResendVerification(pendingEmail)}
                className="w-full"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Resend Verification Email</span>
              </Button>
              <Button
                type="button"
                variant="primary"
                size="lg"
                onClick={() => {
                  setEmail(pendingEmail || email);
                  setError('');
                  setStatusMsg('');
                  setMode('login');
                }}
                className="w-full"
              >
                Back to Sign In
              </Button>
            </div>
          </div>
        ) : (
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

            {unconfirmedEmail ? (
              <Button
                type="button"
                variant="secondary"
                size="md"
                isLoading={resending}
                onClick={() => handleResendVerification(unconfirmedEmail)}
                className="w-full"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                <span>Resend Verification Email to {unconfirmedEmail}</span>
              </Button>
            ) : null}

            <Button type="submit" variant="primary" size="lg" isLoading={submitting} className="w-full">
              {mode === 'register'
                ? 'Create Account'
                : mode === 'forgot'
                  ? 'Send Reset Link'
                  : 'Sign In'}
            </Button>
          </form>
        )}

        <div className="mt-6 flex flex-col gap-2 border-t border-[var(--color-sand)] pt-4 text-xs text-[var(--color-muted)]">
          {mode === 'login' ? (
            <>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setStatusMsg('');
                  setUnconfirmedEmail('');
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
                    setStatusMsg('');
                    setUnconfirmedEmail('');
                    setMode('register');
                  }}
                  className="font-semibold text-[var(--color-rose-gold-dark)] underline"
                >
                  Create an account
                </button>
              </p>
            </>
          ) : mode !== 'verify_pending' ? (
            <button
              type="button"
              onClick={() => {
                setError('');
                setStatusMsg('');
                setUnconfirmedEmail('');
                setMode('login');
              }}
              className="text-left font-semibold text-[var(--color-rose-gold-dark)] underline"
            >
              Back to Sign In
            </button>
          ) : null}
          <Link to="/orders/track" className="hover:text-[var(--color-ink)]">
            Track a guest order &rarr;
          </Link>
        </div>
      </div>
    </section>
  );
}
