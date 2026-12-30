import crypto from 'node:crypto';
import { serverEnv } from '../config/env.js';
import { getSupabaseAdminClient } from '../config/supabase.js';
import { AppError } from '../middleware/errorHandler.js';
import { sendOrderConfirmationEmail } from './emailService.js';
import { getOrGenerateInvoiceForOrder } from './invoiceService.js';

export type InternalPaymentStatus =
  | 'created'
  | 'attempted'
  | 'authorized'
  | 'captured'
  | 'paid'
  | 'failed'
  | 'cancelled'
  | 'partially_refunded'
  | 'refunded';

/**
 * Explicit payment state-transition table (Part 2.4).
 * Prevents invalid state transitions such as downgrading a paid or refunded payment.
 */
export const ALLOWED_PAYMENT_TRANSITIONS: Record<string, readonly string[]> = {
  created: ['created', 'attempted', 'authorized', 'captured', 'paid', 'failed', 'cancelled'],
  attempted: ['attempted', 'authorized', 'captured', 'paid', 'failed', 'cancelled'],
  authorized: ['authorized', 'captured', 'paid', 'failed', 'cancelled'],
  captured: ['captured', 'paid', 'partially_refunded', 'refunded'],
  failed: ['failed', 'attempted', 'authorized', 'captured', 'paid'],
  cancelled: ['cancelled', 'attempted', 'authorized', 'captured', 'paid'],
  paid: ['paid', 'partially_refunded', 'refunded'],
  partially_refunded: ['partially_refunded', 'refunded'],
  refunded: ['refunded'],
};

export function normalizeInternalPaymentMethod(method: unknown): 'online' | 'cod' {
  const normalized = String(method ?? '').trim().toLowerCase();
  if (normalized === 'online' || normalized === 'razorpay') {
    return 'online';
  }
  if (normalized === 'cod') {
    return 'cod';
  }
  throw new AppError(
    400,
    'INVALID_PAYMENT_METHOD',
    'Missing or invalid payment method. Expected online (razorpay) or cod.'
  );
}

export function assertValidPaymentTransition(fromStatus: string, toStatus: string): void {
  const normalizedFrom = (fromStatus || 'created').toLowerCase();
  const normalizedTo = (toStatus || '').toLowerCase();
  const allowed = ALLOWED_PAYMENT_TRANSITIONS[normalizedFrom] || [];
  if (!allowed.includes(normalizedTo)) {
    throw new AppError(
      409,
      'INVALID_PAYMENT_STATE_TRANSITION',
      `Invalid payment status transition from "${normalizedFrom}" to "${normalizedTo}".`
    );
  }
}

export interface RazorpayPaymentEntity {
  id: string;
  order_id: string | null;
  amount: number;
  currency: string;
  status: string;
  method?: string;
  vpa?: string;
  bank?: string;
  wallet?: string;
  card?: {
    last4?: string;
    network?: string;
    type?: string;
  };
  error_code?: string | null;
  error_description?: string | null;
  notes?: Record<string, string>;
}

export interface RazorpayOrderEntity {
  id: string;
  amount: number;
  currency: string;
  receipt: string;
  status: string;
}

export interface RazorpayRefundEntity {
  id: string;
  payment_id: string;
  amount: number;
  currency: string;
  status: string;
}

function requireRazorpayCredentials(): { keyId: string; keySecret: string } {
  if (!serverEnv.RAZORPAY_KEY_ID || !serverEnv.RAZORPAY_KEY_SECRET) {
    throw new AppError(
      503,
      'RAZORPAY_NOT_CONFIGURED',
      'Razorpay API credentials are not configured on the backend.'
    );
  }
  return {
    keyId: serverEnv.RAZORPAY_KEY_ID,
    keySecret: serverEnv.RAZORPAY_KEY_SECRET,
  };
}

function buildRazorpayAuthHeader(keyId: string, keySecret: string): string {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`).toString('base64')}`;
}

export function timingSafeHexEquals(expectedHex: string, actualHex: string): boolean {
  const a = Buffer.from(expectedHex.trim().toLowerCase(), 'utf8');
  const b = Buffer.from(actualHex.trim().toLowerCase(), 'utf8');
  if (a.length === 0 || a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

/**
 * Verifies Razorpay Checkout signature: HMAC-SHA256(orderId + '|' + paymentId, keySecret).
 */
export function verifyRazorpayCheckoutSignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  keySecret?: string;
}): boolean {
  const secret = params.keySecret || serverEnv.RAZORPAY_KEY_SECRET;
  if (!secret) return false;
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${params.razorpayOrderId}|${params.razorpayPaymentId}`)
    .digest('hex');
  return timingSafeHexEquals(expected, params.razorpaySignature);
}

/**
 * Verifies Razorpay Webhook signature against exact raw request bytes.
 */
export function verifyRazorpayWebhookSignature(params: {
  rawBody: Buffer | string;
  signature: string;
  webhookSecret?: string;
}): boolean {
  const secret = params.webhookSecret || serverEnv.RAZORPAY_WEBHOOK_SECRET;
  if (!secret || !params.signature) return false;
  const expected = crypto.createHmac('sha256', secret).update(params.rawBody).digest('hex');
  return timingSafeHexEquals(expected, params.signature);
}

export function extractMaskedMethodDetails(
  payment: Partial<RazorpayPaymentEntity>
): Record<string, unknown> {
  return {
    method: payment.method || null,
    bank: payment.bank || null,
    wallet: payment.wallet || null,
    vpa_masked: payment.vpa ? payment.vpa.replace(/^(.{2})[^@]*(@.*)$/, '$1***$2') : null,
    card_last4: payment.card?.last4 || null,
    card_network: payment.card?.network || null,
    card_type: payment.card?.type || null,
  };
}

async function razorpayFetch<T>(
  path: string,
  init: { method?: string; body?: Record<string, unknown> } = {}
): Promise<T> {
  const { keyId, keySecret } = requireRazorpayCredentials();
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    method: init.method || 'GET',
    headers: {
      Authorization: buildRazorpayAuthHeader(keyId, keySecret),
      'Content-Type': 'application/json',
    },
    ...(init.body ? { body: JSON.stringify(init.body) } : {}),
    signal: AbortSignal.timeout(12000),
  });

  const payload = (await res.json().catch(() => ({}))) as T & {
    error?: { description?: string; code?: string };
  };

  if (!res.ok) {
    throw new AppError(
      502,
      'RAZORPAY_API_ERROR',
      payload?.error?.description || `Razorpay API returned HTTP ${res.status}.`
    );
  }

  return payload;
}

function assertOrderOwnership(
  order: {
    customer_email_snapshot: string;
    customer?: { id: string; user_id: string | null } | null;
  },
  actorUserId?: string | null,
  guestEmail?: string | null
): void {
  const ownerUserId = order.customer?.user_id || null;
  if (ownerUserId) {
    if (!actorUserId || actorUserId !== ownerUserId) {
      throw new AppError(403, 'FORBIDDEN', 'Order does not belong to the authenticated customer.');
    }
    return;
  }

  if (
    !guestEmail ||
    order.customer_email_snapshot.toLowerCase() !== guestEmail.trim().toLowerCase()
  ) {
    throw new AppError(
      403,
      'FORBIDDEN',
      'Order verification requires matching customer email.'
    );
  }
}

/**
 * Creates a Razorpay Order for an existing pending online VISTORA order.
 */
export async function createRazorpayOrderForCheckout(params: {
  orderId: string;
  actorUserId?: string | null;
  guestEmail?: string | null;
}) {
  const adminSupabase = getSupabaseAdminClient();
  if (!adminSupabase) {
    throw new AppError(503, 'ADMIN_DB_UNAVAILABLE', 'Server service role key is not configured.');
  }

  const { data: biz } = await adminSupabase
    .from('business_settings')
    .select('razorpay_enabled, store_name')
    .eq('id', 1)
    .maybeSingle();

  if (biz && biz.razorpay_enabled === false) {
    throw new AppError(400, 'RAZORPAY_DISABLED', 'Online payments are currently disabled.');
  }

  const { data: order, error: orderErr } = await adminSupabase
    .from('orders')
    .select(
      '*, customer:customer_profiles(id, user_id, full_name, email, phone), items:order_items(product_id, variant_id, quantity)'
    )
    .eq('id', params.orderId)
    .maybeSingle();

  if (orderErr || !order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  }

  const customerRel = order.customer as unknown as {
    id: string;
    user_id: string | null;
    full_name: string;
    email: string;
    phone: string | null;
  } | null;

  assertOrderOwnership(
    {
      customer_email_snapshot: order.customer_email_snapshot,
      customer: customerRel,
    },
    params.actorUserId,
    params.guestEmail
  );

  if (order.payment_method !== 'online') {
    throw new AppError(400, 'INVALID_PAYMENT_METHOD', 'Razorpay checkout is only valid for online orders.');
  }
  if (order.order_status === 'cancelled') {
    throw new AppError(400, 'ORDER_CANCELLED', 'Cannot pay for a cancelled order.');
  }
  if (order.payment_status === 'paid') {
    throw new AppError(409, 'ORDER_ALREADY_PAID', 'This order has already been paid.');
  }

  const amountPaise = Math.round(Number(order.final_amount) * 100);
  if (amountPaise <= 0) {
    throw new AppError(400, 'INVALID_ORDER_AMOUNT', 'Order payable amount must be greater than zero.');
  }

  const { keyId } = requireRazorpayCredentials();

  // Reuse an existing non-paid Razorpay order if one was already created for the exact amount
  const { data: existingPayment } = await adminSupabase
    .from('payments')
    .select('*')
    .eq('order_id', order.id)
    .in('status', ['created', 'attempted', 'failed'])
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  let rzpOrderId = existingPayment?.razorpay_order_id as string | undefined;

  if (!rzpOrderId || Number(existingPayment?.amount) !== Number(order.final_amount)) {
    const rzpOrder = await razorpayFetch<RazorpayOrderEntity>('/orders', {
      method: 'POST',
      body: {
        amount: amountPaise,
        currency: order.currency || 'INR',
        receipt: order.order_number,
        notes: {
          internal_order_id: order.id,
          order_number: order.order_number,
          customer_id: order.customer_id || '',
          user_id: customerRel?.user_id || '',
        },
      },
    });
    rzpOrderId = rzpOrder.id;

    const { data: insertedPay, error: payErr } = await adminSupabase
      .from('payments')
      .insert({
        order_id: order.id,
        customer_id: order.customer_id,
        user_id: customerRel?.user_id || null,
        gateway: 'razorpay',
        razorpay_order_id: rzpOrderId,
        amount: Number(order.final_amount),
        currency: order.currency || 'INR',
        status: 'created',
        raw_gateway_payload: {
          razorpay_order: rzpOrder,
          items: order.items || [],
        },
      })
      .select()
      .single();

    if (payErr) {
      throw new AppError(500, 'PAYMENT_RECORD_FAILED', payErr.message);
    }

    await adminSupabase.from('payment_attempts').insert({
      payment_id: insertedPay.id,
      order_id: order.id,
      attempt_number: 1,
      status: 'created',
      gateway_response: rzpOrder,
    });

    await adminSupabase
      .from('orders')
      .update({ razorpay_order_id: rzpOrderId })
      .eq('id', order.id);
  } else if (existingPayment) {
    const { count } = await adminSupabase
      .from('payment_attempts')
      .select('id', { count: 'exact', head: true })
      .eq('payment_id', existingPayment.id);

    await adminSupabase.from('payment_attempts').insert({
      payment_id: existingPayment.id,
      order_id: order.id,
      attempt_number: (count || 0) + 1,
      status: 'retried',
      gateway_response: { razorpay_order_id: rzpOrderId },
    });
  }

  return {
    key_id: keyId,
    razorpay_order_id: rzpOrderId,
    amount_paise: amountPaise,
    currency: order.currency || 'INR',
    order_id: order.id,
    order_number: order.order_number,
    store_name: biz?.store_name || 'VISTORA',
    prefill: {
      name: order.customer_name_snapshot,
      email: order.customer_email_snapshot,
      contact: order.customer_phone_snapshot || '',
    },
  };
}

/**
 * Marks a verified payment as PAID idempotently, updates order status, clears cart,
 * generates GST invoice, and sends confirmation email.
 */
export async function confirmVerifiedOrderPayment(params: {
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature?: string | null;
  rzpPayment: RazorpayPaymentEntity;
  source: 'checkout_verify' | 'webhook' | 'admin_reconcile';
}) {
  const adminSupabase = getSupabaseAdminClient();
  if (!adminSupabase) {
    throw new AppError(503, 'ADMIN_DB_UNAVAILABLE', 'Server service role key is not configured.');
  }

  const { data: order, error: orderErr } = await adminSupabase
    .from('orders')
    .select('*, customer:customer_profiles(id, user_id)')
    .eq('id', params.orderId)
    .single();

  if (orderErr || !order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  }

  const expectedPaise = Math.round(Number(order.final_amount) * 100);
  if (Number(params.rzpPayment.amount) !== expectedPaise) {
    throw new AppError(
      400,
      'PAYMENT_AMOUNT_MISMATCH',
      `Gateway amount (${params.rzpPayment.amount}) does not match order amount (${expectedPaise}).`
    );
  }
  if ((params.rzpPayment.currency || 'INR').toUpperCase() !== (order.currency || 'INR').toUpperCase()) {
    throw new AppError(400, 'PAYMENT_CURRENCY_MISMATCH', 'Payment currency mismatch.');
  }
  if (params.rzpPayment.order_id && params.rzpPayment.order_id !== params.razorpayOrderId) {
    throw new AppError(400, 'RAZORPAY_ORDER_MISMATCH', 'Payment does not belong to this Razorpay order.');
  }

  // Idempotency guard: if already paid, ensure invoice exists and return without duplicating
  if (order.payment_status === 'paid') {
    const invoice = await getOrGenerateInvoiceForOrder(order.id, { isAdmin: true }).catch(() => null);
    return {
      already_paid: true,
      order_id: order.id,
      order_number: order.order_number,
      payment_status: order.payment_status,
      order_status: order.order_status,
      razorpay_payment_id: order.razorpay_payment_id || params.razorpayPaymentId,
      invoice_number: invoice?.invoice_number || null,
    };
  }

  const { data: biz } = await adminSupabase
    .from('business_settings')
    .select('auto_confirm_paid_orders, auto_generate_invoice_on_paid')
    .eq('id', 1)
    .maybeSingle();

  const shouldConfirm = biz?.auto_confirm_paid_orders !== false;
  const shouldInvoice = biz?.auto_generate_invoice_on_paid !== false;
  const nowIso = new Date().toISOString();
  const methodDetails = extractMaskedMethodDetails(params.rzpPayment);

  // Upsert / update payments row
  const { data: existingPay } = await adminSupabase
    .from('payments')
    .select('id, status')
    .eq('razorpay_order_id', params.razorpayOrderId)
    .maybeSingle();

  if (existingPay) {
    assertValidPaymentTransition(existingPay.status || 'created', 'paid');
    await adminSupabase
      .from('payments')
      .update({
        razorpay_payment_id: params.razorpayPaymentId,
        ...(params.razorpaySignature ? { razorpay_signature: params.razorpaySignature } : {}),
        payment_method_type: params.rzpPayment.method || null,
        method_details: methodDetails,
        status: 'paid',
        verified_server_side: true,
        failure_reason: null,
        raw_gateway_payload: params.rzpPayment,
        paid_at: nowIso,
      })
      .eq('id', existingPay.id);
  } else {
    const customerRel = order.customer as unknown as { id: string; user_id: string | null } | null;
    await adminSupabase.from('payments').insert({
      order_id: order.id,
      customer_id: order.customer_id,
      user_id: customerRel?.user_id || null,
      gateway: 'razorpay',
      razorpay_order_id: params.razorpayOrderId,
      razorpay_payment_id: params.razorpayPaymentId,
      razorpay_signature: params.razorpaySignature || null,
      payment_method_type: params.rzpPayment.method || null,
      method_details: methodDetails,
      amount: Number(order.final_amount),
      currency: order.currency || 'INR',
      status: 'paid',
      verified_server_side: true,
      raw_gateway_payload: params.rzpPayment,
      paid_at: nowIso,
    });
  }

  const nextOrderStatus =
    shouldConfirm && order.order_status === 'placed' ? 'confirmed' : order.order_status;

  const { data: updatedOrder, error: updErr } = await adminSupabase
    .from('orders')
    .update({
      payment_status: 'paid',
      order_status: nextOrderStatus,
      razorpay_order_id: params.razorpayOrderId,
      razorpay_payment_id: params.razorpayPaymentId,
      paid_at: nowIso,
      ...(nextOrderStatus === 'confirmed' ? { confirmed_at: nowIso } : {}),
    })
    .eq('id', order.id)
    .select()
    .single();

  if (updErr || !updatedOrder) {
    throw new AppError(500, 'ORDER_UPDATE_FAILED', updErr?.message || 'Unable to update paid order.');
  }

  if (nextOrderStatus !== order.order_status) {
    await adminSupabase.from('order_status_history').insert({
      order_id: order.id,
      previous_status: order.order_status,
      new_status: nextOrderStatus,
      comment: `Razorpay payment ${params.razorpayPaymentId} verified (${params.source})`,
    });
  }

  await adminSupabase.from('admin_notifications').insert({
    title: 'Payment Verified (PAID)',
    message: `Order ${order.order_number} paid via Razorpay (${params.razorpayPaymentId}) for INR ${order.final_amount}.`,
    severity: 'success',
    entity_type: 'order',
    entity_id: order.id,
  });

  // Clear authenticated customer's persistent cart upon confirmed payment
  const customerRel = order.customer as unknown as { id: string; user_id: string | null } | null;
  if (customerRel?.user_id) {
    const { data: userCart } = await adminSupabase
      .from('carts')
      .select('id')
      .eq('user_id', customerRel.user_id)
      .maybeSingle();
    if (userCart?.id) {
      await adminSupabase.from('cart_items').delete().eq('cart_id', userCart.id);
    }
  }

  let invoiceNumber: string | null = null;
  if (shouldInvoice) {
    const inv = await getOrGenerateInvoiceForOrder(order.id, { isAdmin: true }).catch(() => null);
    invoiceNumber = inv?.invoice_number || null;
  }

  await sendOrderConfirmationEmail({
    orderId: order.id,
    orderNumber: order.order_number,
    customerName: order.customer_name_snapshot,
    customerEmail: order.customer_email_snapshot,
    finalAmount: Number(order.final_amount),
    paymentStatus: 'paid',
    paymentMethod: order.payment_method,
    razorpayPaymentId: params.razorpayPaymentId,
    invoiceNumber,
  }).catch((err) => {
    console.warn('Confirmation email skipped/failed:', err);
  });

  return {
    already_paid: false,
    order_id: updatedOrder.id,
    order_number: updatedOrder.order_number,
    payment_status: updatedOrder.payment_status,
    order_status: updatedOrder.order_status,
    razorpay_payment_id: params.razorpayPaymentId,
    invoice_number: invoiceNumber,
  };
}

/**
 * Verifies Razorpay Checkout response server-side by validating signature + fetching Razorpay API.
 */
export async function verifyAndConfirmCheckoutPayment(params: {
  orderId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  actorUserId?: string | null;
  guestEmail?: string | null;
}) {
  const adminSupabase = getSupabaseAdminClient();
  if (!adminSupabase) {
    throw new AppError(503, 'ADMIN_DB_UNAVAILABLE', 'Server service role key is not configured.');
  }

  const { data: order } = await adminSupabase
    .from('orders')
    .select('id, order_number, customer_email_snapshot, final_amount, currency, customer:customer_profiles(id, user_id)')
    .eq('id', params.orderId)
    .maybeSingle();

  if (!order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  }

  const customerRel = order.customer as unknown as { id: string; user_id: string | null } | null;
  assertOrderOwnership(
    {
      customer_email_snapshot: order.customer_email_snapshot,
      customer: customerRel,
    },
    params.actorUserId,
    params.guestEmail
  );

  const sigValid = verifyRazorpayCheckoutSignature({
    razorpayOrderId: params.razorpayOrderId,
    razorpayPaymentId: params.razorpayPaymentId,
    razorpaySignature: params.razorpaySignature,
  });

  if (!sigValid) {
    throw new AppError(400, 'INVALID_PAYMENT_SIGNATURE', 'Razorpay payment signature verification failed.');
  }

  let rzpPayment = await razorpayFetch<RazorpayPaymentEntity>(
    `/payments/${encodeURIComponent(params.razorpayPaymentId)}`
  );

  if (rzpPayment.status === 'authorized') {
    rzpPayment = await razorpayFetch<RazorpayPaymentEntity>(
      `/payments/${encodeURIComponent(params.razorpayPaymentId)}/capture`,
      {
        method: 'POST',
        body: {
          amount: Math.round(Number(order.final_amount) * 100),
          currency: order.currency || 'INR',
        },
      }
    );
  }

  if (rzpPayment.status !== 'captured') {
    throw new AppError(
      400,
      'PAYMENT_NOT_CAPTURED',
      `Payment is in status "${rzpPayment.status}" and has not been captured.`
    );
  }

  return confirmVerifiedOrderPayment({
    orderId: order.id,
    razorpayOrderId: params.razorpayOrderId,
    razorpayPaymentId: params.razorpayPaymentId,
    razorpaySignature: params.razorpaySignature,
    rzpPayment,
    source: 'checkout_verify',
  });
}

/**
 * Records a failed or customer-cancelled Razorpay payment attempt safely without deleting the order.
 */
export async function recordCheckoutPaymentFailure(params: {
  orderId: string;
  razorpayOrderId?: string | null;
  razorpayPaymentId?: string | null;
  status: 'failed' | 'cancelled';
  reason?: string | null;
  errorCode?: string | null;
  actorUserId?: string | null;
  guestEmail?: string | null;
}) {
  const adminSupabase = getSupabaseAdminClient();
  if (!adminSupabase) {
    throw new AppError(503, 'ADMIN_DB_UNAVAILABLE', 'Server service role key is not configured.');
  }

  const { data: order } = await adminSupabase
    .from('orders')
    .select('id, payment_status, customer_email_snapshot, customer:customer_profiles(id, user_id)')
    .eq('id', params.orderId)
    .maybeSingle();

  if (!order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  }

  const customerRel = order.customer as unknown as { id: string; user_id: string | null } | null;
  assertOrderOwnership(
    {
      customer_email_snapshot: order.customer_email_snapshot,
      customer: customerRel,
    },
    params.actorUserId,
    params.guestEmail
  );

  // Never downgrade an order that was already verified as paid (e.g. via webhook)
  if (order.payment_status === 'paid') {
    return { already_paid: true, payment_status: 'paid' };
  }

  const { data: payRow } = await adminSupabase
    .from('payments')
    .select('id')
    .eq('order_id', order.id)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (payRow) {
    await adminSupabase
      .from('payments')
      .update({
        status: params.status,
        ...(params.razorpayPaymentId ? { razorpay_payment_id: params.razorpayPaymentId } : {}),
        failure_reason: params.reason || (params.status === 'cancelled' ? 'Cancelled by customer' : 'Payment failed'),
      })
      .eq('id', payRow.id);

    await adminSupabase.from('payment_attempts').insert({
      payment_id: payRow.id,
      order_id: order.id,
      attempt_number: 1,
      status: params.status,
      error_code: params.errorCode || null,
      error_description: params.reason || null,
    });
  }

  if (params.status === 'failed') {
    await adminSupabase
      .from('orders')
      .update({ payment_status: 'failed' })
      .eq('id', order.id)
      .neq('payment_status', 'paid');
  }

  return {
    already_paid: false,
    payment_status: params.status === 'failed' ? 'failed' : order.payment_status,
  };
}

/**
 * Processes Razorpay webhook events idempotently after HMAC-SHA256 raw-body signature verification.
 */
export async function handleRazorpayWebhook(params: {
  rawBody: Buffer | string;
  signature: string;
  eventId?: string | null;
}) {
  const sigOk = verifyRazorpayWebhookSignature({
    rawBody: params.rawBody,
    signature: params.signature,
  });

  if (!sigOk) {
    throw new AppError(400, 'INVALID_WEBHOOK_SIGNATURE', 'Invalid Razorpay webhook signature.');
  }

  const adminSupabase = getSupabaseAdminClient();
  if (!adminSupabase) {
    throw new AppError(503, 'ADMIN_DB_UNAVAILABLE', 'Server service role key is not configured.');
  }

  const rawText = typeof params.rawBody === 'string' ? params.rawBody : params.rawBody.toString('utf8');
  const event = JSON.parse(rawText) as {
    event: string;
    payload?: {
      payment?: { entity?: RazorpayPaymentEntity };
      refund?: { entity?: RazorpayRefundEntity };
    };
  };

  const derivedEventId =
    params.eventId?.trim() ||
    crypto.createHash('sha256').update(rawText).digest('hex');

  const payEntity = event.payload?.payment?.entity;
  const refundEntity = event.payload?.refund?.entity;

  // Idempotency lock via unique event_id
  const { data: existingEvent } = await adminSupabase
    .from('payment_webhook_events')
    .select('id, processing_status')
    .eq('event_id', derivedEventId)
    .maybeSingle();

  if (existingEvent && existingEvent.processing_status === 'processed') {
    return { status: 'ignored_duplicate', event_id: derivedEventId };
  }

  if (!existingEvent) {
    await adminSupabase.from('payment_webhook_events').insert({
      gateway: 'razorpay',
      event_id: derivedEventId,
      event_type: event.event,
      razorpay_order_id: payEntity?.order_id || null,
      razorpay_payment_id: payEntity?.id || refundEntity?.payment_id || null,
      signature_verified: true,
      processing_status: 'received',
      payload: event,
    });
  }

  try {
    if ((event.event === 'payment.captured' || event.event === 'order.paid') && payEntity?.order_id) {
      const { data: payRow } = await adminSupabase
        .from('payments')
        .select('order_id')
        .eq('razorpay_order_id', payEntity.order_id)
        .maybeSingle();

      const internalOrderId = payRow?.order_id || payEntity.notes?.internal_order_id;
      if (internalOrderId) {
        await confirmVerifiedOrderPayment({
          orderId: internalOrderId,
          razorpayOrderId: payEntity.order_id,
          razorpayPaymentId: payEntity.id,
          rzpPayment: payEntity,
          source: 'webhook',
        });
      }
    } else if (event.event === 'payment.failed' && payEntity?.order_id) {
      const { data: payRow } = await adminSupabase
        .from('payments')
        .select('id, order_id')
        .eq('razorpay_order_id', payEntity.order_id)
        .maybeSingle();

      if (payRow) {
        await adminSupabase
          .from('payments')
          .update({
            status: 'failed',
            razorpay_payment_id: payEntity.id,
            failure_reason: payEntity.error_description || payEntity.error_code || 'Payment failed',
            raw_gateway_payload: payEntity,
          })
          .eq('id', payRow.id)
          .neq('status', 'paid');

        await adminSupabase
          .from('orders')
          .update({ payment_status: 'failed' })
          .eq('id', payRow.order_id)
          .neq('payment_status', 'paid');
      }
    } else if (
      (event.event === 'refund.processed' || event.event === 'refund.created' || event.event === 'refund.failed') &&
      refundEntity
    ) {
      const { data: payRow } = await adminSupabase
        .from('payments')
        .select('id, order_id, amount')
        .eq('razorpay_payment_id', refundEntity.payment_id)
        .maybeSingle();

      if (payRow) {
        const refundStatus =
          refundEntity.status === 'processed'
            ? 'processed'
            : refundEntity.status === 'failed'
              ? 'failed'
              : 'pending';
        const refundInr = Number(refundEntity.amount) / 100;

        await adminSupabase.from('payment_refunds').upsert(
          {
            payment_id: payRow.id,
            order_id: payRow.order_id,
            razorpay_refund_id: refundEntity.id,
            amount: refundInr,
            currency: refundEntity.currency || 'INR',
            status: refundStatus,
            gateway_payload: refundEntity,
            ...(refundStatus === 'processed' ? { processed_at: new Date().toISOString() } : {}),
          },
          { onConflict: 'razorpay_refund_id' }
        );

        if (refundStatus === 'processed') {
          const isFull = refundInr >= Number(payRow.amount);
          const nextPayStatus = isFull ? 'refunded' : 'partially_refunded';
          await adminSupabase.from('payments').update({ status: nextPayStatus }).eq('id', payRow.id);
          await adminSupabase.from('orders').update({ payment_status: nextPayStatus }).eq('id', payRow.order_id);
        }
      }
    }

    await adminSupabase
      .from('payment_webhook_events')
      .update({ processing_status: 'processed', processed_at: new Date().toISOString() })
      .eq('event_id', derivedEventId);

    return { status: 'processed', event_id: derivedEventId };
  } catch (err) {
    await adminSupabase
      .from('payment_webhook_events')
      .update({
        processing_status: 'failed',
        error_message: err instanceof Error ? err.message : 'Webhook processing failed',
      })
      .eq('event_id', derivedEventId);
    throw err;
  }
}

/**
 * Admin: fetches live Razorpay order/payments status and reconciles a pending/failed order.
 */
export async function reconcilePaymentWithRazorpay(paymentId: string) {
  const adminSupabase = getSupabaseAdminClient();
  if (!adminSupabase) {
    throw new AppError(503, 'ADMIN_DB_UNAVAILABLE', 'Server service role key is not configured.');
  }

  const { data: payRow } = await adminSupabase
    .from('payments')
    .select('*')
    .eq('id', paymentId)
    .maybeSingle();

  if (!payRow || !payRow.razorpay_order_id) {
    throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Razorpay payment record not found.');
  }

  const list = await razorpayFetch<{ items: RazorpayPaymentEntity[] }>(
    `/orders/${encodeURIComponent(payRow.razorpay_order_id)}/payments`
  );

  const captured = (list.items || []).find((p) => p.status === 'captured');
  if (captured) {
    return confirmVerifiedOrderPayment({
      orderId: payRow.order_id,
      razorpayOrderId: payRow.razorpay_order_id,
      razorpayPaymentId: captured.id,
      rzpPayment: captured,
      source: 'admin_reconcile',
    });
  }

  const authorized = (list.items || []).find((p) => p.status === 'authorized');
  if (authorized) {
    const capturedNow = await razorpayFetch<RazorpayPaymentEntity>(
      `/payments/${encodeURIComponent(authorized.id)}/capture`,
      {
        method: 'POST',
        body: {
          amount: Math.round(Number(payRow.amount) * 100),
          currency: payRow.currency || 'INR',
        },
      }
    );
    if (capturedNow.status === 'captured') {
      return confirmVerifiedOrderPayment({
        orderId: payRow.order_id,
        razorpayOrderId: payRow.razorpay_order_id,
        razorpayPaymentId: capturedNow.id,
        rzpPayment: capturedNow,
        source: 'admin_reconcile',
      });
    }
  }

  return {
    reconciled: false,
    message: 'No captured payment found on Razorpay for this order yet.',
    gateway_payments: (list.items || []).map((p) => ({ id: p.id, status: p.status })),
  };
}

/**
 * Admin: issues a full or partial Razorpay refund and records audit trails.
 */
export async function issueRazorpayRefund(params: {
  paymentId: string;
  amountInr?: number;
  reason?: string;
  actorUserId: string;
}) {
  const adminSupabase = getSupabaseAdminClient();
  if (!adminSupabase) {
    throw new AppError(503, 'ADMIN_DB_UNAVAILABLE', 'Server service role key is not configured.');
  }

  const { data: payRow } = await adminSupabase
    .from('payments')
    .select('*')
    .eq('id', params.paymentId)
    .maybeSingle();

  if (!payRow || !payRow.razorpay_payment_id) {
    throw new AppError(404, 'PAYMENT_NOT_FOUND', 'Captured Razorpay payment ID not found.');
  }
  if (!['paid', 'partially_refunded'].includes(payRow.status)) {
    throw new AppError(400, 'REFUND_NOT_ALLOWED', 'Only paid transactions can be refunded.');
  }

  const { data: existingRefunds, error: existingRefErr } = await adminSupabase
    .from('payment_refunds')
    .select('id, amount, status')
    .eq('payment_id', payRow.id)
    .neq('status', 'failed');

  if (existingRefErr) {
    throw new AppError(500, 'REFUND_LOOKUP_FAILED', existingRefErr.message);
  }

  if ((existingRefunds || []).some((r) => r.status === 'pending')) {
    throw new AppError(
      409,
      'REFUND_ALREADY_PENDING',
      'A refund is already pending for this payment. Wait for completion before issuing another.'
    );
  }

  const alreadyRefunded = (existingRefunds || []).reduce((sum, r) => sum + Number(r.amount || 0), 0);
  const remainingRefundable = Number((Number(payRow.amount) - alreadyRefunded).toFixed(2));
  if (remainingRefundable <= 0) {
    throw new AppError(409, 'ALREADY_FULLY_REFUNDED', 'This payment has already been fully refunded.');
  }

  const refundAmount = params.amountInr ?? remainingRefundable;
  if (refundAmount <= 0 || refundAmount > remainingRefundable) {
    throw new AppError(
      400,
      'INVALID_REFUND_AMOUNT',
      `Refund amount must be between INR 0.01 and remaining refundable balance INR ${remainingRefundable.toFixed(2)}.`
    );
  }

  const rzpRefund = await razorpayFetch<RazorpayRefundEntity>(
    `/payments/${encodeURIComponent(payRow.razorpay_payment_id)}/refund`,
    {
      method: 'POST',
      body: {
        amount: Math.round(refundAmount * 100),
        notes: {
          reason: params.reason || 'Admin refund via VISTORA Console',
          internal_order_id: payRow.order_id,
        },
      },
    }
  );

  const refundStatus = rzpRefund.status === 'processed' ? 'processed' : 'pending';
  const { data: refundRecord, error: refErr } = await adminSupabase
    .from('payment_refunds')
    .insert({
      payment_id: payRow.id,
      order_id: payRow.order_id,
      razorpay_refund_id: rzpRefund.id,
      amount: refundAmount,
      currency: rzpRefund.currency || 'INR',
      reason: params.reason || 'Admin refund',
      status: refundStatus,
      initiated_by: params.actorUserId,
      gateway_payload: rzpRefund,
      ...(refundStatus === 'processed' ? { processed_at: new Date().toISOString() } : {}),
    })
    .select()
    .single();

  if (refErr) {
    throw new AppError(500, 'REFUND_RECORD_FAILED', refErr.message);
  }

  const { data: allRefunds } = await adminSupabase
    .from('payment_refunds')
    .select('amount, status')
    .eq('payment_id', payRow.id)
    .neq('status', 'failed');

  const totalRefunded = Number(
    (allRefunds || []).reduce((sum, r) => sum + Number(r.amount || 0), 0).toFixed(2)
  );
  const nextPayStatus = totalRefunded >= Number(payRow.amount) ? 'refunded' : 'partially_refunded';
  assertValidPaymentTransition(payRow.status, nextPayStatus);

  await adminSupabase.from('payments').update({ status: nextPayStatus }).eq('id', payRow.id);
  await adminSupabase.from('orders').update({ payment_status: nextPayStatus }).eq('id', payRow.order_id);

  // Record audit log directly using service-role actor metadata (RPC log_admin_activity checks auth.uid())
  const { data: actorProfile } = await adminSupabase
    .from('profiles')
    .select('email')
    .eq('id', params.actorUserId)
    .maybeSingle();

  await adminSupabase.from('admin_activity_logs').insert({
    actor_id: params.actorUserId,
    actor_email: actorProfile?.email || null,
    action_type: 'payment_refund_issued',
    entity_type: 'payment',
    entity_id: payRow.id,
    summary: `Issued INR ${refundAmount.toFixed(2)} refund (${rzpRefund.id})`,
    metadata: { order_id: payRow.order_id, razorpay_refund_id: rzpRefund.id, refund_status: refundStatus },
  });

  return { refund: refundRecord, payment_status: nextPayStatus };
}
