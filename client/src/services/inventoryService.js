import { execQuery, execRpc, requireSupabase } from '@/services/supabaseService';

export const inventoryService = {
  async listInventory({ search = '', stockFilter = 'all' } = {}) {
    const supabase = requireSupabase();
    const { data } = await execQuery(
      supabase
        .from('inventory')
        .select(
          `
          *,
          product:products(id, name, sku, is_active, is_archived, brand:brands(name)),
          variant:product_variants(id, variant_label, sku, is_active)
        `
        )
        .order('updated_at', { ascending: false }),
      'Failed to load inventory.'
    );

    let items = (data || []).filter((row) => row.product && !row.product.is_archived);
    if (stockFilter === 'low') {
      items = items.filter((row) => row.stock_quantity > 0 && row.stock_quantity <= row.low_stock_threshold);
    } else if (stockFilter === 'out') {
      items = items.filter((row) => row.stock_quantity === 0);
    } else if (stockFilter === 'in_stock') {
      items = items.filter((row) => row.stock_quantity > row.low_stock_threshold);
    }

    if (search.trim()) {
      const q = search.trim().toLowerCase();
      items = items.filter(
        (row) =>
          row.product?.name?.toLowerCase().includes(q) ||
          row.product?.sku?.toLowerCase().includes(q) ||
          row.variant?.variant_label?.toLowerCase().includes(q) ||
          row.variant?.sku?.toLowerCase().includes(q)
      );
    }

    return items;
  },

  async listProductsWithoutInventory() {
    const supabase = requireSupabase();
    const [{ data: products }, { data: invRows }] = await Promise.all([
      execQuery(
        supabase
          .from('products')
          .select('id, name, sku, has_variants, variants:product_variants(id, variant_label, sku)')
          .eq('is_archived', false)
          .order('name'),
        'Failed to load products.'
      ),
      execQuery(supabase.from('inventory').select('product_id, variant_id'), 'Failed to load inventory keys.'),
    ]);

    const existingSet = new Set(
      (invRows || []).map((r) => `${r.product_id}:${r.variant_id || 'default'}`)
    );

    const options = [];
    for (const p of products || []) {
      if (p.has_variants && p.variants?.length > 0) {
        for (const v of p.variants) {
          if (!existingSet.has(`${p.id}:${v.id}`)) {
            options.push({
              product_id: p.id,
              variant_id: v.id,
              label: `${p.name} — ${v.variant_label} (${v.sku})`,
            });
          }
        }
      } else if (!existingSet.has(`${p.id}:default`)) {
        options.push({
          product_id: p.id,
          variant_id: null,
          label: `${p.name} (${p.sku})`,
        });
      }
    }
    return options;
  },

  async adjustStock({
    productId,
    variantId = null,
    changeAmount,
    reason,
    notes = '',
    lowStockThreshold = null,
  }) {
    return execRpc(
      'adjust_inventory',
      {
        p_product_id: productId,
        p_variant_id: variantId || null,
        p_change_amount: Number(changeAmount) || 0,
        p_reason: reason,
        p_notes: notes?.trim() || null,
        p_low_stock_threshold:
          lowStockThreshold !== null && lowStockThreshold !== '' ? Number(lowStockThreshold) : null,
      },
      'Failed to adjust inventory.'
    );
  },

  async listMovements({ limit = 100 } = {}) {
    const supabase = requireSupabase();
    const { data } = await execQuery(
      supabase
        .from('inventory_movements')
        .select(
          `
          *,
          product:products(id, name, sku),
          variant:product_variants(id, variant_label, sku),
          actor:profiles(id, full_name, email)
        `
        )
        .order('created_at', { ascending: false })
        .limit(limit),
      'Failed to load inventory movements.'
    );
    return data || [];
  },
};
