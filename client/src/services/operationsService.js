import { apiRequest } from '@/lib/api';
import {
  deleteFromStorage,
  execQuery,
  execRpc,
  logAdminAction,
  requireSupabase,
  uploadToStorage,
} from '@/services/supabaseService';
import { isValidPincode } from '@/utils/adminHelpers';

export const operationsService = {
  // ---------------- ORDERS ----------------
  async listOrders({ search = '', status = 'all', page = 1, pageSize = 15 } = {}) {
    const supabase = requireSupabase();
    let query = supabase
      .from('orders')
      .select('*', { count: 'exact' })
      .order('ordered_at', { ascending: false });

    if (status !== 'all') query = query.eq('order_status', status);
    if (search.trim()) {
      const q = search.trim();
      query = query.or(
        `order_number.ilike.%${q}%,customer_name_snapshot.ilike.%${q}%,customer_email_snapshot.ilike.%${q}%`
      );
    }

    const from = (page - 1) * pageSize;
    const { data, count } = await execQuery(query.range(from, from + pageSize - 1), 'Failed to load orders.');
    return { items: data || [], total: count || 0 };
  },

  async getOrderDetail(orderId) {
    const supabase = requireSupabase();
    const { data } = await execQuery(
      supabase
        .from('orders')
        .select(
          `
          *,
          items:order_items(*),
          history:order_status_history(*, actor:profiles(full_name, email)),
          invoice:invoices(*, items:invoice_items(*), tax_breakdowns:invoice_tax_breakdowns(*))
        `
        )
        .eq('id', orderId)
        .single(),
      'Failed to load order details.'
    );
    return data;
  },

  async updateOrderStatus(orderId, newStatus, comment = '') {
    return execRpc(
      'update_order_status',
      {
        p_order_id: orderId,
        p_new_status: newStatus,
        p_comment: comment?.trim() || null,
      },
      'Failed to update order status.'
    );
  },

  async updateOrderShipment(orderId, payload) {
    return execRpc(
      'update_order_shipment',
      {
        p_order_id: orderId,
        p_courier_name: payload.courier_name?.trim() || null,
        p_tracking_number: payload.tracking_number?.trim() || null,
        p_tracking_url: payload.tracking_url?.trim() || null,
        p_shipping_method: payload.shipping_method?.trim() || null,
      },
      'Failed to update shipment tracking.'
    );
  },

  async fetchOrderInvoice(orderId) {
    return apiRequest(`/api/invoices/${encodeURIComponent(orderId)}`);
  },

  // ---------------- PAYMENTS & REFUNDS ----------------
  async listPayments({ status = 'all', search = '', sortBy = 'created_at', sortDir = 'desc' } = {}) {
    const params = new window.URLSearchParams();
    if (status && status !== 'all') params.set('status', status);
    if (search.trim()) params.set('search', search.trim());
    if (sortBy) params.set('sortBy', sortBy);
    if (sortDir) params.set('sortDir', sortDir);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return apiRequest(`/api/payments/admin${qs}`);
  },

  async reconcilePayment(paymentId) {
    return apiRequest(`/api/payments/admin/${encodeURIComponent(paymentId)}/reconcile`, {
      method: 'POST',
    });
  },

  async issueRefund(paymentId, { amount, reason }) {
    return apiRequest(`/api/payments/admin/${encodeURIComponent(paymentId)}/refund`, {
      method: 'POST',
      body: JSON.stringify({
        ...(amount !== '' && amount !== null && amount !== undefined ? { amount: Number(amount) } : {}),
        reason: reason?.trim() || undefined,
      }),
    });
  },

  // ---------------- CUSTOMERS ----------------
  async listCustomers({ search = '', status = 'all' } = {}) {
    const supabase = requireSupabase();
    let query = supabase
      .from('customer_profiles')
      .select('*, addresses:customer_addresses(*), orders:orders(id, order_number, final_amount, order_status, ordered_at)')
      .order('created_at', { ascending: false });

    if (status !== 'all') query = query.eq('status', status);
    if (search.trim()) {
      const q = search.trim();
      query = query.or(`full_name.ilike.%${q}%,email.ilike.%${q}%,phone.ilike.%${q}%`);
    }

    const { data } = await execQuery(query, 'Failed to load customers.');
    return data || [];
  },

  async saveCustomer(payload, existingId = null) {
    const supabase = requireSupabase();
    const clean = {
      full_name: payload.full_name.trim(),
      email: payload.email.trim().toLowerCase(),
      phone: payload.phone?.trim() || null,
      status: payload.status || 'active',
      notes: payload.notes?.trim() || null,
    };

    if (existingId) {
      const { data } = await execQuery(
        supabase.from('customer_profiles').update(clean).eq('id', existingId).select().single(),
        'Failed to update customer profile.'
      );
      await logAdminAction('customer_updated', 'customer', existingId, `Updated customer ${clean.email}`);
      return data;
    }

    const { data } = await execQuery(
      supabase.from('customer_profiles').insert(clean).select().single(),
      'Failed to create customer profile.'
    );
    await logAdminAction('customer_created', 'customer', data.id, `Created customer ${clean.email}`);
    return data;
  },

  async saveCustomerAddress(customerId, payload) {
    const supabase = requireSupabase();
    if (!isValidPincode(payload.pincode)) {
      throw new Error('Pincode must be a 6-digit Indian pincode.');
    }
    const { data } = await execQuery(
      supabase
        .from('customer_addresses')
        .insert({
          customer_id: customerId,
          label: payload.label?.trim() || 'Home',
          recipient_name: payload.recipient_name.trim(),
          phone: payload.phone.trim(),
          line1: payload.line1.trim(),
          line2: payload.line2?.trim() || null,
          landmark: payload.landmark?.trim() || null,
          city: payload.city.trim(),
          state: payload.state.trim(),
          pincode: payload.pincode.trim(),
          country: 'India',
          is_default_shipping: Boolean(payload.is_default_shipping),
          is_default_billing: Boolean(payload.is_default_billing),
        })
        .select()
        .single(),
      'Failed to save customer address.'
    );
    return data;
  },

  // ---------------- BANNERS ----------------
  async listBanners() {
    const supabase = requireSupabase();
    const { data } = await execQuery(
      supabase.from('banners').select('*').order('display_order', { ascending: true }),
      'Failed to load banners.'
    );
    return data || [];
  },

  async saveBanner(payload, existingId = null) {
    const supabase = requireSupabase();
    const clean = {
      title: payload.title.trim(),
      description: payload.description?.trim() || null,
      placement: payload.placement || 'hero',
      desktop_image_url: payload.desktop_image_url || null,
      desktop_image_path: payload.desktop_image_path || null,
      mobile_image_url: payload.mobile_image_url || null,
      mobile_image_path: payload.mobile_image_path || null,
      link_destination: payload.link_destination?.trim() || null,
      display_order: Number(payload.display_order) || 0,
      starts_at: payload.starts_at || null,
      ends_at: payload.ends_at || null,
      is_active: Boolean(payload.is_active),
    };

    if (existingId) {
      const { data } = await execQuery(
        supabase.from('banners').update(clean).eq('id', existingId).select().single(),
        'Failed to update banner.'
      );
      await logAdminAction('banner_updated', 'banner', existingId, `Updated banner ${clean.title}`);
      return data;
    }

    const { data } = await execQuery(
      supabase.from('banners').insert(clean).select().single(),
      'Failed to create banner.'
    );
    await logAdminAction('banner_created', 'banner', data.id, `Created banner ${clean.title}`);
    return data;
  },

  async deleteBanner(banner) {
    const supabase = requireSupabase();
    if (banner.desktop_image_path) {
      await deleteFromStorage('banner-images', banner.desktop_image_path).catch(() => {});
    }
    if (banner.mobile_image_path) {
      await deleteFromStorage('banner-images', banner.mobile_image_path).catch(() => {});
    }
    await execQuery(supabase.from('banners').delete().eq('id', banner.id), 'Failed to delete banner.');
    await logAdminAction('banner_deleted', 'banner', banner.id, `Deleted banner ${banner.title}`);
  },

  async uploadBannerImage(slot, file) {
    return uploadToStorage('banner-images', `banners/${slot}`, file);
  },

  // ---------------- SETTINGS ----------------
  async getBusinessAndShippingSettings() {
    const supabase = requireSupabase();
    const [{ data: business }, { data: shipping }, { data: zones }] = await Promise.all([
      execQuery(supabase.from('business_settings').select('*').eq('id', 1).maybeSingle(), 'Failed to load business settings.'),
      execQuery(supabase.from('shipping_settings').select('*').eq('id', 1).maybeSingle(), 'Failed to load shipping settings.'),
      execQuery(supabase.from('shipping_zones').select('*').order('zone_name'), 'Failed to load shipping zones.'),
    ]);
    return { business, shipping, zones: zones || [] };
  },

  async saveBusinessSettings(payload) {
    const supabase = requireSupabase();
    if (!isValidPincode(payload.pincode)) {
      throw new Error('Pincode must be a 6-digit Indian pincode.');
    }
    const clean = {
      store_name: payload.store_name.trim(),
      tagline: payload.tagline?.trim() || '',
      logo_url: payload.logo_url || null,
      logo_path: payload.logo_path || null,
      support_email: payload.support_email?.trim() || null,
      support_phone: payload.support_phone?.trim() || null,
      business_address: payload.business_address?.trim() || null,
      city: payload.city?.trim() || null,
      state: payload.state?.trim() || null,
      pincode: payload.pincode?.trim() || null,
      country: payload.country?.trim() || 'India',
      currency: payload.currency?.trim() || 'INR',
      website_status: payload.website_status || 'active',
      business_info: payload.business_info?.trim() || null,
      razorpay_enabled: payload.razorpay_enabled !== undefined ? Boolean(payload.razorpay_enabled) : true,
      razorpay_mode: payload.razorpay_mode || 'test',
      auto_confirm_paid_orders:
        payload.auto_confirm_paid_orders !== undefined ? Boolean(payload.auto_confirm_paid_orders) : true,
      auto_generate_invoice_on_paid:
        payload.auto_generate_invoice_on_paid !== undefined
          ? Boolean(payload.auto_generate_invoice_on_paid)
          : true,
      email_notifications_enabled: Boolean(payload.email_notifications_enabled),
      sender_name: payload.sender_name?.trim() || 'VISTORA',
      sender_email: payload.sender_email?.trim() || null,
    };

    const { data } = await execQuery(
      supabase.from('business_settings').update(clean).eq('id', 1).select().single(),
      'Failed to save website settings.'
    );
    await logAdminAction('business_settings_updated', 'business_settings', '1', 'Updated store website settings');
    return data;
  },

  async uploadStoreLogo(file) {
    return uploadToStorage('store-assets', 'settings', file);
  },

  async saveShippingSettings(payload) {
    const supabase = requireSupabase();
    const clean = {
      shipping_enabled: Boolean(payload.shipping_enabled),
      default_shipping_charge:
        payload.default_shipping_charge !== '' && payload.default_shipping_charge !== null
          ? Number(payload.default_shipping_charge)
          : null,
      free_shipping_threshold:
        payload.free_shipping_threshold !== '' && payload.free_shipping_threshold !== null
          ? Number(payload.free_shipping_threshold)
          : null,
      estimated_delivery_days: payload.estimated_delivery_days?.trim() || null,
      cod_enabled: Boolean(payload.cod_enabled),
      delivery_notes: payload.delivery_notes?.trim() || null,
      pincode_check_enabled: Boolean(payload.pincode_check_enabled),
      allowed_pincodes: String(payload.allowed_pincodes_text || '')
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean),
      blocked_pincodes: String(payload.blocked_pincodes_text || '')
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean),
      default_shipping_tax_rate:
        payload.default_shipping_tax_rate !== '' && payload.default_shipping_tax_rate !== null
          ? Number(payload.default_shipping_tax_rate)
          : 0,
    };
    const { data } = await execQuery(
      supabase.from('shipping_settings').update(clean).eq('id', 1).select().single(),
      'Failed to save shipping settings.'
    );
    await logAdminAction('shipping_settings_updated', 'shipping_settings', '1', 'Updated shipping configuration');
    return data;
  },

  async saveShippingZone(payload, existingId = null) {
    const supabase = requireSupabase();
    const clean = {
      zone_name: payload.zone_name.trim(),
      states: String(payload.statesText || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      shipping_charge: Number(payload.shipping_charge || 0),
      free_shipping_threshold:
        payload.free_shipping_threshold !== '' && payload.free_shipping_threshold !== null
          ? Number(payload.free_shipping_threshold)
          : null,
      estimated_days: payload.estimated_days?.trim() || null,
      is_active: Boolean(payload.is_active),
    };

    if (existingId) {
      const { data } = await execQuery(
        supabase.from('shipping_zones').update(clean).eq('id', existingId).select().single(),
        'Failed to update shipping zone.'
      );
      return data;
    }
    const { data } = await execQuery(
      supabase.from('shipping_zones').insert(clean).select().single(),
      'Failed to create shipping zone.'
    );
    return data;
  },

  async deleteShippingZone(id) {
    const supabase = requireSupabase();
    await execQuery(supabase.from('shipping_zones').delete().eq('id', id), 'Failed to delete shipping zone.');
  },

  // ---------------- NOTIFICATIONS & ACTIVITY LOGS ----------------
  async listNotifications() {
    const supabase = requireSupabase();
    const { data } = await execQuery(
      supabase.from('admin_notifications').select('*').order('created_at', { ascending: false }).limit(100),
      'Failed to load notifications.'
    );
    return data || [];
  },

  async markNotificationRead(id) {
    const supabase = requireSupabase();
    const { data } = await execQuery(
      supabase
        .from('admin_notifications')
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq('id', id)
        .select()
        .single(),
      'Failed to mark notification read.'
    );
    return data;
  },

  async markAllNotificationsRead() {
    const supabase = requireSupabase();
    await execQuery(
      supabase
        .from('admin_notifications')
        .update({ is_read: true, read_at: new Date().toISOString() })
        .eq('is_read', false),
      'Failed to mark all notifications read.'
    );
  },

  async listActivityLogs({ search = '', entityType = 'all', limit = 100 } = {}) {
    const supabase = requireSupabase();
    let query = supabase
      .from('admin_activity_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (entityType !== 'all') query = query.eq('entity_type', entityType);
    if (search.trim()) {
      const q = search.trim();
      query = query.or(`actor_email.ilike.%${q}%,action_type.ilike.%${q}%,summary.ilike.%${q}%`);
    }

    const { data } = await execQuery(query, 'Failed to load activity logs.');
    return data || [];
  },

  // ---------------- ROLES, PERMISSIONS & ADMIN USERS ----------------
  async listRolesAndPermissions() {
    const supabase = requireSupabase();
    const [{ data: roles }, { data: permissions }, { data: rolePermissions }] = await Promise.all([
      execQuery(supabase.from('roles').select('*').order('name'), 'Failed to load roles.'),
      execQuery(
        supabase.from('permissions').select('*').order('resource').order('action'),
        'Failed to load permissions.'
      ),
      execQuery(supabase.from('role_permissions').select('*'), 'Failed to load role-permission mappings.'),
    ]);
    return {
      roles: roles || [],
      permissions: permissions || [],
      rolePermissions: rolePermissions || [],
    };
  },

  async toggleRolePermission(roleId, permissionId, assigned) {
    const supabase = requireSupabase();
    if (assigned) {
      await execQuery(
        supabase.from('role_permissions').delete().eq('role_id', roleId).eq('permission_id', permissionId),
        'Failed to revoke permission.'
      );
    } else {
      await execQuery(
        supabase.from('role_permissions').insert({ role_id: roleId, permission_id: permissionId }),
        'Failed to grant permission.'
      );
    }
    await logAdminAction('role_permission_changed', 'role', roleId, 'Updated role permissions');
  },

  async listAdminAndStaffUsers() {
    const supabase = requireSupabase();
    const { data } = await execQuery(
      supabase
        .from('profiles')
        .select('*, user_roles:user_roles!user_roles_user_id_fkey(id, role_id, is_active, role:roles(id, slug, name))')
        .in('account_type', ['admin', 'staff'])
        .order('created_at', { ascending: false }),
      'Failed to load administrator accounts.'
    );
    return data || [];
  },

  async assignRoleToUser(userId, roleSlug, accountType = 'admin') {
    return execRpc(
      'assign_user_role',
      {
        p_target_user_id: userId,
        p_role_slug: roleSlug,
        p_account_type: accountType,
      },
      'Failed to assign role.'
    );
  },

  async toggleUserActive(userId, isActive) {
    const supabase = requireSupabase();
    const { data } = await execQuery(
      supabase.from('profiles').update({ is_active: isActive }).eq('id', userId).select().single(),
      'Failed to update user active status.'
    );
    await logAdminAction(
      isActive ? 'admin_activated' : 'admin_deactivated',
      'profile',
      userId,
      `${isActive ? 'Activated' : 'Deactivated'} user profile`
    );
    return data;
  },
};
