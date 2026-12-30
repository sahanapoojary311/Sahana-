import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { getCanonicalAppUrl } from '@/lib/env';
import { getSupabaseClient } from '@/lib/supabase';
import { hasSupabaseClientConfig } from '@/lib/env';
import { normalizePgError } from '@/utils/adminHelpers';

const AdminAuthContext = createContext(null);

export function AdminAuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [adminContext, setAdminContext] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const hasLoadedOnceRef = useRef(false);

  const loadAdminContext = useCallback(async (activeSession, { background = false } = {}) => {
    const supabase = getSupabaseClient();
    if (!supabase || !activeSession) {
      setAdminContext(null);
      setLoading(false);
      return;
    }

    if (!background) {
      setLoading(true);
    }

    try {
      setAuthError('');
      const { data, error } = await supabase.rpc('get_my_admin_context');
      if (error) {
        throw new Error(normalizePgError(error, 'Failed to verify administrator permissions.'));
      }
      setAdminContext(data);
      hasLoadedOnceRef.current = true;
    } catch (err) {
      setAdminContext(null);
      setAuthError(err instanceof Error ? err.message : 'Unable to load admin profile.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      setLoading(false);
      return undefined;
    }

    let mounted = true;

    async function initSession() {
      try {
        const { data, error } = await supabase.auth.getSession();
        if (!mounted) return;
        if (error) {
          setAuthError(error.message);
          setSession(null);
          setAdminContext(null);
          setLoading(false);
          return;
        }

        const currentSession = data.session;
        if (!currentSession) {
          setSession(null);
          setAdminContext(null);
          setLoading(false);
          return;
        }

        // Verify the stored session is still valid with Supabase Auth (handles expired/revoked tokens)
        const { data: userData, error: userError } = await supabase.auth.getUser();
        if (!mounted) return;

        if (userError || !userData?.user) {
          await supabase.auth.signOut().catch(() => {});
          if (!mounted) return;
          setSession(null);
          setAdminContext(null);
          setAuthError('Your session has expired. Please sign in again.');
          setLoading(false);
          return;
        }

        setSession(currentSession);
        await loadAdminContext(currentSession);
      } catch (err) {
        if (!mounted) return;
        setAuthError(err instanceof Error ? err.message : 'Unable to restore session.');
        setLoading(false);
      }
    }

    initSession();

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return;

      if (event === 'SIGNED_OUT' || !nextSession) {
        hasLoadedOnceRef.current = false;
        setSession(null);
        setAdminContext(null);
        setLoading(false);
        return;
      }

      setSession(nextSession);

      // Avoid unmounting active Admin pages during silent background token refreshes
      const isBackgroundRefresh = event === 'TOKEN_REFRESHED' && hasLoadedOnceRef.current;
      loadAdminContext(nextSession, { background: isBackgroundRefresh });
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [loadAdminContext]);

  const signIn = async (email, password) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      throw new Error('Supabase environment variables are not configured.');
    }
    setAuthError('');
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) {
      throw new Error(error.message);
    }
    setSession(data.session);
    await loadAdminContext(data.session);
    return data;
  };

  const signOut = async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    hasLoadedOnceRef.current = false;
    setSession(null);
    setAdminContext(null);
  };

  const requestPasswordReset = async (email) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      throw new Error('Supabase environment variables are not configured.');
    }
    const redirectTo = `${getCanonicalAppUrl()}/admin/reset-password`;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
    if (error) {
      throw new Error(error.message);
    }
  };

  const updatePassword = async (newPassword) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      throw new Error('Supabase environment variables are not configured.');
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      throw new Error(error.message);
    }
  };

  const can = useCallback(
    (resource, action = 'read') => {
      if (!adminContext?.is_admin) return false;
      if (adminContext?.is_super_admin) return true;
      const perms = adminContext?.permissions || [];
      return perms.includes(`${resource}:${action}`);
    },
    [adminContext]
  );

  const isAdmin = Boolean(adminContext?.is_admin);
  const authReady = !loading && Boolean(session) && isAdmin;

  const value = {
    configured: hasSupabaseClientConfig,
    session,
    user: session?.user || null,
    profile: adminContext?.profile || null,
    roles: adminContext?.roles || [],
    permissions: adminContext?.permissions || [],
    isAdmin,
    isSuperAdmin: Boolean(adminContext?.is_super_admin),
    authReady,
    loading,
    authError,
    signIn,
    signOut,
    requestPasswordReset,
    updatePassword,
    refreshContext: () => loadAdminContext(session, { background: true }),
    can,
  };

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) {
    throw new Error('useAdminAuth must be used inside AdminAuthProvider');
  }
  return ctx;
}
