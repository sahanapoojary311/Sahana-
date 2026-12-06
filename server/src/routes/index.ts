import { Router } from 'express';
import { healthRouter } from './health.routes.js';
import { requireAuth, type AuthenticatedRequest } from '../middleware/auth.js';

export const apiRouter = Router();

apiRouter.use('/health', healthRouter);

// Authenticated actor self-check endpoint (used by client/admin/staff portals)
apiRouter.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.status(200).json({
    success: true,
    data: {
      actor: req.actor,
    },
  });
});
