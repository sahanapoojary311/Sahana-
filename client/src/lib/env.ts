export const clientEnv = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined) || '',
  appUrl: (import.meta.env.VITE_APP_URL as string | undefined) || '',
  supabaseUrl: (import.meta.env.VITE_SUPABASE_URL as string | undefined) || '',
  supabasePublishableKey:
    (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ||
    (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ||
    '',
};

export const hasSupabaseClientConfig = Boolean(
  clientEnv.supabaseUrl && clientEnv.supabasePublishableKey
);

/**
 * Returns the canonical public website URL for Supabase Auth redirects & links.
 * Uses VITE_APP_URL when configured and valid; falls back to window.location.origin.
 */
export function getCanonicalAppUrl(): string {
  const configured = clientEnv.appUrl.trim().replace(/\/+$/, '');
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured;
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return '';
}
