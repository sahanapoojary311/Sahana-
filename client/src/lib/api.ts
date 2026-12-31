import { clientEnv } from './env';
import { getSupabaseClient } from './supabase';

export interface ApiErrorEnvelope {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface ApiSuccessEnvelope<T> {
  success: true;
  data: T;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function buildUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const rawBase = (clientEnv.apiBaseUrl || '').trim().replace(/\/$/, '');
  if (!rawBase) {
    return normalizedPath;
  }
  // Never route a deployed HTTPS origin (e.g. Vercel) to a leftover localhost VITE_API_BASE_URL
  if (
    typeof window !== 'undefined' &&
    !/^(localhost|127\.0\.0\.1)$/i.test(window.location.hostname) &&
    /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(rawBase)
  ) {
    return normalizedPath;
  }
  return `${rawBase}${normalizedPath}`;
}

export async function apiRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body && !(init.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }

  try {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (token && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${token}`);
      }
    }
  } catch {
    // Allow guest / optionalAuth calls to proceed even if session lookup fails
  }

  const targetUrl = buildUrl(path);
  let response: Response;
  try {
    response = await fetch(targetUrl, {
      ...init,
      headers,
    });
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'Network request failed';
    throw new ApiClientError(
      0,
      'NETWORK_ERROR',
      `Unable to connect to payment API (${targetUrl}): ${reason}. Please check your connection and try again.`
    );
  }

  const payload = (await response.json().catch(() => null)) as
    ApiSuccessEnvelope<T> | ApiErrorEnvelope | null;

  if (!response.ok || !payload || !payload.success) {
    const code = payload && !payload.success ? payload.error.code : 'REQUEST_FAILED';
    const message =
      payload && !payload.success
        ? payload.error.message
        : `Request failed with status ${response.status}`;
    const details = payload && !payload.success ? payload.error.details : undefined;
    throw new ApiClientError(response.status, code, message, details);
  }

  return payload.data;
}
