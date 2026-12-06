import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost';
export type ButtonSize = 'md' | 'sm' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  children: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[var(--color-rose-gold)] text-[var(--color-white)] border border-[var(--color-rose-gold)] hover:bg-[var(--color-rose-gold-dark)] hover:border-[var(--color-rose-gold-dark)]',
  secondary:
    'bg-[var(--color-paper)] text-[var(--color-ink)] border border-[var(--color-sand)] hover:border-[var(--color-rose-gold)] hover:text-[var(--color-rose-gold-dark)]',
  ghost:
    'bg-transparent text-[var(--color-ink)] border border-transparent hover:bg-[var(--color-cream)]',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'min-h-[40px] px-4 text-xs tracking-[0.06em] uppercase',
  md: 'min-h-[44px] px-6 text-xs tracking-[0.08em] uppercase',
  lg: 'min-h-[48px] px-7 text-sm tracking-[0.08em] uppercase',
};

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  disabled,
  className = '',
  children,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      aria-busy={isLoading || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-[var(--radius-sm)] font-medium transition-colors duration-[var(--duration-fast)] ease-[var(--easing-standard)] disabled:cursor-not-allowed disabled:opacity-55 ${variantClasses[variant]} ${sizeClasses[size]} ${className}`}
      {...props}
    >
      {isLoading ? (
        <>
          <span
            aria-hidden="true"
            className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
          <span>Loading...</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
