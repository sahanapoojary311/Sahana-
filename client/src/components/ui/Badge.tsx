import type { ReactNode } from 'react';

export type BadgeTone = 'neutral' | 'blush' | 'success' | 'warning' | 'error' | 'info';

interface BadgeProps {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-[var(--color-beige)] text-[var(--color-ink)] border-[var(--color-sand)]',
  blush: 'bg-[var(--color-blush)] text-[var(--color-ink)] border-[var(--color-blush-deep)]',
  success: 'bg-[var(--color-success-bg)] text-[var(--color-success)] border-transparent',
  warning: 'bg-[var(--color-warning-bg)] text-[var(--color-warning)] border-transparent',
  error: 'bg-[var(--color-error-bg)] text-[var(--color-error)] border-transparent',
  info: 'bg-[var(--color-info-bg)] text-[var(--color-info)] border-transparent',
};

export function Badge({ tone = 'neutral', children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-[var(--radius-sm)] border px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.06em] uppercase ${toneClasses[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
