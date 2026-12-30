import type { NextFunction, Request, Response } from 'express';
import { getSupabaseAdminClient, getSupabasePublicClient } from '../config/supabase.js';
import { AppError } from './errorHandler.js';

export interface AuthenticatedActor {
  id: string;
  email: string;
  accountType: 'customer' | 'staff' | 'admin';
  roleSlugs: string[];
}

export interface AuthenticatedRequest extends Request {
  actor?: AuthenticatedActor;
}

/**
 * Verifies the Bearer JWT with Supabase Auth and loads the actor's profile/roles.
 */
export async function requireAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication token is required.');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    const supabase = getSupabaseAdminClient() || getSupabasePublicClient();
    if (!supabase) {
      throw new AppError(
        503,
        'AUTH_UNAVAILABLE',
        'Supabase authentication client is not configured.'
      );
    }

    const { data: userResult, error: authError } = await supabase.auth.getUser(token);
    if (authError || !userResult.user) {
      throw new AppError(401, 'INVALID_TOKEN', 'Invalid or expired authentication token.');
    }

    let accountType: 'customer' | 'staff' | 'admin' = 'customer';
    const roleSlugs: string[] = [];

    const adminSupabase = getSupabaseAdminClient();
    if (adminSupabase) {
      const { data: profile } = await adminSupabase
        .from('profiles')
        .select('account_type, is_active')
        .eq('id', userResult.user.id)
        .maybeSingle();

      if (profile) {
        if (!profile.is_active) {
          throw new AppError(403, 'ACCOUNT_INACTIVE', 'This account has been deactivated.');
        }
        accountType = profile.account_type;
      }
    }

    req.actor = {
      id: userResult.user.id,
      email: userResult.user.email || '',
      accountType,
      roleSlugs,
    };

    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Optional JWT auth middleware: attaches req.actor when a valid Bearer token is present,
 * and allows guest checkout requests through when no Authorization header is sent.
 */
export async function optionalAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  if (!req.headers.authorization) {
    next();
    return;
  }
  await requireAuth(req, res, next);
}

/**
 * Checks admin/super_admin role & granular permission via Supabase service-role DB lookup.
 */
export function requireAdminPermission(resource: string, action: string) {
  return async (req: AuthenticatedRequest, _res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.actor) {
        throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
      }
      if (req.actor.accountType !== 'admin' && req.actor.accountType !== 'staff') {
        throw new AppError(403, 'FORBIDDEN', 'Administrator access required.');
      }
      const adminSupabase = getSupabaseAdminClient();
      if (!adminSupabase) {
        throw new AppError(503, 'ADMIN_DB_UNAVAILABLE', 'Server service role key is not configured.');
      }
      const { data: userRoles, error: urErr } = await adminSupabase
        .from('user_roles')
        .select('role:roles(slug, role_permissions(permission:permissions(resource, action)))')
        .eq('user_id', req.actor.id)
        .eq('is_active', true);

      if (urErr) {
        throw new AppError(500, 'RBAC_CHECK_FAILED', 'Unable to verify permissions.');
      }

      type RolePermRow = {
        role?:
          | {
              slug: string;
              role_permissions?: Array<{
                permission?: { resource: string; action: string } | Array<{ resource: string; action: string }> | null;
              }>;
            }
          | Array<{
              slug: string;
              role_permissions?: Array<{
                permission?: { resource: string; action: string } | Array<{ resource: string; action: string }> | null;
              }>;
            }>
          | null;
      };

      const rows = (userRoles || []) as unknown as RolePermRow[];
      const roles = rows.flatMap((r) => (Array.isArray(r.role) ? r.role : r.role ? [r.role] : []));

      const isSuperAdmin = roles.some((role) => role.slug === 'super_admin');
      const hasPerm =
        isSuperAdmin ||
        roles.some((role) =>
          (role.role_permissions || []).some((rp) => {
            const perms = Array.isArray(rp.permission)
              ? rp.permission
              : rp.permission
                ? [rp.permission]
                : [];
            return perms.some((p) => p.resource === resource && p.action === action);
          })
        );

      if (!hasPerm) {
        throw new AppError(403, 'FORBIDDEN', `Missing permission ${resource}:${action}.`);
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}

export function requireAccountType(allowedTypes: Array<'customer' | 'staff' | 'admin'>) {
  return (req: AuthenticatedRequest, _res: Response, next: NextFunction): void => {
    if (!req.actor) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication is required.'));
      return;
    }
    if (!allowedTypes.includes(req.actor.accountType)) {
      next(new AppError(403, 'FORBIDDEN', 'You do not have permission to access this resource.'));
      return;
    }
    next();
  };
}
