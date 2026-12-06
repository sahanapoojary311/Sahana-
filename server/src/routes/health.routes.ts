import { Router } from 'express';
import { serverEnv } from '../config/env.js';
import { checkSupabaseConnectivity } from '../config/supabase.js';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res, next) => {
  try {
    const supabase = await checkSupabaseConnectivity();
    res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        service: 'vistora-api',
        timestamp: new Date().toISOString(),
        environment: serverEnv.NODE_ENV,
        uptimeSeconds: Math.floor(process.uptime()),
        supabase,
      },
    });
  } catch (err) {
    next(err);
  }
});
