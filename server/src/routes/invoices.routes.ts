import { Router } from 'express';
import { getSupabaseAdminClient } from '../config/supabase.js';
import { optionalAuth, type AuthenticatedRequest } from '../middleware/auth.js';
import { getOrGenerateInvoiceForOrder } from '../services/invoiceService.js';

export const invoicesRouter = Router();

invoicesRouter.get('/:orderId', optionalAuth, async (req: AuthenticatedRequest, res, next) => {
  try {
    let isAdmin = false;
    const adminSupabase = getSupabaseAdminClient();
    if (req.actor && adminSupabase && (req.actor.accountType === 'admin' || req.actor.accountType === 'staff')) {
      isAdmin = true;
    }

    const guestEmail = req.query.email ? String(req.query.email) : null;
    const invoice = await getOrGenerateInvoiceForOrder(String(req.params.orderId), {
      actorUserId: req.actor?.id || null,
      isAdmin,
      guestEmail,
    });

    res.status(200).json({ success: true, data: invoice });
  } catch (err) {
    next(err);
  }
});
