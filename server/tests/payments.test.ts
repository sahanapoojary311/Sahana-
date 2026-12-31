import crypto from 'node:crypto';
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { serverEnv } from '../src/config/env.js';
import * as supabaseConfig from '../src/config/supabase.js';
import {
  assertValidPaymentTransition,
  confirmVerifiedOrderPayment,
  createRazorpayOrderForCheckout,
  extractMaskedMethodDetails,
  issueRazorpayRefund,
  normalizeInternalPaymentMethod,
  verifyAndConfirmCheckoutPayment,
  verifyRazorpayCheckoutSignature,
  verifyRazorpayWebhookSignature,
} from '../src/services/razorpayService.js';

describe('Razorpay signature verification & masking utilities', () => {
  it('verifies valid checkout HMAC-SHA256 signature and rejects tampered values', () => {
    const keySecret = 'rzp_test_secret_12345';
    const razorpayOrderId = 'order_Q123456789';
    const razorpayPaymentId = 'pay_Q987654321';
    const validSignature = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    expect(
      verifyRazorpayCheckoutSignature({
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature: validSignature,
        keySecret,
      })
    ).toBe(true);

    expect(
      verifyRazorpayCheckoutSignature({
        razorpayOrderId,
        razorpayPaymentId: 'pay_TAMPERED',
        razorpaySignature: validSignature,
        keySecret,
      })
    ).toBe(false);

    expect(
      verifyRazorpayCheckoutSignature({
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature: 'deadbeef',
        keySecret,
      })
    ).toBe(false);
  });

  it('verifies Razorpay webhook HMAC-SHA256 against raw request bytes', () => {
    const webhookSecret = 'whsec_test_99999';
    const rawBody = Buffer.from(
      JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_1' } } } }),
      'utf8'
    );
    const signature = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');

    expect(verifyRazorpayWebhookSignature({ rawBody, signature, webhookSecret })).toBe(true);
    expect(
      verifyRazorpayWebhookSignature({
        rawBody: Buffer.from(`${rawBody.toString('utf8')} `, 'utf8'),
        signature,
        webhookSecret,
      })
    ).toBe(false);
  });

  it('masks sensitive payment method metadata cleanly', () => {
    expect(
      extractMaskedMethodDetails({
        method: 'upi',
        vpa: 'ananya.sharma@okhdfcbank',
      })
    ).toEqual({
      method: 'upi',
      bank: null,
      wallet: null,
      vpa_masked: 'an***@okhdfcbank',
      card_last4: null,
      card_network: null,
      card_type: null,
    });

    expect(
      extractMaskedMethodDetails({
        method: 'card',
        card: { last4: '4242', network: 'Visa', type: 'credit' },
      })
    ).toEqual({
      method: 'card',
      bank: null,
      wallet: null,
      vpa_masked: null,
      card_last4: '4242',
      card_network: 'Visa',
      card_type: 'credit',
    });
  });
});

describe('Payment HTTP routes', () => {
  const originalWebhookSecret = serverEnv.RAZORPAY_WEBHOOK_SECRET;

  afterEach(() => {
    serverEnv.RAZORPAY_WEBHOOK_SECRET = originalWebhookSecret;
    vi.restoreAllMocks();
  });

  it('rejects /api/payments/razorpay/webhook with 400 when signature is invalid', async () => {
    serverEnv.RAZORPAY_WEBHOOK_SECRET = 'whsec_unit_test_secret';
    const app = createApp();

    const response = await request(app)
      .post('/api/payments/razorpay/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', 'invalid_hex_sig')
      .send(JSON.stringify({ event: 'payment.captured' }));

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.error.code).toBe('INVALID_WEBHOOK_SIGNATURE');
  });

  it('returns 200 ignored_duplicate on duplicate verified webhook event_id', async () => {
    const webhookSecret = 'whsec_unit_test_secret';
    serverEnv.RAZORPAY_WEBHOOK_SECRET = webhookSecret;

    const fakeAdminClient = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn(async () => ({
              data: { id: 'row-1', processing_status: 'processed' },
              error: null,
            })),
          })),
        })),
      })),
    };

    vi.spyOn(supabaseConfig, 'getSupabaseAdminClient').mockReturnValue(
      fakeAdminClient as unknown as ReturnType<typeof supabaseConfig.getSupabaseAdminClient>
    );

    const payload = JSON.stringify({
      event: 'order.paid',
      payload: { payment: { entity: { id: 'pay_dup_1', order_id: 'order_dup_1', amount: 99900, currency: 'INR', status: 'captured' } } },
    });
    const validSig = crypto.createHmac('sha256', webhookSecret).update(payload).digest('hex');

    const app = createApp();
    const response = await request(app)
      .post('/api/payments/razorpay/webhook')
      .set('Content-Type', 'application/json')
      .set('x-razorpay-signature', validSig)
      .set('x-razorpay-event-id', 'evt_dup_123')
      .send(payload);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      data: {
        status: 'ignored_duplicate',
        event_id: 'evt_dup_123',
      },
    });
  });

  it('requires order_id UUID on /api/payments/razorpay/create-order', async () => {
    const app = createApp();
    const response = await request(app)
      .post('/api/payments/razorpay/create-order')
      .send({ order_id: 'not-a-uuid' });

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });

  it('allows same-host Origin via CORS on /api/payments/razorpay/create-order', async () => {
    const app = createApp();
    const response = await request(app)
      .post('/api/payments/razorpay/create-order')
      .set('Host', 'vistora-preview.vercel.app')
      .set('Origin', 'https://vistora-preview.vercel.app')
      .send({ order_id: 'not-a-uuid' });

    expect(response.status).toBe(400);
    expect(response.headers['access-control-allow-origin']).toBe('https://vistora-preview.vercel.app');
  });
});

describe('Payment state transitions, verification & refund guards', () => {
  const originalKeySecret = serverEnv.RAZORPAY_KEY_SECRET;

  afterEach(() => {
    serverEnv.RAZORPAY_KEY_SECRET = originalKeySecret;
    vi.restoreAllMocks();
  });

  it('enforces valid payment status transitions and blocks invalid downgrades', () => {
    expect(() => assertValidPaymentTransition('created', 'paid')).not.toThrow();
    expect(() => assertValidPaymentTransition('failed', 'paid')).not.toThrow();
    expect(() => assertValidPaymentTransition('paid', 'partially_refunded')).not.toThrow();
    expect(() => assertValidPaymentTransition('partially_refunded', 'refunded')).not.toThrow();

    expect(() => assertValidPaymentTransition('refunded', 'paid')).toThrow(
      /Invalid payment status transition/i
    );
    expect(() => assertValidPaymentTransition('paid', 'failed')).toThrow(
      /Invalid payment status transition/i
    );
  });

  it('rejects confirmVerifiedOrderPayment on amount or currency mismatch and guards paid idempotency', async () => {
    const mockOrder = {
      id: '11111111-1111-1111-1111-111111111111',
      order_number: 'VIS-2026-0100',
      final_amount: 1000,
      currency: 'INR',
      payment_status: 'pending',
      order_status: 'placed',
      customer_email_snapshot: 'buyer@example.com',
      customer_name_snapshot: 'Buyer',
      customer_id: 'cust-1',
      customer: { id: 'cust-1', user_id: 'user-1' },
    };

    const fakeAdminClient = {
      from: vi.fn((table: string) => {
        if (table === 'orders') {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(async () => ({ data: mockOrder, error: null })),
              })),
            })),
          };
        }
        return {};
      }),
    };

    vi.spyOn(supabaseConfig, 'getSupabaseAdminClient').mockReturnValue(
      fakeAdminClient as unknown as ReturnType<typeof supabaseConfig.getSupabaseAdminClient>
    );

    await expect(
      confirmVerifiedOrderPayment({
        orderId: mockOrder.id,
        razorpayOrderId: 'order_123',
        razorpayPaymentId: 'pay_123',
        rzpPayment: {
          id: 'pay_123',
          order_id: 'order_123',
          amount: 50000,
          currency: 'INR',
          status: 'captured',
        },
        source: 'checkout_verify',
      })
    ).rejects.toThrow(/does not match order amount/i);

    await expect(
      confirmVerifiedOrderPayment({
        orderId: mockOrder.id,
        razorpayOrderId: 'order_123',
        razorpayPaymentId: 'pay_123',
        rzpPayment: {
          id: 'pay_123',
          order_id: 'order_123',
          amount: 100000,
          currency: 'USD',
          status: 'captured',
        },
        source: 'checkout_verify',
      })
    ).rejects.toThrow(/currency mismatch/i);

    mockOrder.payment_status = 'paid';
    const paidAdminClient = {
      from: vi.fn((table: string) => {
        if (table === 'orders') {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                single: vi.fn(async () => ({ data: mockOrder, error: null })),
                maybeSingle: vi.fn(async () => ({ data: mockOrder, error: null })),
              })),
            })),
          };
        }
        if (table === 'invoices') {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn(async () => ({
                  data: { invoice_number: 'VIS-26-27-00001' },
                  error: null,
                })),
              })),
            })),
          };
        }
        if (table === 'business_settings' || table === 'business_tax_settings') {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn(async () => ({ data: null, error: null })),
              })),
            })),
          };
        }
        return {};
      }),
    };
    vi.spyOn(supabaseConfig, 'getSupabaseAdminClient').mockReturnValue(
      paidAdminClient as unknown as ReturnType<typeof supabaseConfig.getSupabaseAdminClient>
    );

    const idempotentResult = await confirmVerifiedOrderPayment({
      orderId: mockOrder.id,
      razorpayOrderId: 'order_123',
      razorpayPaymentId: 'pay_123',
      rzpPayment: {
        id: 'pay_123',
        order_id: 'order_123',
        amount: 100000,
        currency: 'INR',
        status: 'captured',
      },
      source: 'webhook',
    });

    expect(idempotentResult.already_paid).toBe(true);
    expect(idempotentResult.payment_status).toBe('paid');
  });

  it('rejects verifyAndConfirmCheckoutPayment when customer does not own the order', async () => {
    const fakeAdminClient = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn(async () => ({
              data: {
                id: '11111111-1111-1111-1111-111111111111',
                order_number: 'VIS-2026-0101',
                customer_email_snapshot: 'owner@example.com',
                final_amount: 999,
                currency: 'INR',
                customer: { id: 'cust-1', user_id: 'owner-user-uuid' },
              },
              error: null,
            })),
          })),
        })),
      })),
    };

    vi.spyOn(supabaseConfig, 'getSupabaseAdminClient').mockReturnValue(
      fakeAdminClient as unknown as ReturnType<typeof supabaseConfig.getSupabaseAdminClient>
    );

    await expect(
      verifyAndConfirmCheckoutPayment({
        orderId: '11111111-1111-1111-1111-111111111111',
        razorpayOrderId: 'order_abc',
        razorpayPaymentId: 'pay_abc',
        razorpaySignature: 'sig',
        actorUserId: 'different-user-uuid',
      })
    ).rejects.toThrow(/does not belong to the authenticated customer/i);
  });

  it('prevents over-refunding beyond remaining balance and blocks duplicate pending refunds', async () => {
    let refundsData: Array<{ id: string; amount: number; status: string }> = [
      { id: 'ref-1', amount: 400, status: 'processed' },
    ];

    const fakeAdminClient = {
      from: vi.fn((table: string) => {
        if (table === 'payments') {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn(async () => ({
                  data: {
                    id: 'pay-row-1',
                    order_id: 'ord-1',
                    razorpay_payment_id: 'pay_rzp_1',
                    amount: 1000,
                    status: 'partially_refunded',
                  },
                  error: null,
                })),
              })),
            })),
          };
        }
        if (table === 'payment_refunds') {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                neq: vi.fn(async () => ({ data: refundsData, error: null })),
              })),
            })),
          };
        }
        return {};
      }),
    };

    vi.spyOn(supabaseConfig, 'getSupabaseAdminClient').mockReturnValue(
      fakeAdminClient as unknown as ReturnType<typeof supabaseConfig.getSupabaseAdminClient>
    );

    // Remaining is INR 600, so requesting INR 700 must fail
    await expect(
      issueRazorpayRefund({
        paymentId: 'pay-row-1',
        amountInr: 700,
        actorUserId: 'admin-1',
      })
    ).rejects.toThrow(/remaining refundable balance INR 600.00/i);

    // Pending refund blocks new refund initiation
    refundsData = [{ id: 'ref-2', amount: 200, status: 'pending' }];
    await expect(
      issueRazorpayRefund({
        paymentId: 'pay-row-1',
        amountInr: 200,
        actorUserId: 'admin-1',
      })
    ).rejects.toThrow(/refund is already pending/i);
  });

  it('validates and normalizes payment methods and blocks Razorpay order creation for COD orders', async () => {
    expect(normalizeInternalPaymentMethod('razorpay')).toBe('online');
    expect(normalizeInternalPaymentMethod('online')).toBe('online');
    expect(normalizeInternalPaymentMethod('cod')).toBe('cod');
    expect(() => normalizeInternalPaymentMethod('')).toThrow(/Missing or invalid payment method/i);
    expect(() => normalizeInternalPaymentMethod('wire_transfer')).toThrow(
      /Missing or invalid payment method/i
    );

    const fakeAdminClient = {
      from: vi.fn((table: string) => {
        if (table === 'business_settings') {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn(async () => ({
                  data: { razorpay_enabled: true, store_name: 'VISTORA' },
                  error: null,
                })),
              })),
            })),
          };
        }
        if (table === 'orders') {
          return {
            select: vi.fn(() => ({
              eq: vi.fn(() => ({
                maybeSingle: vi.fn(async () => ({
                  data: {
                    id: '11111111-1111-1111-1111-111111111111',
                    payment_method: 'cod',
                    order_status: 'placed',
                    payment_status: 'pending',
                    final_amount: 999,
                    customer_email_snapshot: 'buyer@example.com',
                    customer: { id: 'cust-1', user_id: 'user-1' },
                  },
                  error: null,
                })),
              })),
            })),
          };
        }
        return {};
      }),
    };

    vi.spyOn(supabaseConfig, 'getSupabaseAdminClient').mockReturnValue(
      fakeAdminClient as unknown as ReturnType<typeof supabaseConfig.getSupabaseAdminClient>
    );

    await expect(
      createRazorpayOrderForCheckout({
        orderId: '11111111-1111-1111-1111-111111111111',
        actorUserId: 'user-1',
      })
    ).rejects.toThrow(/Razorpay checkout is only valid for online orders/i);
  });

  it('rejects /api/payments/cod/finalize when target order is an online Razorpay order', async () => {
    const fakeAdminClient = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn(async () => ({
              data: {
                id: '11111111-1111-1111-1111-111111111111',
                payment_method: 'online',
                customer_email_snapshot: 'buyer@example.com',
                customer: { id: 'cust-1', user_id: 'user-1' },
              },
              error: null,
            })),
          })),
        })),
      })),
    };

    vi.spyOn(supabaseConfig, 'getSupabaseAdminClient').mockReturnValue(
      fakeAdminClient as unknown as ReturnType<typeof supabaseConfig.getSupabaseAdminClient>
    );

    const app = createApp();
    const res = await request(app)
      .post('/api/payments/cod/finalize')
      .send({
        order_id: '11111111-1111-1111-1111-111111111111',
        guest_email: 'buyer@example.com',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_PAYMENT_METHOD');
  });

  it('propagates 502 error when Razorpay payment fetch API fails during verification', async () => {
    const keySecret = 'rzp_test_secret_api_fail';
    const originalKeyId = serverEnv.RAZORPAY_KEY_ID;
    serverEnv.RAZORPAY_KEY_ID = 'rzp_test_id_api_fail';
    serverEnv.RAZORPAY_KEY_SECRET = keySecret;

    const rzpOrderId = 'order_fail_api_1';
    const rzpPayId = 'pay_fail_api_1';
    const sig = crypto
      .createHmac('sha256', keySecret)
      .update(`${rzpOrderId}|${rzpPayId}`)
      .digest('hex');

    const fakeAdminClient = {
      from: vi.fn(() => ({
        select: vi.fn(() => ({
          eq: vi.fn(() => ({
            maybeSingle: vi.fn(async () => ({
              data: {
                id: '11111111-1111-1111-1111-111111111111',
                order_number: 'VIS-2026-0200',
                customer_email_snapshot: 'buyer@example.com',
                final_amount: 999,
                currency: 'INR',
                customer: { id: 'cust-1', user_id: 'user-1' },
              },
              error: null,
            })),
          })),
        })),
      })),
    };

    vi.spyOn(supabaseConfig, 'getSupabaseAdminClient').mockReturnValue(
      fakeAdminClient as unknown as ReturnType<typeof supabaseConfig.getSupabaseAdminClient>
    );
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 503,
        json: async () => ({ error: { description: 'Gateway temporarily unavailable' } }),
      }))
    );

    try {
      await expect(
        verifyAndConfirmCheckoutPayment({
          orderId: '11111111-1111-1111-1111-111111111111',
          razorpayOrderId: rzpOrderId,
          razorpayPaymentId: rzpPayId,
          razorpaySignature: sig,
          actorUserId: 'user-1',
        })
      ).rejects.toThrow(/Gateway temporarily unavailable/i);
    } finally {
      serverEnv.RAZORPAY_KEY_ID = originalKeyId;
      vi.unstubAllGlobals();
    }
  });
});
