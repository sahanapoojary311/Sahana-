import nodemailer from 'nodemailer';
import { getCanonicalAppUrl, serverEnv } from '../config/env.js';
import { getSupabaseAdminClient } from '../config/supabase.js';

export interface OrderEmailPayload {
  orderId: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  finalAmount: number;
  paymentStatus: string;
  paymentMethod: string;
  razorpayPaymentId?: string | null;
  invoiceNumber?: string | null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Sends an order confirmation email using Resend API or SMTP when configured.
 * Non-blocking and safe: returns `{ sent: false, reason }` if email is disabled or unconfigured.
 */
export async function sendOrderConfirmationEmail(
  payload: OrderEmailPayload
): Promise<{ sent: boolean; reason?: string }> {
  const adminSupabase = getSupabaseAdminClient();
  let enabledInDb = true;
  let senderName = 'VISTORA';
  let senderEmail = '';

  if (adminSupabase) {
    const { data: biz } = await adminSupabase
      .from('business_settings')
      .select('email_notifications_enabled, sender_name, sender_email, store_name')
      .eq('id', 1)
      .maybeSingle();

    if (biz) {
      enabledInDb = Boolean(biz.email_notifications_enabled);
      senderName = biz.sender_name || biz.store_name || 'VISTORA';
      senderEmail = biz.sender_email || '';
    }
  }

  if (!enabledInDb) {
    return { sent: false, reason: 'Email notifications are disabled in Business Settings.' };
  }

  const fromAddress =
    serverEnv.EMAIL_FROM || (senderEmail ? `${senderName} <${senderEmail}>` : '');
  const appUrl = getCanonicalAppUrl();
  const trackUrl = `${appUrl}/orders/track?order=${encodeURIComponent(payload.orderNumber)}`;
  const ordersUrl = `${appUrl}/orders`;
  const subject = `VISTORA Order Confirmed — ${payload.orderNumber}`;

  const html = `
    <div style="font-family: Georgia, serif; color: #2b2124; max-width: 600px; margin: 0 auto; padding: 24px; background: #fbf7f4; border: 1px solid #dfcfc3;">
      <p style="font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #733b43; margin: 0;">VISTORA — Beauty, Confidence &amp; You</p>
      <h1 style="font-size: 26px; font-weight: 500; margin: 8px 0 16px;">Thank you, ${escapeHtml(payload.customerName)}</h1>
      <p style="font-family: sans-serif; font-size: 14px; line-height: 1.6; color: #5c4b51;">
        Your order <strong>${escapeHtml(payload.orderNumber)}</strong> has been confirmed.
      </p>
      <div style="background: #fffdfc; border: 1px solid #dfcfc3; padding: 16px; margin: 16px 0; font-family: sans-serif; font-size: 13px;">
        <p style="margin: 4px 0;"><strong>Amount:</strong> INR ${Number(payload.finalAmount).toFixed(2)}</p>
        <p style="margin: 4px 0;"><strong>Payment Method:</strong> ${escapeHtml(payload.paymentMethod.toUpperCase())}</p>
        <p style="margin: 4px 0;"><strong>Payment Status:</strong> ${escapeHtml(payload.paymentStatus.toUpperCase())}</p>
        ${payload.razorpayPaymentId ? `<p style="margin: 4px 0;"><strong>Payment ID:</strong> ${escapeHtml(payload.razorpayPaymentId)}</p>` : ''}
        ${payload.invoiceNumber ? `<p style="margin: 4px 0;"><strong>GST Invoice #:</strong> ${escapeHtml(payload.invoiceNumber)}</p>` : ''}
      </div>
      <p style="font-family: sans-serif; font-size: 13px; margin: 20px 0;">
        <a href="${trackUrl}" style="display: inline-block; background: #733b43; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 4px;">Track Order</a>
        &nbsp;
        <a href="${ordersUrl}" style="display: inline-block; border: 1px solid #733b43; color: #733b43; text-decoration: none; padding: 9px 16px; border-radius: 4px;">View Orders &amp; Invoice</a>
      </p>
    </div>
  `;

  if (serverEnv.RESEND_API_KEY && fromAddress) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${serverEnv.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [payload.customerEmail],
        subject,
        html,
      }),
    });
    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      return { sent: false, reason: `Resend HTTP ${res.status}: ${txt}` };
    }
    return { sent: true };
  }

  if (serverEnv.SMTP_HOST && serverEnv.SMTP_USER && serverEnv.SMTP_PASS && fromAddress) {
    const transporter = nodemailer.createTransport({
      host: serverEnv.SMTP_HOST,
      port: serverEnv.SMTP_PORT,
      secure: serverEnv.SMTP_SECURE === 'true',
      auth: {
        user: serverEnv.SMTP_USER,
        pass: serverEnv.SMTP_PASS,
      },
    });
    await transporter.sendMail({
      from: fromAddress,
      to: payload.customerEmail,
      subject,
      html,
    });
    return { sent: true };
  }

  return { sent: false, reason: 'No SMTP or Resend credentials configured on server.' };
}
