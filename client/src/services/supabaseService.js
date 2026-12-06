import { getSupabaseClient } from '@/lib/supabase';
import { buildStoragePath, normalizePgError } from '@/utils/adminHelpers';

/**
 * Returns the configured Supabase browser client or throws a helpful error.
 */
export function requireSupabase() {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error(
      'Supabase client is not configured. Check VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in client/.env.'
    );
  }
  return client;
}

/**
 * Executes a Supabase query promise and normalizes any PostgreSQL/PostgREST error.
 */
export async function execQuery(promise, fallbackMessage) {
  const { data, error, count } = await promise;
  if (error) {
    throw new Error(normalizePgError(error, fallbackMessage));
  }
  return { data, count };
}

/**
 * Executes a Supabase RPC call and normalizes any error.
 */
export async function execRpc(fnName, params = {}, fallbackMessage) {
  const supabase = requireSupabase();
  const { data, error } = await supabase.rpc(fnName, params);
  if (error) {
    throw new Error(normalizePgError(error, fallbackMessage));
  }
  return data;
}

/**
 * Logs an administrative action via the server-side SECURITY DEFINER RPC.
 * Non-blocking on failure so primary UX isn't disrupted if logging fails.
 */
export async function logAdminAction(actionType, entityType, entityId = null, summary = null, metadata = {}) {
  try {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.rpc('log_admin_activity', {
      p_action_type: actionType,
      p_entity_type: entityType,
      p_entity_id: entityId ? String(entityId) : null,
      p_summary: summary,
      p_metadata: metadata,
    });
  } catch {
    // Audit logging failures are intentionally swallowed here; DB RPCs also log critical actions directly.
  }
}

/**
 * Uploads an image file to a Supabase Storage bucket and returns { path, publicUrl }.
 */
export async function uploadToStorage(bucket, folder, file) {
  const supabase = requireSupabase();
  const path = buildStoragePath(folder, file.name);
  const { error: uploadError } = await supabase.storage.from(bucket).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
  });

  if (uploadError) {
    throw new Error(normalizePgError(uploadError, 'Failed to upload image to Supabase Storage.'));
  }

  const { data: urlData } = supabase.storage.from(bucket).getPublicUrl(path);
  return {
    path,
    publicUrl: urlData?.publicUrl || '',
  };
}

/**
 * Deletes an object from Supabase Storage (used for cleanup and replacement).
 */
export async function deleteFromStorage(bucket, path) {
  if (!path) return;
  const supabase = requireSupabase();
  const { error } = await supabase.storage.from(bucket).remove([path]);
  if (error) {
    throw new Error(normalizePgError(error, 'Failed to delete storage object.'));
  }
}
