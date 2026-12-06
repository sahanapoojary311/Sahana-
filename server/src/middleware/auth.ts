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
