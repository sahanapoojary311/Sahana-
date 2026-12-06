import { useEffect } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Loader2,
  Search,
  Trash2,
  X,
} from 'lucide-react';

/**
 * Consistent page header for every Admin module.
 */
export function PageHeader({ eyebrow, title, description, actions }) {
  return (
    <div className="mb-6 flex flex-col gap-4 border-b border-[var(--color-sand)] pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        {eyebrow ? (
          <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-rose-gold-dark)] uppercase">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="mt-1 font-[var(--font-serif)] text-2xl font-medium text-[var(--color-ink)] sm:text-3xl">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 text-sm text-[var(--color-muted)]">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2.5">{actions}</div> : null}
    </div>
  );
}

/**
 * Primary & secondary Admin buttons matching VISTORA design tokens.
 */
export function AdminButton({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  isLoading = false,
  disabled = false,
  className = '',
  ...props
}) {
  const base =
    'inline-flex items-center justify-center gap-2 rounded-[var(--radius-md)] font-medium transition-colors duration-[var(--duration-fast)] focus-visible:outline-2 focus-visible:outline-[var(--color-rose-gold-dark)] disabled:cursor-not-allowed disabled:opacity-55 cursor-pointer';

  const variants = {
    primary:
      'bg-[var(--color-rose-gold-dark)] text-[var(--color-white)] hover:bg-[#5e2f36]',
    secondary:
      'border border-[var(--color-sand)] bg-[var(--color-paper)] text-[var(--color-ink)] hover:border-[var(--color-rose-gold)] hover:bg-[var(--color-cream)]',
    danger:
      'bg-[var(--color-error)] text-[var(--color-white)] hover:bg-[#822724]',
    ghost:
      'text-[var(--color-ink)] hover:bg-[var(--color-cream)]',
  };

  const sizes = {
    sm: 'min-h-[36px] px-3 text-xs',
    md: 'min-h-[42px] px-4 text-sm',
    lg: 'min-h-[46px] px-5 text-sm',
  };

  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={`${base} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {isLoading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
      {children}
    </button>
  );
}

/**
 * Status pill indicator (never relies on colour alone — always includes text).
 */
export function StatusBadge({ label, tone = 'neutral' }) {
  const tones = {
    success: 'bg-[var(--color-success-bg)] text-[var(--color-success)] border-[var(--color-success)]/25',
    warning: 'bg-[var(--color-warning-bg)] text-[var(--color-warning)] border-[var(--color-warning)]/25',
    error: 'bg-[var(--color-error-bg)] text-[var(--color-error)] border-[var(--color-error)]/25',
    info: 'bg-[var(--color-info-bg)] text-[var(--color-info)] border-[var(--color-info)]/25',
    blush: 'bg-[var(--color-blush)] text-[var(--color-rose-gold-dark)] border-[var(--color-rose-gold)]/25',
    neutral: 'bg-[var(--color-cream)] text-[var(--color-muted)] border-[var(--color-sand)]',
  };

  return (
    <span
      className={`inline-flex items-center rounded-[var(--radius-sm)] border px-2 py-0.5 text-[11px] font-semibold tracking-[0.04em] uppercase ${
        tones[tone] || tones.neutral
      }`}
    >
      {label}
    </span>
  );
}

/**
 * Dashboard KPI card.
 */
export function StatCard({ label, value, hint, icon: Icon, tone = 'neutral' }) {
  const accent =
    tone === 'warning'
      ? 'bg-[var(--color-warning-bg)] text-[var(--color-warning)]'
      : tone === 'error'
        ? 'bg-[var(--color-error-bg)] text-[var(--color-error)]'
        : tone === 'success'
          ? 'bg-[var(--color-success-bg)] text-[var(--color-success)]'
          : 'bg-[var(--color-blush)] text-[var(--color-rose-gold-dark)]';

  return (
    <div className="rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-[0.08em] text-[var(--color-muted)] uppercase">
            {label}
          </p>
          <p className="mt-2 font-[var(--font-serif)] text-2xl font-medium text-[var(--color-ink)] sm:text-3xl">
            {value}
          </p>
          {hint ? <p className="mt-1 text-xs text-[var(--color-taupe)]">{hint}</p> : null}
        </div>
        {Icon ? (
          <span className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${accent}`}>
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
        ) : null}
      </div>
    </div>
  );
}

/**
 * Card wrapper for Admin sections.
 */
export function AdminCard({ title, description, actions, children, className = '' }) {
  return (
    <section
      className={`rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] ${className}`}
    >
      {title || actions ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-sand)] px-5 py-4">
          <div>
            {title ? (
              <h2 className="font-[var(--font-serif)] text-lg font-medium text-[var(--color-ink)]">
                {title}
              </h2>
            ) : null}
            {description ? <p className="text-xs text-[var(--color-muted)]">{description}</p> : null}
          </div>
          {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
        </div>
      ) : null}
      <div className="p-5">{children}</div>
    </section>
  );
}

/**
 * Loading, Empty, and Error feedback blocks.
 */
export function LoadingState({ label = 'Loading records...' }) {
  return (
    <div
      role="status"
      className="flex flex-col items-center justify-center gap-3 rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] px-6 py-12 text-center"
    >
      <Loader2 className="h-6 w-6 animate-spin text-[var(--color-rose-gold-dark)]" aria-hidden="true" />
      <p className="text-sm text-[var(--color-muted)]">{label}</p>
    </div>
  );
}

export function ErrorAlert({ message, onRetry }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="mb-4 flex flex-wrap items-start justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-error)]/30 bg-[var(--color-error-bg)] p-4 text-sm text-[var(--color-error)]"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{message}</span>
      </div>
      {onRetry ? (
        <AdminButton variant="secondary" size="sm" onClick={onRetry}>
          Retry
        </AdminButton>
      ) : null}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-md)] border border-dashed border-[var(--color-sand)] bg-[var(--color-paper)] px-6 py-12 text-center">
      {Icon ? (
        <span className="mb-3 inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--color-cream)] text-[var(--color-rose-gold-dark)]">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      ) : null}
      <h3 className="font-[var(--font-serif)] text-xl font-medium text-[var(--color-ink)]">{title}</h3>
      {description ? (
        <p className="mt-1 max-w-md text-sm text-[var(--color-muted)]">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

/**
 * Search and filter toolbar.
 */
export function SearchFilterBar({
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search...',
  children,
}) {
  return (
    <div className="mb-4 flex flex-col gap-3 rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-3.5 sm:flex-row sm:flex-wrap sm:items-center">
      <div className="relative min-w-[220px] flex-1">
        <Search
          className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--color-taupe)]"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchValue}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          className="min-h-[40px] w-full rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-ivory)] pr-3 pl-9 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-taupe)] focus:border-[var(--color-rose-gold-dark)] focus:outline-none"
        />
      </div>
      {children ? <div className="flex flex-wrap items-center gap-2.5">{children}</div> : null}
    </div>
  );
}

/**
 * Responsive Data Table.
 */
export function DataTable({ columns, rows, rowKey = 'id', emptyState }) {
  if (!rows || rows.length === 0) {
    return emptyState || <EmptyState title="No records found" description="No entries match your current criteria." />;
  }

  return (
    <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)]">
      <table className="w-full min-w-[640px] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-[var(--color-sand)] bg-[var(--color-cream)]">
            {columns.map((col) => (
              <th
                key={col.key}
                className={`px-4 py-3 text-[11px] font-semibold tracking-[0.08em] text-[var(--color-muted)] uppercase ${
                  col.align === 'right' ? 'text-right' : ''
                }`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--color-sand)]/70">
          {rows.map((row, idx) => (
            <tr
              key={typeof rowKey === 'function' ? rowKey(row) : row[rowKey] || idx}
              className="transition-colors hover:bg-[var(--color-ivory)]/70"
            >
              {columns.map((col) => (
                <td
                  key={col.key}
                  className={`px-4 py-3 align-middle text-[var(--color-ink)] ${
                    col.align === 'right' ? 'text-right' : ''
                  } ${col.className || ''}`}
                >
                  {col.render ? col.render(row) : row[col.key] ?? '—'}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Pagination controls.
 */
export function Pagination({ page, pageSize, total, onPageChange }) {
  const totalPages = Math.max(1, Math.ceil((total || 0) / pageSize));
  if (total <= pageSize && page === 1) return null;

  const start = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const end = Math.min(total, page * pageSize);

  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[var(--color-muted)]">
      <span>
        Showing <strong className="text-[var(--color-ink)]">{start}</strong>–
        <strong className="text-[var(--color-ink)]">{end}</strong> of{' '}
        <strong className="text-[var(--color-ink)]">{total}</strong>
      </span>
      <div className="flex items-center gap-2">
        <AdminButton
          variant="secondary"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          Prev
        </AdminButton>
        <span className="px-2 font-medium text-[var(--color-ink)]">
          Page {page} of {totalPages}
        </span>
        <AdminButton
          variant="secondary"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          aria-label="Next page"
        >
          Next
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </AdminButton>
      </div>
    </div>
  );
}

/**
 * Accessible Modal Dialog with Escape-to-close.
 */
export function Modal({ isOpen, onClose, title, subtitle, children, size = 'md' }) {
  useEffect(() => {
    if (!isOpen) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const widths = {
    sm: 'max-w-md',
    md: 'max-w-2xl',
    lg: 'max-w-4xl',
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
    >
      <div
        className="fixed inset-0 bg-[var(--color-ink)]/45"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`relative z-10 flex max-h-[90vh] w-full flex-col rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] shadow-[var(--shadow-modal)] ${
          widths[size] || widths.md
        }`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[var(--color-sand)] px-5 py-4">
          <div>
            <h2 className="font-[var(--font-serif)] text-xl font-medium text-[var(--color-ink)]">
              {title}
            </h2>
            {subtitle ? <p className="mt-0.5 text-xs text-[var(--color-muted)]">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-[var(--radius-sm)] text-[var(--color-muted)] hover:bg-[var(--color-cream)] hover:text-[var(--color-ink)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}

/**
 * Confirmation Dialog for destructive / irreversible actions.
 */
export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Confirm',
  tone = 'danger',
  isLoading = false,
}) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="sm">
      <p className="text-sm leading-relaxed text-[var(--color-muted)]">{message}</p>
      <div className="mt-6 flex justify-end gap-2.5">
        <AdminButton variant="secondary" onClick={onClose} disabled={isLoading}>
          Cancel
        </AdminButton>
        <AdminButton
          variant={tone === 'danger' ? 'danger' : 'primary'}
          onClick={onConfirm}
          isLoading={isLoading}
        >
          {confirmLabel}
        </AdminButton>
      </div>
    </Modal>
  );
}

/**
 * Form field primitives with persistent labels & validation errors.
 */
export function FormField({ label, htmlFor, required, hint, error, children }) {
  return (
    <div className="space-y-1.5">
      {label ? (
        <label
          htmlFor={htmlFor}
          className="block text-xs font-medium tracking-[0.04em] text-[var(--color-ink)]"
        >
          {label}
          {required ? <span className="ml-0.5 text-[var(--color-error)]">*</span> : null}
        </label>
      ) : null}
      {children}
      {hint && !error ? <p className="text-xs text-[var(--color-taupe)]">{hint}</p> : null}
      {error ? (
        <p role="alert" className="text-xs font-medium text-[var(--color-error)]">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function TextInput({ className = '', ...props }) {
  return (
    <input
      className={`min-h-[40px] w-full rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-paper)] px-3 py-2 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-taupe)] focus:border-[var(--color-rose-gold-dark)] focus:outline-none disabled:bg-[var(--color-cream)] ${className}`}
      {...props}
    />
  );
}

export function SelectInput({ className = '', children, ...props }) {
  return (
    <select
      className={`min-h-[40px] w-full rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-paper)] px-3 py-2 text-sm text-[var(--color-ink)] focus:border-[var(--color-rose-gold-dark)] focus:outline-none disabled:bg-[var(--color-cream)] ${className}`}
      {...props}
    >
      {children}
    </select>
  );
}

export function TextareaInput({ className = '', rows = 3, ...props }) {
  return (
    <textarea
      rows={rows}
      className={`w-full rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-paper)] px-3 py-2 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-taupe)] focus:border-[var(--color-rose-gold-dark)] focus:outline-none disabled:bg-[var(--color-cream)] ${className}`}
      {...props}
    />
  );
}

export function ToggleCheckbox({ label, checked, onChange, disabled = false, hint }) {
  return (
    <label className="flex cursor-pointer items-start gap-2.5 text-sm text-[var(--color-ink)]">
      <input
        type="checkbox"
        checked={Boolean(checked)}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
        className="mt-0.5 h-4 w-4 rounded border-[var(--color-sand)] accent-[var(--color-rose-gold-dark)]"
      />
      <span>
        <span className="font-medium">{label}</span>
        {hint ? <span className="block text-xs text-[var(--color-muted)]">{hint}</span> : null}
      </span>
    </label>
  );
}

/**
 * Reusable single-image upload & preview control backed by Supabase Storage.
 */
export function ImageUploadBox({
  label,
  imageUrl,
  onFileSelect,
  onRemove,
  isUploading = false,
  accept = 'image/jpeg,image/png,image/webp,image/avif,image/svg+xml',
}) {
  return (
    <div className="space-y-2">
      {label ? (
        <span className="block text-xs font-medium tracking-[0.04em] text-[var(--color-ink)]">
          {label}
        </span>
      ) : null}
      <div className="flex flex-wrap items-center gap-4 rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-ivory)] p-3">
        {imageUrl ? (
          <img
            src={imageUrl}
            alt={label || 'Uploaded preview'}
            className="h-20 w-20 rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-paper)] object-cover"
          />
        ) : (
          <div className="flex h-20 w-20 items-center justify-center rounded-[var(--radius-sm)] border border-dashed border-[var(--color-sand)] bg-[var(--color-paper)] text-[var(--color-taupe)]">
            <ImagePlus className="h-6 w-6" aria-hidden="true" />
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] px-3 text-xs font-medium text-[var(--color-ink)] hover:border-[var(--color-rose-gold)] hover:bg-[var(--color-cream)]">
            {isUploading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                Uploading...
              </>
            ) : (
              <>
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                {imageUrl ? 'Replace Image' : 'Upload Image'}
              </>
            )}
            <input
              type="file"
              accept={accept}
              disabled={isUploading}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onFileSelect(file);
                e.target.value = '';
              }}
              className="sr-only"
            />
          </label>
          {imageUrl && onRemove ? (
            <AdminButton variant="ghost" size="sm" onClick={onRemove} disabled={isUploading}>
              <Trash2 className="h-3.5 w-3.5 text-[var(--color-error)]" aria-hidden="true" />
              Remove
            </AdminButton>
          ) : null}
        </div>
      </div>
    </div>
  );
}
