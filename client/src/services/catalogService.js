import {
  deleteFromStorage,
  execQuery,
  execRpc,
  logAdminAction,
  requireSupabase,
  uploadToStorage,
} from '@/services/supabaseService';
import { slugify } from '@/utils/adminHelpers';

export const catalogService = {
  // ---------------- BRANDS ----------------
  async listBrands({ search = '', status = 'all' } = {}) {
    const supabase = requireSupabase();
    let query = supabase.from('brands').select('*').order('name', { ascending: true });

    if (status === 'active') query = query.eq('is_active', true).eq('is_archived', false);
    if (status === 'inactive') query = query.eq('is_active', false).eq('is_archived', false);
    if (status === 'archived') query = query.eq('is_archived', true);
    if (status === 'all') query = query.eq('is_archived', false);
    if (search.trim()) {
      query = query.or(`name.ilike.%${search.trim()}%,country_of_origin.ilike.%${search.trim()}%`);
    }

    const { data } = await execQuery(query, 'Failed to fetch brands.');
    return data || [];
  },

  async saveBrand(payload, existingId = null) {
    const supabase = requireSupabase();
    const clean = {
      name: payload.name.trim(),
      slug: payload.slug?.trim() || slugify(payload.name),
      logo_url: payload.logo_url || null,
      logo_path: payload.logo_path || null,
      description: payload.description?.trim() || null,
      country_of_origin: payload.country_of_origin?.trim() || null,
      website_url: payload.website_url?.trim() || null,
      is_active: Boolean(payload.is_active),
      is_archived: Boolean(payload.is_archived),
    };

    if (existingId) {
      const { data } = await execQuery(
        supabase.from('brands').update(clean).eq('id', existingId).select().single(),
        'Failed to update brand.'
      );
      await logAdminAction('brand_updated', 'brand', existingId, `Updated brand ${clean.name}`);
      return data;
    }

    const { data } = await execQuery(
      supabase.from('brands').insert(clean).select().single(),
      'Failed to create brand.'
    );
    await logAdminAction('brand_created', 'brand', data.id, `Created brand ${clean.name}`);
    return data;
  },

  async deleteOrArchiveBrand(brand) {
    const supabase = requireSupabase();
    const { count } = await execQuery(
      supabase.from('products').select('*', { count: 'exact', head: true }).eq('brand_id', brand.id),
      'Failed to check brand references.'
    );

    if ((count || 0) > 0) {
      const { data } = await execQuery(
        supabase
          .from('brands')
          .update({ is_active: false, is_archived: true })
          .eq('id', brand.id)
          .select()
          .single(),
        'Failed to archive brand.'
      );
      await logAdminAction('brand_archived', 'brand', brand.id, `Archived referenced brand ${brand.name}`);
      return { action: 'archived', data };
    }

    if (brand.logo_path) {
      await deleteFromStorage('brand-assets', brand.logo_path).catch(() => {});
    }
    await execQuery(supabase.from('brands').delete().eq('id', brand.id), 'Failed to delete brand.');
    await logAdminAction('brand_deleted', 'brand', brand.id, `Deleted brand ${brand.name}`);
    return { action: 'deleted' };
  },

  async uploadBrandLogo(brandKey, file) {
    return uploadToStorage('brand-assets', `brands/${brandKey || 'temp'}`, file);
  },

  // ---------------- CATEGORIES ----------------
  async listCategories({ search = '', status = 'all' } = {}) {
    const supabase = requireSupabase();
    let query = supabase
      .from('categories')
      .select('*')
      .order('display_order', { ascending: true })
      .order('name', { ascending: true });

    if (status === 'active') query = query.eq('is_active', true);
    if (status === 'inactive') query = query.eq('is_active', false);
    if (search.trim()) {
      query = query.or(`name.ilike.%${search.trim()}%,slug.ilike.%${search.trim()}%`);
    }

    const { data } = await execQuery(query, 'Failed to fetch categories.');
    return data || [];
  },

  async saveCategory(payload, existingId = null) {
    const supabase = requireSupabase();
    if (existingId && payload.parent_id === existingId) {
      throw new Error('A category cannot be its own parent.');
    }

    const clean = {
      parent_id: payload.parent_id || null,
      name: payload.name.trim(),
      slug: payload.slug?.trim() || slugify(payload.name),
      description: payload.description?.trim() || null,
      image_url: payload.image_url || null,
      image_path: payload.image_path || null,
      icon_name: payload.icon_name?.trim() || null,
      display_order: Number(payload.display_order) || 0,
      is_active: Boolean(payload.is_active),
    };

    if (existingId) {
      const { data } = await execQuery(
        supabase.from('categories').update(clean).eq('id', existingId).select().single(),
        'Failed to update category.'
      );
      await logAdminAction('category_updated', 'category', existingId, `Updated category ${clean.name}`);
      return data;
    }

    const { data } = await execQuery(
      supabase.from('categories').insert(clean).select().single(),
      'Failed to create category.'
    );
    await logAdminAction('category_created', 'category', data.id, `Created category ${clean.name}`);
    return data;
  },

  async deleteCategory(category) {
    const supabase = requireSupabase();
    const [{ count: childCount }, { count: prodCount }] = await Promise.all([
      execQuery(
        supabase.from('categories').select('*', { count: 'exact', head: true }).eq('parent_id', category.id),
        'Failed to check subcategories.'
      ),
      execQuery(
        supabase
          .from('products')
          .select('*', { count: 'exact', head: true })
          .or(`category_id.eq.${category.id},subcategory_id.eq.${category.id}`),
        'Failed to check category products.'
      ),
    ]);

    if ((childCount || 0) > 0) {
      throw new Error('Cannot delete category because it has subcategories. Move or delete subcategories first.');
    }
    if ((prodCount || 0) > 0) {
      throw new Error('Cannot delete category because existing products reference it. Deactivate it instead.');
    }

    if (category.image_path) {
      await deleteFromStorage('category-images', category.image_path).catch(() => {});
    }
    await execQuery(supabase.from('categories').delete().eq('id', category.id), 'Failed to delete category.');
    await logAdminAction('category_deleted', 'category', category.id, `Deleted category ${category.name}`);
  },

  async uploadCategoryImage(catKey, file) {
    return uploadToStorage('category-images', `categories/${catKey || 'temp'}`, file);
  },

  // ---------------- PRODUCTS ----------------
  async listProducts({
    search = '',
    brandId = '',
    categoryId = '',
    status = 'active_and_inactive',
    sortBy = 'created_at',
    sortDir = 'desc',
    page = 1,
    pageSize = 15,
  } = {}) {
    const supabase = requireSupabase();
    let query = supabase
      .from('products')
      .select(
        `
        *,
        brand:brands(id, name),
        category:categories!products_category_id_fkey(id, name),
        subcategory:categories!products_subcategory_id_fkey(id, name),
        tax_class:tax_classes(id, name, code, hsn_code),
        images:product_images(id, image_url, storage_path, is_primary, sort_order),
        variants:product_variants(id, sku, variant_label, mrp, selling_price, is_active),
        inventory:inventory(id, variant_id, stock_quantity, reserved_quantity, low_stock_threshold)
      `,
        { count: 'exact' }
      );

    if (status === 'active') query = query.eq('is_active', true).eq('is_archived', false);
    else if (status === 'inactive') query = query.eq('is_active', false).eq('is_archived', false);
    else if (status === 'archived') query = query.eq('is_archived', true);
    else query = query.eq('is_archived', false);

    if (brandId) query = query.eq('brand_id', brandId);
    if (categoryId) query = query.eq('category_id', categoryId);
    if (search.trim()) {
      const q = search.trim();
      query = query.or(`name.ilike.%${q}%,sku.ilike.%${q}%,slug.ilike.%${q}%`);
    }

    const validSort = ['name', 'mrp', 'selling_price', 'created_at', 'updated_at'].includes(sortBy)
      ? sortBy
      : 'created_at';
    query = query.order(validSort, { ascending: sortDir === 'asc' });

    const from = (page - 1) * pageSize;
    const to = from + pageSize - 1;
    query = query.range(from, to);

    const { data, count } = await execQuery(query, 'Failed to load products.');
    return { items: data || [], total: count || 0 };
  },

  async getProductById(productId) {
    const supabase = requireSupabase();
    const { data } = await execQuery(
      supabase
        .from('products')
        .select(
          `
          *,
          brand:brands(id, name),
          category:categories!products_category_id_fkey(id, name),
          subcategory:categories!products_subcategory_id_fkey(id, name),
          tax_class:tax_classes(id, name, code, hsn_code),
          images:product_images(*),
          variants:product_variants(*),
          inventory:inventory(*)
        `
        )
        .eq('id', productId)
        .single(),
      'Failed to load product details.'
    );
    return data;
  },

  async saveProduct(payload, existingId = null) {
    const supabase = requireSupabase();
    const mrp = Number(payload.mrp);
    const sellingPrice = Number(payload.selling_price);
    if (!Number.isFinite(mrp) || mrp < 0) throw new Error('MRP must be a valid non-negative number.');
    if (!Number.isFinite(sellingPrice) || sellingPrice < 0) {
      throw new Error('Selling price must be a valid non-negative number.');
    }
    if (sellingPrice > mrp) {
      throw new Error('Selling price cannot exceed MRP.');
    }

    // Note: discount_percent is a GENERATED ALWAYS column in PostgreSQL — omit it from write payloads.
    const clean = {
      brand_id: payload.brand_id,
      category_id: payload.category_id,
      subcategory_id: payload.subcategory_id || null,
      tax_class_id: payload.tax_class_id || null,
      product_type: payload.product_type || 'physical',
      name: payload.name.trim(),
      slug: payload.slug?.trim() || slugify(payload.name),
      sku: payload.sku.trim().toUpperCase(),
      barcode: payload.barcode?.trim() || null,
      short_description: payload.short_description?.trim() || null,
      description: payload.description?.trim() || null,
      skin_types: Array.isArray(payload.skin_types) ? payload.skin_types : [],
      concerns: Array.isArray(payload.concerns) ? payload.concerns : [],
      specifications: payload.specifications || {},
      mrp,
      selling_price: sellingPrice,
      has_variants: Boolean(payload.has_variants),
      is_featured: Boolean(payload.is_featured),
      is_best_seller: Boolean(payload.is_best_seller),
      is_new_arrival: Boolean(payload.is_new_arrival),
      is_active: Boolean(payload.is_active),
      is_archived: Boolean(payload.is_archived),
    };

    if (existingId) {
      const { data } = await execQuery(
        supabase.from('products').update(clean).eq('id', existingId).select().single(),
        'Failed to update product.'
      );
      await logAdminAction('product_updated', 'product', existingId, `Updated product ${clean.name}`);
      return data;
    }

    const { data } = await execQuery(
      supabase.from('products').insert(clean).select().single(),
      'Failed to create product.'
    );

    const initialStock = Number(payload.initial_stock || 0);
    const lowThreshold = Number(payload.low_stock_threshold ?? 5);
    if (!clean.has_variants && initialStock >= 0) {
      await execRpc(
        'adjust_inventory',
        {
          p_product_id: data.id,
          p_variant_id: null,
          p_change_amount: initialStock,
          p_reason: 'initial_stock',
          p_notes: 'Initial stock on product creation',
          p_low_stock_threshold: lowThreshold,
        },
        'Product created, but initial inventory setup failed.'
      ).catch(async (err) => {
        // When initial_stock is 0, adjust_inventory throws if change_amount=0 and threshold not passed,
        // but we pass p_low_stock_threshold so 0 creates no inventory row unless stock > 0. Ignore 0-stock noop.
        if (initialStock > 0) throw err;
      });
    }

    await logAdminAction('product_created', 'product', data.id, `Created product ${clean.name}`);
    return data;
  },

  async toggleProductActive(product) {
    const supabase = requireSupabase();
    const nextActive = !product.is_active;
    const { data } = await execQuery(
      supabase.from('products').update({ is_active: nextActive }).eq('id', product.id).select().single(),
      'Failed to update product status.'
    );
    await logAdminAction(
      nextActive ? 'product_activated' : 'product_deactivated',
      'product',
      product.id,
      `${nextActive ? 'Activated' : 'Deactivated'} ${product.name}`
    );
    return data;
  },

  async archiveOrDeleteProduct(product) {
    const supabase = requireSupabase();
    const { count } = await execQuery(
      supabase
        .from('order_items')
        .select('*', { count: 'exact', head: true })
        .eq('product_id', product.id),
      'Failed to check product order references.'
    );

    if ((count || 0) > 0) {
      const { data } = await execQuery(
        supabase
          .from('products')
          .update({ is_active: false, is_archived: true })
          .eq('id', product.id)
          .select()
          .single(),
        'Failed to archive product.'
      );
      await logAdminAction('product_archived', 'product', product.id, `Archived ordered product ${product.name}`);
      return { action: 'archived', data };
    }

    // Cleanup product image objects from storage before deleting DB row
    const { data: imgs } = await execQuery(
      supabase.from('product_images').select('storage_path').eq('product_id', product.id),
      'Failed to fetch product images for cleanup.'
    );
    for (const img of imgs || []) {
      if (img.storage_path) {
        await deleteFromStorage('product-images', img.storage_path).catch(() => {});
      }
    }

    await execQuery(supabase.from('products').delete().eq('id', product.id), 'Failed to delete product.');
    await logAdminAction('product_deleted', 'product', product.id, `Deleted product ${product.name}`);
    return { action: 'deleted' };
  },

  // ---------------- PRODUCT IMAGES ----------------
  async uploadAndAttachProductImage(productId, file, { altText = '', isPrimary = false, sortOrder = 0 } = {}) {
    const supabase = requireSupabase();
    const uploaded = await uploadToStorage('product-images', `products/${productId}`, file);

    try {
      const { data } = await execQuery(
        supabase
          .from('product_images')
          .insert({
            product_id: productId,
            image_url: uploaded.publicUrl,
            storage_path: uploaded.path,
            alt_text: altText || file.name,
            is_primary: Boolean(isPrimary),
            sort_order: Number(sortOrder) || 0,
          })
          .select()
          .single(),
        'Failed to save product image metadata.'
      );
      await logAdminAction('product_image_added', 'product_image', data.id, `Added image to product ${productId}`);
      return data;
    } catch (err) {
      // Prevent orphaned storage file if DB metadata insert fails
      await deleteFromStorage('product-images', uploaded.path).catch(() => {});
      throw err;
    }
  },

  async setPrimaryProductImage(imageId) {
    const supabase = requireSupabase();
    const { data } = await execQuery(
      supabase.from('product_images').update({ is_primary: true }).eq('id', imageId).select().single(),
      'Failed to set primary image.'
    );
    return data;
  },

  async updateProductImageOrder(imageId, sortOrder) {
    const supabase = requireSupabase();
    const { data } = await execQuery(
      supabase
        .from('product_images')
        .update({ sort_order: Number(sortOrder) || 0 })
        .eq('id', imageId)
        .select()
        .single(),
      'Failed to reorder image.'
    );
    return data;
  },

  async replaceProductImage(image, newFile) {
    const supabase = requireSupabase();
    const uploaded = await uploadToStorage('product-images', `products/${image.product_id}`, newFile);
    try {
      const { data } = await execQuery(
        supabase
          .from('product_images')
          .update({
            image_url: uploaded.publicUrl,
            storage_path: uploaded.path,
          })
          .eq('id', image.id)
          .select()
          .single(),
        'Failed to replace product image metadata.'
      );
      if (image.storage_path) {
        await deleteFromStorage('product-images', image.storage_path).catch(() => {});
      }
      return data;
    } catch (err) {
      await deleteFromStorage('product-images', uploaded.path).catch(() => {});
      throw err;
    }
  },

  async deleteProductImage(image) {
    const supabase = requireSupabase();
    await execQuery(supabase.from('product_images').delete().eq('id', image.id), 'Failed to delete product image.');
    if (image.storage_path) {
      await deleteFromStorage('product-images', image.storage_path).catch(() => {});
    }
    await logAdminAction('product_image_deleted', 'product_image', image.id, 'Removed product image');
  },

  // ---------------- PRODUCT VARIANTS ----------------
  async saveVariant(productId, payload, existingId = null) {
    const supabase = requireSupabase();
    const mrp = payload.mrp !== '' && payload.mrp !== null && payload.mrp !== undefined ? Number(payload.mrp) : null;
    const sellingPrice =
      payload.selling_price !== '' && payload.selling_price !== null && payload.selling_price !== undefined
        ? Number(payload.selling_price)
        : null;

    if (mrp !== null && sellingPrice !== null && sellingPrice > mrp) {
      throw new Error('Variant selling price cannot exceed variant MRP.');
    }

    const clean = {
      product_id: productId,
      sku: payload.sku.trim().toUpperCase(),
      barcode: payload.barcode?.trim() || null,
      variant_label: payload.variant_label.trim(),
      size_label: payload.size_label?.trim() || null,
      volume_label: payload.volume_label?.trim() || null,
      weight_label: payload.weight_label?.trim() || null,
      pack_size: payload.pack_size?.trim() || null,
      colour_name: payload.colour_name?.trim() || null,
      colour_hex: payload.colour_hex?.trim() || null,
      shade_name: payload.shade_name?.trim() || null,
      skin_type_tag: payload.skin_type_tag?.trim() || null,
      custom_attribute_name: payload.custom_attribute_name?.trim() || null,
      custom_attribute_value: payload.custom_attribute_value?.trim() || null,
      mrp,
      selling_price: sellingPrice,
      is_active: Boolean(payload.is_active),
    };

    if (existingId) {
      const { data } = await execQuery(
        supabase.from('product_variants').update(clean).eq('id', existingId).select().single(),
        'Failed to update variant.'
      );
      await logAdminAction('variant_updated', 'product_variant', existingId, `Updated variant ${clean.variant_label}`);
      return data;
    }

    const { data } = await execQuery(
      supabase.from('product_variants').insert(clean).select().single(),
      'Failed to create variant.'
    );
    await supabase.from('products').update({ has_variants: true }).eq('id', productId);

    const initialStock = Number(payload.initial_stock || 0);
    if (initialStock > 0) {
      await execRpc(
        'adjust_inventory',
        {
          p_product_id: productId,
          p_variant_id: data.id,
          p_change_amount: initialStock,
          p_reason: 'initial_stock',
          p_notes: `Initial stock for variant ${clean.variant_label}`,
        },
        'Variant created, but initial stock update failed.'
      );
    }

    await logAdminAction('variant_created', 'product_variant', data.id, `Created variant ${clean.variant_label}`);
    return data;
  },

  async deleteVariant(variantId, productId) {
    const supabase = requireSupabase();
    await execQuery(
      supabase.from('product_variants').delete().eq('id', variantId),
      'Failed to delete variant.'
    );
    const { count } = await execQuery(
      supabase.from('product_variants').select('*', { count: 'exact', head: true }).eq('product_id', productId),
      'Failed to check remaining variants.'
    );
    if ((count || 0) === 0) {
      await supabase.from('products').update({ has_variants: false }).eq('id', productId);
    }
    await logAdminAction('variant_deleted', 'product_variant', variantId, 'Deleted product variant');
  },

  // ---------------- PRICING RPC ----------------
  async updatePricing({ productId, variantId = null, mrp, sellingPrice, isActive }) {
    return execRpc(
      'update_product_pricing',
      {
        p_product_id: productId,
        p_variant_id: variantId || null,
        p_mrp: mrp !== undefined && mrp !== '' ? Number(mrp) : null,
        p_selling_price: sellingPrice !== undefined && sellingPrice !== '' ? Number(sellingPrice) : null,
        p_is_active: isActive !== undefined ? Boolean(isActive) : null,
      },
      'Failed to update pricing.'
    );
  },
};
