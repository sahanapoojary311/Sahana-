import {
  execQuery,
  execRpc,
  logAdminAction,
  requireSupabase,
} from '@/services/supabaseService';
import { isValidGstin, isValidPincode } from '@/utils/adminHelpers';

export const supplierService = {
  async listSuppliers({ search = '', status = 'all' } = {}) {
    const supabase = requireSupabase();
    let query = supabase.from('suppliers').select('*').order('name', { ascending: true });
    if (status === 'active') query = query.eq('is_active', true);
    if (status === 'inactive') query = query.eq('is_active', false);
    if (search.trim()) {
      const q = search.trim();
      query = query.or(`name.ilike.%${q}%,contact_person.ilike.%${q}%,gstin.ilike.%${q}%,email.ilike.%${q}%`);
    }
    const { data } = await execQuery(query, 'Failed to load suppliers.');
    return data || [];
  },

  async saveSupplier(payload, existingId = null) {
    const supabase = requireSupabase();
    if (!isValidGstin(payload.gstin)) {
      throw new Error('GSTIN must be a valid 15-character Indian GSTIN.');
    }
    if (!isValidPincode(payload.pincode)) {
      throw new Error('Pincode must be a valid 6-digit Indian pincode.');
    }

    const clean = {
      name: payload.name.trim(),
      code: payload.code?.trim().toUpperCase() || null,
      contact_person: payload.contact_person?.trim() || null,
      phone: payload.phone?.trim() || null,
      email: payload.email?.trim() || null,
      address: payload.address?.trim() || null,
      city: payload.city?.trim() || null,
      state: payload.state?.trim() || null,
      pincode: payload.pincode?.trim() || null,
      gstin: payload.gstin?.trim().toUpperCase() || null,
      notes: payload.notes?.trim() || null,
      is_active: Boolean(payload.is_active),
    };

    if (existingId) {
      const { data } = await execQuery(
        supabase.from('suppliers').update(clean).eq('id', existingId).select().single(),
        'Failed to update supplier.'
      );
      await logAdminAction('supplier_updated', 'supplier', existingId, `Updated supplier ${clean.name}`);
      return data;
    }

    const { data } = await execQuery(
      supabase.from('suppliers').insert(clean).select().single(),
      'Failed to create supplier.'
    );
    await logAdminAction('supplier_created', 'supplier', data.id, `Created supplier ${clean.name}`);
    return data;
  },

  async deleteSupplier(supplierId) {
    const supabase = requireSupabase();
    await execQuery(supabase.from('suppliers').delete().eq('id', supplierId), 'Failed to delete supplier.');
    await logAdminAction('supplier_deleted', 'supplier', supplierId, 'Deleted supplier');
  },

  // ---------------- SUPPLIER PRODUCTS ----------------
  async listSupplierProducts(supplierId) {
    const supabase = requireSupabase();
    const { data } = await execQuery(
      supabase
        .from('supplier_products')
        .select(
          `
          *,
          product:products(id, name, sku),
          variant:product_variants(id, variant_label, sku)
        `
        )
        .eq('supplier_id', supplierId)
        .order('created_at', { ascending: false }),
      'Failed to load supplier products.'
    );
    return data || [];
  },

  async linkSupplierProduct(payload) {
    const supabase = requireSupabase();
    const clean = {
      supplier_id: payload.supplier_id,
      product_id: payload.product_id,
      variant_id: payload.variant_id || null,
      supplier_sku: payload.supplier_sku?.trim() || null,
      cost_price: payload.cost_price !== '' && payload.cost_price !== null ? Number(payload.cost_price) : null,
      min_order_qty: Number(payload.min_order_qty) || 1,
      lead_time_days:
        payload.lead_time_days !== '' && payload.lead_time_days !== null
          ? Number(payload.lead_time_days)
          : null,
      is_preferred: Boolean(payload.is_preferred),
    };
    const { data } = await execQuery(
      supabase.from('supplier_products').insert(clean).select().single(),
      'Failed to link product to supplier.'
    );
    return data;
  },

  async unlinkSupplierProduct(id) {
    const supabase = requireSupabase();
    await execQuery(
      supabase.from('supplier_products').delete().eq('id', id),
      'Failed to remove supplier-product link.'
    );
  },

  // ---------------- PURCHASE ORDERS ----------------
  async listPurchaseOrders() {
    const supabase = requireSupabase();
    const { data } = await execQuery(
      supabase
        .from('purchase_orders')
        .select(
          `
          *,
          supplier:suppliers(id, name),
          items:purchase_order_items(
            *,
            product:products(id, name, sku),
            variant:product_variants(id, variant_label, sku)
          )
        `
        )
        .order('created_at', { ascending: false }),
      'Failed to load purchase orders.'
    );
    return data || [];
  },

  async createPurchaseOrder(payload) {
    const supabase = requireSupabase();
    if (!payload.items || payload.items.length === 0) {
      throw new Error('Add at least one item to the purchase order.');
    }

    const subtotal = payload.items.reduce(
      (acc, item) => acc + Number(item.ordered_qty) * Number(item.unit_cost),
      0
    );
    const taxAmount = Number(payload.tax_amount || 0);
    const totalAmount = Number((subtotal + taxAmount).toFixed(2));

    const { data: po } = await execQuery(
      supabase
        .from('purchase_orders')
        .insert({
          po_number: payload.po_number.trim().toUpperCase(),
          supplier_id: payload.supplier_id,
          status: payload.status || 'ordered',
          order_date: payload.order_date || new Date().toISOString().slice(0, 10),
          expected_date: payload.expected_date || null,
          subtotal,
          tax_amount: taxAmount,
          total_amount: totalAmount,
          notes: payload.notes?.trim() || null,
        })
        .select()
        .single(),
      'Failed to create purchase order.'
    );

    // Note: line_total is a GENERATED column — omit from insert.
    const itemRows = payload.items.map((item) => ({
      purchase_order_id: po.id,
      product_id: item.product_id,
      variant_id: item.variant_id || null,
      ordered_qty: Number(item.ordered_qty),
      unit_cost: Number(item.unit_cost),
    }));

    await execQuery(
      supabase.from('purchase_order_items').insert(itemRows),
      'Failed to add purchase order line items.'
    );
    await logAdminAction('purchase_order_created', 'purchase_order', po.id, `Created PO ${po.po_number}`);
    return po;
  },

  async receivePurchaseOrder(poId, items) {
    return execRpc(
      'receive_purchase_order',
      {
        p_po_id: poId,
        p_items: items,
      },
      'Failed to receive purchase order stock.'
    );
  },
};
