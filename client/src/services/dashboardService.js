import { execQuery, execRpc, requireSupabase } from '@/services/supabaseService';

export const dashboardService = {
  async getSummary() {
    return execRpc('get_dashboard_summary', {}, 'Failed to load dashboard summary.');
  },

  async getLowStockItems(limit = 8) {
    const supabase = requireSupabase();
    const { data } = await execQuery(
      supabase
        .from('inventory')
        .select(
          `
          id,
          product_id,
          variant_id,
          stock_quantity,
          reserved_quantity,
          low_stock_threshold,
          updated_at,
          product:products(id, name, sku, is_active),
          variant:product_variants(id, variant_label, sku)
        `
        )
        .order('stock_quantity', { ascending: true })
        .limit(50),
      'Failed to load low-stock items.'
    );
    return (data || [])
      .filter((row) => row.stock_quantity === 0 || row.stock_quantity <= row.low_stock_threshold)
      .slice(0, limit);
  },

  async getRecentActivity(limit = 8) {
    const supabase = requireSupabase();
    const { data } = await execQuery(
      supabase
        .from('admin_activity_logs')
        .select('id, actor_email, actor_role, action_type, entity_type, summary, created_at')
        .order('created_at', { ascending: false })
        .limit(limit),
      'Failed to load recent admin activity.'
    );
    return data || [];
  },
};
