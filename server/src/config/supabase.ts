import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { serverEnv } from './env.js';

let publicClient: SupabaseClient | null = null;
let adminClient: SupabaseClient | null = null;

/**
 * Returns a Supabase client using the publishable key (subject to RLS).
 */
export function getSupabasePublicClient(): SupabaseClient | null {
  if (!serverEnv.SUPABASE_URL || !serverEnv.SUPABASE_PUBLISHABLE_KEY) {
    return null;
  }
  if (!publicClient) {
    publicClient = createClient(serverEnv.SUPABASE_URL, serverEnv.SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return publicClient;
}

/**
 * Returns a privileged Supabase client using SUPABASE_SERVICE_ROLE_KEY (server-only).
 * Returns null if SUPABASE_SERVICE_ROLE_KEY is not configured yet.
 */
export function getSupabaseAdminClient(): SupabaseClient | null {
  if (!serverEnv.SUPABASE_URL || !serverEnv.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }
  if (!adminClient) {
    adminClient = createClient(serverEnv.SUPABASE_URL, serverEnv.SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return adminClient;
}

export interface SupabaseHealthStatus {
  configured: boolean;
  serviceRoleConfigured: boolean;
  reachable: boolean;
  message: string;
}

export async function checkSupabaseConnectivity(): Promise<SupabaseHealthStatus> {
  const configured = Boolean(serverEnv.SUPABASE_URL && serverEnv.SUPABASE_PUBLISHABLE_KEY);
  const serviceRoleConfigured = Boolean(
    serverEnv.SUPABASE_URL && serverEnv.SUPABASE_SERVICE_ROLE_KEY
  );

  if (!configured || !serverEnv.SUPABASE_URL || !serverEnv.SUPABASE_PUBLISHABLE_KEY) {
    return {
      configured: false,
      serviceRoleConfigured,
      reachable: false,
      message: 'Supabase URL or publishable key is not configured in server environment.',
    };
  }

  try {
    const response = await fetch(`${serverEnv.SUPABASE_URL}/auth/v1/settings`, {
      method: 'GET',
      headers: {
        apikey: serverEnv.SUPABASE_PUBLISHABLE_KEY,
      },
      signal: AbortSignal.timeout(4000),
    });

    if (response.ok) {
      return {
        configured,
        serviceRoleConfigured,
        reachable: true,
        message: serviceRoleConfigured
          ? 'Supabase Auth/REST reachable and service role configured.'
          : 'Supabase Auth reachable. Add SUPABASE_SERVICE_ROLE_KEY in server/.env for admin DB workflows.',
      };
    }

    return {
      configured,
      serviceRoleConfigured,
      reachable: false,
      message: `Supabase health check returned HTTP ${response.status}.`,
    };
  } catch (err) {
    return {
      configured,
      serviceRoleConfigured,
      reachable: false,
      message: err instanceof Error ? err.message : 'Unable to reach Supabase.',
    };
  }
}
