import {
  execQuery,
  execRpc,
  logAdminAction,
  requireSupabase,
} from '@/services/supabaseService';
import { isValidGstin } from '@/utils/adminHelpers';

export const taxCouponService = {
  // ---------------- TAX CLASSES ----------------
  async listTaxClasses() {
    const supabase = requireSupabase();
    const { data } = await execQuery(
      supabase
        .from('tax_classes')
        .select('*, rates:tax_rates(*)')
        .order('name', { ascending: true }),
      'Failed to load tax classes.'
    );
    return data || [];
  },

  async saveTaxClass(payload, existingId = null) {
    const supabase = requireSupabase();
    const clean = {
      name: payload.name.trim(),
      code: payload.code.trim().toUpperCase(),
      hsn_code: payload.hsn_code?.trim() || null,
      description: payload.description?.trim() || null,
      is_active: Boolean(payload.is_active),
    };

    if (existingId) {
      const { data } = await execQuery(
        supabase.from('tax_classes').update(clean).eq('id', existingId).select().single(),
        'Failed to update tax class.'
      );
      await logAdminAction('tax_class_updated', 'tax_class', existingId, `Updated tax class ${clean.name}`);
      return data;
    }

    const { data } = await execQuery(
      supabase.from('tax_classes').insert(clean).select().single(),
      'Failed to create tax class.'
    );
    await logAdminAction('tax_class_created', 'tax_class', data.id, `Created tax class ${clean.name}`);
    return data;
  },

  async deleteTaxClass(id) {
    const supabase = requireSupabase();
    await execQuery(supabase.from('tax_classes').delete().eq('id', id), 'Failed to delete tax class.');
    await logAdminAction('tax_class_deleted', 'tax_class', id, 'Deleted tax class');
  },

  // ---------------- TAX RATES ----------------
  async saveTaxRate(payload, existingId = null) {
    const supabase = requireSupabase();
    const total = Number(payload.total_gst_rate);
    const cgst = Number(payload.cgst_rate);
    const sgst = Number(payload.sgst_rate);
    const igst = Number(payload.igst_rate);

    if (cgst + sgst !== total && !(cgst === 0 && sgst === 0)) {
      throw new Error('CGST + SGST must equal total GST rate (or both be 0).');
    }
    if (igst !== total && igst !== 0) {
      throw new Error('IGST must equal total GST rate (or be 0).');
    }

    const clean = {
      tax_class_id: payload.tax_class_id,
      rate_name: payload.rate_name.trim(),
      total_gst_rate: total,
      cgst_rate: cgst,
      sgst_rate: sgst,
      igst_rate: igst,
      effective_from: payload.effective_from,
      effective_to: payload.effective_to || null,
      is_active: Boolean(payload.is_active),
    };

    if (existingId) {
      const { data } = await execQuery(
        supabase.from('tax_rates').update(clean).eq('id', existingId).select().single(),
        'Failed to update tax rate.'
      );
      await logAdminAction('tax_rate_updated', 'tax_rate', existingId, `Updated tax rate ${clean.rate_name}`);
      return data;
    }

    const { data } = await execQuery(
      supabase.from('tax_rates').insert(clean).select().single(),
      'Failed to create tax rate.'
    );
    await logAdminAction('tax_rate_created', 'tax_rate', data.id, `Created tax rate ${clean.rate_name}`);
    return data;
  },

  async deleteTaxRate(id) {
    const supabase = requireSupabase();
    await execQuery(supabase.from('tax_rates').delete().eq('id', id), 'Failed to delete tax rate.');
  },

  // ---------------- BUSINESS TAX SETTINGS ----------------
  async getBusinessTaxSettings() {
    const supabase = requireSupabase();
    const { data } = await execQuery(
      supabase.from('business_tax_settings').select('*').eq('id', 1).maybeSingle(),
      'Failed to load business tax settings.'
    );
    return data;
  },

  async saveBusinessTaxSettings(payload) {
    const supabase = requireSupabase();
    if (!isValidGstin(payload.gstin)) {
      throw new Error('GSTIN must be a valid 15-character Indian GSTIN.');
    }

    const clean = {
      gst_registered: Boolean(payload.gst_registered),
      legal_name: payload.legal_name?.trim() || null,
      gstin: payload.gstin?.trim().toUpperCase() || null,
      pan: payload.pan?.trim().toUpperCase() || null,
      registered_state: payload.registered_state?.trim() || null,
      registered_state_code: payload.registered_state_code?.trim() || null,
      prices_include_gst: Boolean(payload.prices_include_gst),
      default_tax_class_id: payload.default_tax_class_id || null,
      invoice_prefix: payload.invoice_prefix?.trim().toUpperCase() || 'VIS',
      invoice_next_sequence: payload.invoice_next_sequence ? Number(payload.invoice_next_sequence) : 1,
      invoice_financial_year: payload.invoice_financial_year?.trim() || null,
      invoice_terms: payload.invoice_terms?.trim() || null,
      invoice_footer_note: payload.invoice_footer_note?.trim() || null,
    };

    const { data } = await execQuery(
      supabase.from('business_tax_settings').update(clean).eq('id', 1).select().single(),
      'Failed to update business tax settings.'
    );
    await logAdminAction('tax_settings_updated', 'business_tax_settings', '1', 'Updated GST business tax settings');
    return data;
  },

  // ---------------- COUPONS & PROMOTIONS ----------------
  async listCoupons({ search = '', status = 'all' } = {}) {
    const supabase = requireSupabase();
    let query = supabase
      .from('coupons')
      .select(
        `
        *,
        coupon_products(product_id),
        coupon_categories(category_id)
      `
      )
      .order('created_at', { ascending: false });

    if (status === 'active') query = query.eq('is_active', true);
    if (status === 'inactive') query = query.eq('is_active', false);
    if (search.trim()) {
      const q = search.trim();
      query = query.or(`code.ilike.%${q}%,title.ilike.%${q}%`);
    }

    const { data } = await execQuery(query, 'Failed to load coupons.');
    return data || [];
  },

  async saveCoupon(payload, existingId = null) {
    const supabase = requireSupabase();
    const discountValue = Number(payload.discount_value);
    if (!Number.isFinite(discountValue) || discountValue <= 0) {
      throw new Error('Discount value must be greater than 0.');
    }
    if (payload.discount_type === 'percentage' && discountValue > 100) {
      throw new Error('Percentage discount cannot exceed 100%.');
    }

    const clean = {
      code: payload.code.trim().toUpperCase(),
      title: payload.title?.trim() || null,
      description: payload.description?.trim() || null,
      discount_type: payload.discount_type,
      discount_value: discountValue,
      min_order_amount: Number(payload.min_order_amount || 0),
      max_discount_amount:
        payload.max_discount_amount !== '' && payload.max_discount_amount !== null
          ? Number(payload.max_discount_amount)
          : null,
      usage_limit:
        payload.usage_limit !== '' && payload.usage_limit !== null ? Number(payload.usage_limit) : null,
      per_customer_limit: Number(payload.per_customer_limit || 1),
      applies_to_all_products: Boolean(payload.applies_to_all_products),
      starts_at: payload.starts_at,
      expires_at: payload.expires_at || null,
      is_active: Boolean(payload.is_active),
    };

    let coupon;
    if (existingId) {
      const { data } = await execQuery(
        supabase.from('coupons').update(clean).eq('id', existingId).select().single(),
        'Failed to update coupon.'
      );
      coupon = data;
      await logAdminAction('coupon_updated', 'coupon', existingId, `Updated coupon ${clean.code}`);
    } else {
      const { data } = await execQuery(
        supabase.from('coupons').insert(clean).select().single(),
        'Failed to create coupon.'
      );
      coupon = data;
      await logAdminAction('coupon_created', 'coupon', coupon.id, `Created coupon ${clean.code}`);
    }

    // Sync eligible products & categories when not applies_to_all_products
    await execQuery(
      supabase.from('coupon_products').delete().eq('coupon_id', coupon.id),
      'Failed to update coupon product eligibility.'
    );
    await execQuery(
      supabase.from('coupon_categories').delete().eq('coupon_id', coupon.id),
      'Failed to update coupon category eligibility.'
    );

    if (!clean.applies_to_all_products) {
      const productIds = payload.eligible_product_ids || [];
      const categoryIds = payload.eligible_category_ids || [];
      if (productIds.length > 0) {
        await execQuery(
          supabase.from('coupon_products').insert(
            productIds.map((product_id) => ({ coupon_id: coupon.id, product_id }))
          ),
          'Failed to save eligible products.'
        );
      }
      if (categoryIds.length > 0) {
        await execQuery(
          supabase.from('coupon_categories').insert(
            categoryIds.map((category_id) => ({ coupon_id: coupon.id, category_id }))
          ),
          'Failed to save eligible categories.'
        );
      }
    }

    return coupon;
  },

  async deleteCoupon(id) {
    const supabase = requireSupabase();
    await execQuery(supabase.from('coupons').delete().eq('id', id), 'Failed to delete coupon.');
    await logAdminAction('coupon_deleted', 'coupon', id, 'Deleted coupon');
  },

  async validateCoupon({ code, orderSubtotal, productIds = [], categoryIds = [] }) {
    return execRpc(
      'validate_coupon_code',
      {
        p_code: code,
        p_order_subtotal: Number(orderSubtotal) || 0,
        p_customer_id: null,
        p_product_ids: productIds,
        p_category_ids: categoryIds,
      },
      'Failed to validate coupon.'
    );
  },
};
