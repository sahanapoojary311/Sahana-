export const clientEnv = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL as string | undefined) || '',
  supabaseUrl: (import.meta.env.VITE_SUPABASE_URL as string | undefined) || '',
  supabasePublishableKey:
    (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ||
    (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined) ||
    '',
};

export const hasSupabaseClientConfig = Boolean(
  clientEnv.supabaseUrl && clientEnv.supabasePublishableKey
);
