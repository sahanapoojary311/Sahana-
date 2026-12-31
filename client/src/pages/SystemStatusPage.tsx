import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/api';
import { clientEnv, getCanonicalAppUrl, hasSupabaseClientConfig } from '@/lib/env';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { StateNotice } from '@/components/ui/StateNotice';

interface HealthPayload {
  status: string;
  service: string;
  timestamp: string;
  environment: string;
  uptimeSeconds: number;
  canonicalAppUrl?: string;
  supabase: {
    configured: boolean;
    serviceRoleConfigured: boolean;
    reachable: boolean;
    message: string;
  };
  integrations?: {
    razorpayConfigured: boolean;
    webhookSecretConfigured: boolean;
    emailConfigured: boolean;
  };
}

export function SystemStatusPage() {
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['system-health'],
    queryFn: () => apiRequest<HealthPayload>('/api/health'),
    retry: false,
  });

  return (
    <section className="vistora-container py-12">
      <div className="mx-auto max-w-3xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--color-sand)] pb-4">
          <div>
            <p className="text-xs font-semibold tracking-[0.12em] text-[var(--color-rose-gold-dark)] uppercase">
              Deployment &amp; Integration Verification
            </p>
            <h1 className="mt-1 font-[var(--font-serif)] text-3xl font-medium">
              System &amp; Payment Readiness
            </h1>
          </div>
          <Button variant="secondary" size="sm" onClick={() => refetch()} isLoading={isFetching}>
            Re-check Health
          </Button>
        </div>

        <div className="rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Frontend Supabase &amp; Canonical URL</span>
            <Badge tone={hasSupabaseClientConfig ? 'success' : 'error'}>
              {hasSupabaseClientConfig ? 'Configured' : 'Missing'}
            </Badge>
          </div>
          <div className="grid gap-2 text-xs text-[var(--color-muted)] sm:grid-cols-2">
            <div>Supabase URL: {clientEnv.supabaseUrl || 'Not configured'}</div>
            <div>Canonical URL: {getCanonicalAppUrl() || 'Not configured'}</div>
          </div>
        </div>

        {isLoading ? (
          <StateNotice kind="loading" title="Checking Express API health endpoint..." />
        ) : isError ? (
          <StateNotice
            kind="error"
            title="Could not reach Express backend (/api/health)"
            description={error instanceof Error ? error.message : 'Unknown connection error'}
          />
        ) : data ? (
          <div className="space-y-4">
            <div className="rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-5 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-sm font-medium">Express API ({data.service})</span>
                <Badge tone="success">{data.status}</Badge>
              </div>
              <div className="grid gap-3 text-xs text-[var(--color-muted)] sm:grid-cols-2">
                <div>Environment: {data.environment}</div>
                <div>Uptime: {data.uptimeSeconds}s</div>
                <div>
                  Supabase Reachable:{' '}
                  <strong className="text-[var(--color-ink)]">
                    {data.supabase.reachable ? 'Yes' : 'No'}
                  </strong>
                </div>
                <div>
                  Service Role Configured:{' '}
                  <strong className="text-[var(--color-ink)]">
                    {data.supabase.serviceRoleConfigured ? 'Yes' : 'Missing in Vercel / server .env'}
                  </strong>
                </div>
              </div>
              <p className="text-xs text-[var(--color-muted)]">{data.supabase.message}</p>
            </div>

            {data.integrations ? (
              <div className="rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-5 space-y-3">
                <h2 className="text-sm font-medium text-[var(--color-ink)]">
                  Backend Gateway &amp; Notification Readiness
                </h2>
                <div className="grid gap-3 text-xs sm:grid-cols-3">
                  <div className="flex items-center justify-between rounded border border-[var(--color-sand)] p-3">
                    <span>Razorpay API Keys</span>
                    <Badge tone={data.integrations.razorpayConfigured ? 'success' : 'error'}>
                      {data.integrations.razorpayConfigured ? 'Ready' : 'Missing'}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between rounded border border-[var(--color-sand)] p-3">
                    <span>Webhook Secret</span>
                    <Badge tone={data.integrations.webhookSecretConfigured ? 'success' : 'error'}>
                      {data.integrations.webhookSecretConfigured ? 'Ready' : 'Missing'}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between rounded border border-[var(--color-sand)] p-3">
                    <span>Email Provider</span>
                    <Badge tone={data.integrations.emailConfigured ? 'success' : 'neutral'}>
                      {data.integrations.emailConfigured ? 'Ready' : 'Not set'}
                    </Badge>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
