import { formatInr } from '@/lib/format';

export { formatInr };

/**
 * Generates a URL-safe slug from a display name.
 */
export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .trim()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Formats an ISO timestamp into a concise Indian English date/time string.
 */
export function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

/**
 * Formats an ISO date into an Indian English date string.
 */
export function formatDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
  }).format(date);
}

/**
 * Formats an integer count cleanly.
 */
export function formatNumber(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return '0';
  return new Intl.NumberFormat('en-IN').format(num);
}

/**
 * Translates Supabase/PostgreSQL error codes into clear admin-friendly messages.
 */
export function normalizePgError(error, fallback = 'Operation failed.') {
  if (!error) return fallback;
  const msg = error.message || fallback;
  const code = error.code;

  if (code === '23505') {
    return `A record with this unique value already exists (${msg}).`;
  }
  if (code === '23503') {
    return 'Cannot complete this action because this record is referenced by existing data.';
  }
  if (code === '23514') {
    return `Validation rule failed: ${msg}`;
  }
  if (code === 'PGRST301' || msg.toLowerCase().includes('jwt expired')) {
    return 'Your authentication session has expired. Please sign out and sign in again.';
  }
  if (code === '42501' || msg.toLowerCase().includes('row-level security')) {
    return 'Permission denied: your account does not have database authorization for this action. Ensure supabase_fix_admin_permissions.sql has been executed in Supabase SQL Editor.';
  }
  if (code === 'PGRST116') {
    return 'Requested record was not found.';
  }
  if (msg.includes('Could not find the table') || msg.includes('schema cache')) {
    return 'Database tables are not initialized yet. Please run database_setup.sql in Supabase SQL Editor.';
  }
  return msg;
}

/**
 * Validates an Indian 15-character GSTIN format (when non-empty).
 */
export function isValidGstin(value) {
  if (!value || !String(value).trim()) return true;
  return /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/.test(
    String(value).trim().toUpperCase()
  );
}

/**
 * Validates a 6-digit Indian pincode (when non-empty).
 */
export function isValidPincode(value) {
  if (!value || !String(value).trim()) return true;
  return /^[0-9]{6}$/.test(String(value).trim());
}

/**
 * Builds a clean Supabase Storage object path under a given folder prefix.
 */
export function buildStoragePath(folder, fileName) {
  const ext = (fileName.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '');
  const safeBase = slugify(fileName.replace(/\.[^/.]+$/, '')) || 'asset';
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `${folder}/${unique}-${safeBase}.${ext}`;
}

/**
 * Triggers a client-side CSV download from an array of plain objects.
 */
export function exportToCsv(filename, rows) {
  if (!rows || rows.length === 0) return;
  const headers = Object.keys(rows[0]);
  const escapeCell = (cell) => {
    const str = cell === null || cell === undefined ? '' : String(cell);
    return `"${str.replace(/"/g, '""')}"`;
  };
  const csv = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => headers.map((h) => escapeCell(row[h])).join(',')),
  ].join('\n');

  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
