import { useId, type InputHTMLAttributes } from 'react';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export function Input({ label, error, hint, id, className = '', ...props }: InputProps) {
  const generatedId = useId();
  const inputId = id || generatedId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  const describedBy =
    [hint ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined;

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={inputId}
        className="text-xs font-medium tracking-[0.04em] text-[var(--color-ink)] uppercase"
      >
        {label}
        {props.required ? (
          <span className="ml-1 text-[var(--color-error)]" aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
        className={`min-h-[44px] w-full rounded-[var(--radius-sm)] border bg-[var(--color-paper)] px-3.5 py-2.5 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-taupe)] transition-colors duration-[var(--duration-fast)] ${
          error
            ? 'border-[var(--color-error)]'
            : 'border-[var(--color-sand)] focus:border-[var(--color-rose-gold-dark)]'
        } ${className}`}
        {...props}
      />
      {hint && !error ? (
        <p id={hintId} className="text-xs text-[var(--color-muted)]">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-xs font-medium text-[var(--color-error)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}
