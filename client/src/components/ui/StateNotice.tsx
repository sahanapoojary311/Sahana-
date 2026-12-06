import type { ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, Loader2 } from 'lucide-react';

export type StateKind = 'loading' | 'empty' | 'error' | 'success' | 'info';

interface StateNoticeProps {
  kind: StateKind;
  title: string;
  description?: string;
  action?: ReactNode;
}

const stylesByKind: Record<StateKind, { container: string; iconColor: string }> = {
  loading: {
    container: 'bg-[var(--color-paper)] border-[var(--color-sand)] text-[var(--color-ink)]',
    iconColor: 'text-[var(--color-rose-gold)]',
  },
  empty: {
    container: 'bg-[var(--color-cream)] border-[var(--color-sand)] text-[var(--color-ink)]',
    iconColor: 'text-[var(--color-taupe)]',
  },
  error: {
    container: 'bg-[var(--color-error-bg)] border-[var(--color-error)] text-[var(--color-error)]',
    iconColor: 'text-[var(--color-error)]',
  },
  success: {
    container:
      'bg-[var(--color-success-bg)] border-[var(--color-success)] text-[var(--color-success)]',
    iconColor: 'text-[var(--color-success)]',
  },
  info: {
    container: 'bg-[var(--color-info-bg)] border-[var(--color-info)] text-[var(--color-info)]',
    iconColor: 'text-[var(--color-info)]',
  },
};

export function StateNotice({ kind, title, description, action }: StateNoticeProps) {
  const style = stylesByKind[kind];
  const role =
    kind === 'error' ? 'alert' : kind === 'loading' || kind === 'success' ? 'status' : undefined;

  return (
    <div
      role={role}
      aria-live={kind === 'error' ? 'assertive' : 'polite'}
      className={`flex flex-col items-start gap-3 rounded-[var(--radius-md)] border p-5 sm:flex-row sm:items-center sm:justify-between ${style.container}`}
    >
      <div className="flex items-start gap-3">
        <span className={`mt-0.5 shrink-0 ${style.iconColor}`} aria-hidden="true">
          {kind === 'loading' ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : kind === 'error' ? (
            <AlertCircle className="h-5 w-5" />
          ) : kind === 'success' ? (
            <CheckCircle2 className="h-5 w-5" />
          ) : (
            <Info className="h-5 w-5" />
          )}
        </span>
        <div>
          <p className="text-sm font-medium">{title}</p>
          {description ? <p className="mt-1 text-xs opacity-90">{description}</p> : null}
        </div>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
