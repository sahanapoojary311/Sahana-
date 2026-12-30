import { Router } from 'express';
import { z } from 'zod';
import { getSupabaseAdminClient } from '../config/supabase.js';
import {
  optionalAuth,
  requireAdminPermission,
  requireAuth,
  type AuthenticatedRequest,
} from '../middleware/auth.js';
import { AppError } from '../middleware/errorHandler.js';
import { validateRequest } from '../middleware/validate.js';
import { sendOrderConfirmationEmail } from '../services/emailService.js';
import { getOrGenerateInvoiceForOrder } from '../services/invoiceService.js';
import {
  createRazorpayOrderForCheckout,
  handleRazorpayWebhook,
  issueRazorpayRefund,
  reconcilePaymentWithRazorpay,
  recordCheckoutPaymentFailure,
  verifyAndConfirmCheckoutPayment,
} from '../services/razorpayService.js';

export const paymentsRouter = Router();

const createOrderSchema = z.object({
  order_id: z.string().uuid(),
  guest_email: z.string().email().optional().nullable(),
});

const verifySchema = z.object({
  order_id: z.string().uuid(),
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
  guest_email: z.string().email().optional().nullable(),
});

const failureSchema = z.object({
  order_id: z.string().uuid(),
  razorpay_order_id: z.string().optional().nullable(),
  razorpay_payment_id: z.string().optional().nullable(),
  status: z.enum(['failed', 'cancelled']),
  reason: z.string().optional().nullable(),
  error_code: z.string().optional().nullable(),
  guest_email: z.string().email().optional().nullable(),
});

const refundSchema = z.object({
  amount: z.number().positive().optional(),
  reason: z.string().max(300).optional(),
});

paymentsRouter.post(
  '/razorpay/create-order',
  optionalAuth,
  validateRequest({ body: createOrderSchema }),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const data = await createRazorpayOrderForCheckout({
        orderId: req.body.order_id,
        actorUserId: req.actor?.id || null,
        guestEmail: req.body.guest_email || null,
      });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

paymentsRouter.post(
  '/razorpay/verify',
  optionalAuth,
  validateRequest({ body: verifySchema }),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const data = await verifyAndConfirmCheckoutPayment({
        orderId: req.body.order_id,
        razorpayOrderId: req.body.razorpay_order_id,
        razorpayPaymentId: req.body.razorpay_payment_id,
        razorpaySignature: req.body.razorpay_signature,
        actorUserId: req.actor?.id || null,
        guestEmail: req.body.guest_email || null,
      });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

paymentsRouter.post(
  '/razorpay/failure',
  optionalAuth,
  validateRequest({ body: failureSchema }),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const data = await recordCheckoutPaymentFailure({
        orderId: req.body.order_id,
        razorpayOrderId: req.body.razorpay_order_id || null,
        razorpayPaymentId: req.body.razorpay_payment_id || null,
        status: req.body.status,
        reason: req.body.reason || null,
        errorCode: req.body.error_code || null,
        actorUserId: req.actor?.id || null,
        guestEmail: req.body.guest_email || null,
      });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

paymentsRouter.post(
  '/cod/finalize',
  optionalAuth,
  validateRequest({ body: createOrderSchema }),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      const adminSupabase = getSupabaseAdminClient();
      if (!adminSupabase) {
        res.status(200).json({ success: true, data: { invoice_number: null, email_sent: false } });
        return;
      }

      const { data: order } = await adminSupabase
        .from('orders')
        .select('*, customer:customer_profiles(id, user_id)')
        .eq('id', req.body.order_id)
        .maybeSingle();

      if (!order) {
        throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
      }
      if (order.payment_method !== 'cod') {
        throw new AppError(
          400,
          'INVALID_PAYMENT_METHOD',
          'Cash on Delivery finalization is only valid for COD orders.'
        );
      }

      const customerRel = order.customer as unknown as { id: string; user_id: string | null } | null;
      const ownsByUser = Boolean(req.actor?.id && customerRel?.user_id === req.actor.id);
      const ownsByGuest = Boolean(
        req.body.guest_email &&
          order.customer_email_snapshot.toLowerCase() === String(req.body.guest_email).trim().toLowerCase()
      );
      if (!ownsByUser && !ownsByGuest) {
        throw new AppError(403, 'FORBIDDEN', 'Order does not belong to this customer.');
      }

      const invoice = await getOrGenerateInvoiceForOrder(order.id, { isAdmin: true }).catch(() => null);
      const emailRes = await sendOrderConfirmationEmail({
        orderId: order.id,
        orderNumber: order.order_number,
        customerName: order.customer_name_snapshot,
        customerEmail: order.customer_email_snapshot,
        finalAmount: Number(order.final_amount),
        paymentStatus: order.payment_status,
        paymentMethod: 'cod',
        invoiceNumber: invoice?.invoice_number || null,
      }).catch(() => ({ sent: false }));

      res.status(200).json({
        success: true,
        data: { invoice_number: invoice?.invoice_number || null, email_sent: emailRes.sent },
      });
    } catch (err) {
      next(err);
    }
  }
);

paymentsRouter.post('/razorpay/webhook', async (req, res, next) => {
  try {
    const rawBody = (req as typeof req & { rawBody?: Buffer }).rawBody;
    if (!rawBody) {
      throw new AppError(400, 'MISSING_RAW_BODY', 'Raw webhook body unavailable.');
    }
    const signature = String(req.headers['x-razorpay-signature'] || '');
    const eventId = req.headers['x-razorpay-event-id']
      ? String(req.headers['x-razorpay-event-id'])
      : null;

    const data = await handleRazorpayWebhook({ rawBody, signature, eventId });
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

// ---------------- ADMIN PAYMENT & REFUND ENDPOINTS ----------------
paymentsRouter.get(
  '/admin',
  requireAuth,
  requireAdminPermission('payments', 'read'),
  async (req, res, next) => {
    try {
      const adminSupabase = getSupabaseAdminClient();
      if (!adminSupabase) {
        throw new AppError(503, 'ADMIN_DB_UNAVAILABLE', 'Server service role key is not configured.');
      }
      const status = String(req.query.status || 'all');
      const search = String(req.query.search || '').trim();
      const sortByRaw = String(req.query.sortBy || 'created_at');
      const sortBy = ['created_at', 'amount', 'status'].includes(sortByRaw)
        ? sortByRaw
        : 'created_at';
      const ascending = String(req.query.sortDir || 'desc').toLowerCase() === 'asc';

      let query = adminSupabase
        .from('payments')
        .select(
          `
          *,
          order:orders(id, order_number, order_status, payment_status, customer_name_snapshot, customer_email_snapshot, final_amount),
          refunds:payment_refunds(*),
          attempts:payment_attempts(*)
        `
        )
        .order(sortBy, { ascending })
        .limit(500);

      if (status !== 'all') {
        query = query.eq('status', status);
      }

      const { data, error } = await query;
      if (error) {
        throw new AppError(500, 'PAYMENTS_LOAD_FAILED', error.message);
      }

      let rows = data || [];
      if (search) {
        const needle = search.toLowerCase();
        rows = rows.filter((row) => {
          const orderRel = row.order as unknown as {
            order_number?: string;
            customer_name_snapshot?: string;
            customer_email_snapshot?: string;
          } | null;
          return [
            row.id,
            row.order_id,
            row.customer_id,
            row.razorpay_order_id,
            row.razorpay_payment_id,
            orderRel?.order_number,
            orderRel?.customer_name_snapshot,
            orderRel?.customer_email_snapshot,
          ]
            .filter(Boolean)
            .some((val) => String(val).toLowerCase().includes(needle));
        });
      }

      res.status(200).json({ success: true, data: rows });
    } catch (err) {
      next(err);
    }
  }
);

paymentsRouter.post(
  '/admin/:paymentId/reconcile',
  requireAuth,
  requireAdminPermission('payments', 'update'),
  async (req, res, next) => {
    try {
      const data = await reconcilePaymentWithRazorpay(String(req.params.paymentId));
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

paymentsRouter.post(
  '/admin/:paymentId/refund',
  requireAuth,
  requireAdminPermission('payments', 'update'),
  validateRequest({ body: refundSchema }),
  async (req: AuthenticatedRequest, res, next) => {
    try {
      if (!req.actor) {
        throw new AppError(401, 'UNAUTHORIZED', 'Authentication is required.');
      }
      const data = await issueRazorpayRefund({
        paymentId: String(req.params.paymentId),
        amountInr: req.body.amount,
        reason: req.body.reason,
        actorUserId: req.actor.id,
      });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);
