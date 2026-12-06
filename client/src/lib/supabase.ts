import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { clientEnv, hasSupabaseClientConfig } from './env';

let supabaseInstance: SupabaseClient | null = null;

/**
 * Returns the browser Supabase client configured with the public publishable key.
 * Returns null if environment variables are missing (handled gracefully in UI).
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!hasSupabaseClientConfig) {
    return null;
  }
  if (!supabaseInstance) {
    supabaseInstance = createClient(clientEnv.supabaseUrl, clientEnv.supabasePublishableKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return supabaseInstance;
}
