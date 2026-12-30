import { getSupabaseAdminClient } from '../config/supabase.js';
import { AppError } from '../middleware/errorHandler.js';

export interface InvoiceRecord {
  id: string;
  order_id: string;
  invoice_number: string;
  seller_legal_name: string;
  seller_gstin: string;
  seller_state: string;
  buyer_name: string;
  buyer_state: string;
  billing_address_snapshot: Record<string, unknown>;
  delivery_address_snapshot: Record<string, unknown>;
  subtotal: number;
  discount_amount: number;
  shipping_charge: number;
  taxable_amount: number;
  total_tax: number;
  final_amount: number;
  issued_at: string;
  items?: Array<Record<string, unknown>>;
  tax_breakdowns?: Array<Record<string, unknown>>;
  order?: Record<string, unknown>;
  business_settings?: Record<string, unknown> | null;
  business_tax_settings?: Record<string, unknown> | null;
}

/**
 * Ensures an invoice exists for a paid/COD order and returns full GST invoice snapshot.
 */
export async function getOrGenerateInvoiceForOrder(
  orderId: string,
  options: { actorUserId?: string | null; isAdmin?: boolean; guestEmail?: string | null } = {}
): Promise<InvoiceRecord> {
  const adminSupabase = getSupabaseAdminClient();
  if (!adminSupabase) {
    throw new AppError(503, 'ADMIN_DB_UNAVAILABLE', 'Server service role key is not configured.');
  }

  const { data: order, error: orderErr } = await adminSupabase
    .from('orders')
    .select(
      'id, order_number, customer_email_snapshot, payment_status, payment_method, order_status, razorpay_payment_id, razorpay_order_id, paid_at, customer:customer_profiles(id, user_id)'
    )
    .eq('id', orderId)
    .maybeSingle();

  if (orderErr || !order) {
    throw new AppError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  }

  const customerRel = order.customer as unknown as { id: string; user_id: string | null } | null;
  if (!options.isAdmin) {
    const ownsByUser = Boolean(options.actorUserId && customerRel?.user_id === options.actorUserId);
    const ownsByGuestEmail = Boolean(
      options.guestEmail &&
        order.customer_email_snapshot.toLowerCase() === options.guestEmail.trim().toLowerCase()
    );
    if (!ownsByUser && !ownsByGuestEmail) {
      throw new AppError(403, 'FORBIDDEN', 'You do not have access to this invoice.');
    }
  }

  if (order.payment_method === 'online' && order.payment_status !== 'paid' && !options.isAdmin) {
    throw new AppError(
      400,
      'INVOICE_NOT_READY',
      'GST invoice is available once online payment is verified.'
    );
  }

  let { data: invoice } = await adminSupabase
    .from('invoices')
    .select('*, items:invoice_items(*), tax_breakdowns:invoice_tax_breakdowns(*)')
    .eq('order_id', orderId)
    .maybeSingle();

  if (!invoice) {
    const { error: genErr } = await adminSupabase.rpc('generate_order_invoice', {
      p_order_id: orderId,
    });
    if (genErr) {
      throw new AppError(500, 'INVOICE_GENERATION_FAILED', genErr.message);
    }

    const refreshed = await adminSupabase
      .from('invoices')
      .select('*, items:invoice_items(*), tax_breakdowns:invoice_tax_breakdowns(*)')
      .eq('order_id', orderId)
      .single();

    if (refreshed.error || !refreshed.data) {
      throw new AppError(500, 'INVOICE_LOAD_FAILED', 'Invoice generated but could not be loaded.');
    }
    invoice = refreshed.data;
  }

  const [{ data: biz }, { data: taxSettings }] = await Promise.all([
    adminSupabase
      .from('business_settings')
      .select('store_name, tagline, support_email, support_phone, business_address, city, state, pincode, country')
      .eq('id', 1)
      .maybeSingle(),
    adminSupabase
      .from('business_tax_settings')
      .select('gst_registered, legal_name, gstin, pan, registered_state, invoice_terms, invoice_footer_note')
      .eq('id', 1)
      .maybeSingle(),
  ]);

  return {
    ...(invoice as unknown as InvoiceRecord),
    order: {
      order_number: order.order_number,
      payment_status: order.payment_status,
      payment_method: order.payment_method,
      razorpay_payment_id: order.razorpay_payment_id,
      paid_at: order.paid_at,
    },
    business_settings: biz,
    business_tax_settings: taxSettings,
  };
}
