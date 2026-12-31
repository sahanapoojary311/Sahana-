import { Router } from 'express';
import { getCanonicalAppUrl, serverEnv } from '../config/env.js';
import { checkSupabaseConnectivity } from '../config/supabase.js';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res, next) => {
  try {
    const supabase = await checkSupabaseConnectivity();
    const razorpayConfigured = Boolean(serverEnv.RAZORPAY_KEY_ID && serverEnv.RAZORPAY_KEY_SECRET);
    const webhookSecretConfigured = Boolean(serverEnv.RAZORPAY_WEBHOOK_SECRET);
    const emailConfigured = Boolean(
      serverEnv.RESEND_API_KEY ||
        (serverEnv.SMTP_HOST && serverEnv.SMTP_USER && serverEnv.SMTP_PASS)
    );

    res.status(200).json({
      success: true,
      data: {
        status: 'ok',
        service: 'vistora-api',
        timestamp: new Date().toISOString(),
        environment: serverEnv.NODE_ENV,
        uptimeSeconds: Math.floor(process.uptime()),
        canonicalAppUrl: getCanonicalAppUrl(),
        supabase,
        integrations: {
          razorpayConfigured,
          webhookSecretConfigured,
          emailConfigured,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});
