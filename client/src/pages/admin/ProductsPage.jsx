import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  Edit2,
  ImagePlus,
  Layers,
  Package,
  Plus,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  AdminButton,
  ConfirmDialog,
  DataTable,
  EmptyState,
  ErrorAlert,
  FormField,
  LoadingState,
  Modal,
  PageHeader,
  Pagination,
  SearchFilterBar,
  SelectInput,
  StatusBadge,
  TextInput,
  TextareaInput,
  ToggleCheckbox,
} from '@/components/admin/AdminUI';
import { useToast } from '@/contexts/ToastContext';
import { catalogService } from '@/services/catalogService';
import { taxCouponService } from '@/services/taxCouponService';
import { formatInr, slugify } from '@/utils/adminHelpers';

const EMPTY_PRODUCT = {
  name: '',
  slug: '',
  sku: '',
  barcode: '',
  brand_id: '',
  category_id: '',
  subcategory_id: '',
  tax_class_id: '',
  product_type: 'physical',
  short_description: '',
  description: '',
  skin_types_text: '',
  concerns_text: '',
  mrp: '',
  selling_price: '',
  initial_stock: '0',
  low_stock_threshold: '5',
  has_variants: false,
  is_featured: false,
  is_best_seller: false,
  is_new_arrival: false,
  is_active: true,
};

const EMPTY_VARIANT = {
  sku: '',
  barcode: '',
  variant_label: '',
  size_label: '',
  volume_label: '',
  weight_label: '',
  pack_size: '',
  colour_name: '',
  colour_hex: '',
  shade_name: '',
  skin_type_tag: '',
  custom_attribute_name: '',
  custom_attribute_value: '',
  mrp: '',
  selling_price: '',
  initial_stock: '0',
  is_active: true,
};

export function ProductsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [brandFilter, setBrandFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('active_and_inactive');
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState('desc');
  const [page, setPage] = useState(1);
  const pageSize = 12;

  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [form, setForm] = useState(EMPTY_PRODUCT);

  const [detailModalProductId, setDetailModalProductId] = useState(null);
  const [detailTab, setDetailTab] = useState('images'); // 'images' | 'variants'
  const [variantForm, setVariantForm] = useState(EMPTY_VARIANT);
  const [editingVariant, setEditingVariant] = useState(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [confirmDelete, setConfirmDelete] = useState(null);

  const {
    data: productsResult,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-products', search, brandFilter, categoryFilter, statusFilter, sortBy, sortDir, page],
    queryFn: () =>
      catalogService.listProducts({
        search,
        brandId: brandFilter,
        categoryId: categoryFilter,
        status: statusFilter,
        sortBy,
        sortDir,
        page,
        pageSize,
      }),
  });

  const { data: brands = [] } = useQuery({
    queryKey: ['admin-brands-lookup'],
    queryFn: () => catalogService.listBrands({ status: 'all' }),
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['admin-categories-lookup'],
    queryFn: () => catalogService.listCategories(),
  });

  const { data: taxClasses = [] } = useQuery({
    queryKey: ['admin-tax-classes-lookup'],
    queryFn: () => taxCouponService.listTaxClasses(),
  });

  const {
    data: detailProduct,
    isLoading: loadingDetail,
    refetch: refetchDetail,
  } = useQuery({
    queryKey: ['admin-product-detail', detailModalProductId],
    queryFn: () => catalogService.getProductById(detailModalProductId),
    enabled: Boolean(detailModalProductId),
  });

  const parentCategories = useMemo(() => categories.filter((c) => !c.parent_id), [categories]);
  const subcategories = useMemo(
    () => categories.filter((c) => c.parent_id && c.parent_id === form.category_id),
    [categories, form.category_id]
  );

  const saveProductMutation = useMutation({
    mutationFn: ({ payload, id }) => catalogService.saveProduct(payload, id),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-summary'] });
      toast.success(editingProduct ? 'Product updated' : 'Product created', saved.name);
      setProductModalOpen(false);
      setEditingProduct(null);
    },
    onError: (err) => toast.error('Unable to save product', err.message),
  });

  const toggleActiveMutation = useMutation({
    mutationFn: (product) => catalogService.toggleProductActive(product),
    onSuccess: (updated) => {
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      toast.success(updated.is_active ? 'Product activated' : 'Product deactivated');
    },
    onError: (err) => toast.error('Status update failed', err.message),
  });

  const deleteProductMutation = useMutation({
    mutationFn: (product) => catalogService.archiveOrDeleteProduct(product),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      toast.success(
        res.action === 'archived' ? 'Product archived' : 'Product deleted',
        res.action === 'archived'
          ? 'Product has order history, so it was safely archived.'
          : 'Product removed cleanly.'
      );
      setConfirmDelete(null);
    },
    onError: (err) => toast.error('Delete failed', err.message),
  });

  const saveVariantMutation = useMutation({
    mutationFn: ({ productId, payload, variantId }) =>
      catalogService.saveVariant(productId, payload, variantId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      refetchDetail();
      setEditingVariant(null);
      setVariantForm(EMPTY_VARIANT);
      toast.success(editingVariant ? 'Variant updated' : 'Variant added');
    },
    onError: (err) => toast.error('Variant error', err.message),
  });

  const openCreate = () => {
    setEditingProduct(null);
    setForm(EMPTY_PRODUCT);
    setProductModalOpen(true);
  };

  const openEdit = (p) => {
    setEditingProduct(p);
    setForm({
      name: p.name || '',
      slug: p.slug || '',
      sku: p.sku || '',
      barcode: p.barcode || '',
      brand_id: p.brand_id || '',
      category_id: p.category_id || '',
      subcategory_id: p.subcategory_id || '',
      tax_class_id: p.tax_class_id || '',
      product_type: p.product_type || 'physical',
      short_description: p.short_description || '',
      description: p.description || '',
      skin_types_text: (p.skin_types || []).join(', '),
      concerns_text: (p.concerns || []).join(', '),
      mrp: String(p.mrp ?? ''),
      selling_price: String(p.selling_price ?? ''),
      initial_stock: '0',
      low_stock_threshold: '5',
      has_variants: Boolean(p.has_variants),
      is_featured: Boolean(p.is_featured),
      is_best_seller: Boolean(p.is_best_seller),
      is_new_arrival: Boolean(p.is_new_arrival),
      is_active: Boolean(p.is_active),
    });
    setProductModalOpen(true);
  };

  const handleProductSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.sku.trim() || !form.brand_id || !form.category_id) {
      toast.error('Missing fields', 'Name, SKU, Brand, and Category are required.');
      return;
    }
    saveProductMutation.mutate({
      id: editingProduct?.id || null,
      payload: {
        ...form,
        skin_types: form.skin_types_text
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        concerns: form.concerns_text
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      },
    });
  };

  const handleUploadProductImages = async (files) => {
    if (!detailModalProductId || !files?.length) return;
    setUploadingImage(true);
    try {
      const existingCount = detailProduct?.images?.length || 0;
      for (let i = 0; i < files.length; i += 1) {
        await catalogService.uploadAndAttachProductImage(detailModalProductId, files[i], {
          isPrimary: existingCount === 0 && i === 0,
          sortOrder: existingCount + i,
        });
      }
      await refetchDetail();
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      toast.success('Images uploaded');
    } catch (err) {
      toast.error('Image upload failed', err.message);
    } finally {
      setUploadingImage(false);
    }
  };

  const handleReplaceImage = async (img, file) => {
    setUploadingImage(true);
    try {
      await catalogService.replaceProductImage(img, file);
      await refetchDetail();
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      toast.success('Image replaced');
    } catch (err) {
      toast.error('Replace failed', err.message);
    } finally {
      setUploadingImage(false);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Product',
      render: (row) => {
        const primaryImg =
          row.images?.find((img) => img.is_primary) || row.images?.[0] || null;
        return (
          <div className="flex items-center gap-3">
            {primaryImg ? (
              <img
                src={primaryImg.image_url}
                alt={row.name}
                className="h-11 w-11 shrink-0 rounded-[var(--radius-sm)] border border-[var(--color-sand)] object-cover"
              />
            ) : (
              <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--radius-sm)] border border-dashed border-[var(--color-sand)] bg-[var(--color-cream)] text-[var(--color-taupe)]">
                <Package className="h-4 w-4" aria-hidden="true" />
              </span>
            )}
            <div className="min-w-0">
              <p className="truncate font-medium text-[var(--color-ink)]">{row.name}</p>
              <p className="text-xs text-[var(--color-taupe)]">
                SKU: {row.sku} &bull; {row.brand?.name || '—'}
              </p>
            </div>
          </div>
        );
      },
    },
    {
      key: 'category',
      header: 'Category',
      render: (row) => (
        <div className="text-xs">
          <p className="font-medium text-[var(--color-ink)]">{row.category?.name || '—'}</p>
          {row.subcategory?.name ? (
            <p className="text-[var(--color-taupe)]">{row.subcategory.name}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: 'price',
      header: 'MRP / Selling',
      render: (row) => (
        <div className="text-xs">
          <p className="font-semibold text-[var(--color-ink)]">{formatInr(row.selling_price)}</p>
          {Number(row.mrp) > Number(row.selling_price) ? (
            <p className="text-[var(--color-taupe)]">
              <span className="line-through">{formatInr(row.mrp)}</span> ({row.discount_percent}% off)
            </p>
          ) : (
            <p className="text-[var(--color-taupe)]">MRP {formatInr(row.mrp)}</p>
          )}
        </div>
      ),
    },
    {
      key: 'stock',
      header: 'Stock & Variants',
      render: (row) => {
        const totalStock = (row.inventory || []).reduce((sum, inv) => sum + (inv.stock_quantity || 0), 0);
        const variantCount = row.variants?.length || 0;
        return (
          <div className="text-xs">
            <StatusBadge
              label={`${totalStock} units`}
              tone={totalStock === 0 ? 'error' : totalStock <= 5 ? 'warning' : 'success'}
            />
            <p className="mt-1 text-[var(--color-taupe)]">
              {variantCount > 0 ? `${variantCount} variants` : 'Single item'}
            </p>
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <div className="flex flex-col gap-1">
          <StatusBadge
            label={row.is_archived ? 'Archived' : row.is_active ? 'Active' : 'Inactive'}
            tone={row.is_archived ? 'warning' : row.is_active ? 'success' : 'neutral'}
          />
          {row.is_featured ? <StatusBadge label="Featured" tone="blush" /> : null}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="inline-flex flex-wrap justify-end gap-1.5">
          <AdminButton
            variant="secondary"
            size="sm"
            onClick={() => {
              setDetailModalProductId(row.id);
              setDetailTab('images');
            }}
            title="Manage Images & Variants"
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            Media / Variants
          </AdminButton>
          <AdminButton variant="secondary" size="sm" onClick={() => openEdit(row)}>
            <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </AdminButton>
          <AdminButton
            variant="ghost"
            size="sm"
            onClick={() => toggleActiveMutation.mutate(row)}
            title={row.is_active ? 'Deactivate' : 'Activate'}
          >
            <CheckCircle2
              className={`h-4 w-4 ${row.is_active ? 'text-[var(--color-success)]' : 'text-[var(--color-taupe)]'}`}
              aria-hidden="true"
            />
          </AdminButton>
          <AdminButton variant="ghost" size="sm" onClick={() => setConfirmDelete(row)}>
            <Trash2 className="h-3.5 w-3.5 text-[var(--color-error)]" aria-hidden="true" />
          </AdminButton>
        </div>
      ),
    },
  ];

  const items = productsResult?.items || [];
  const total = productsResult?.total || 0;

  return (
    <div>
      <PageHeader
        eyebrow="Catalogue"
        title="Product Management"
        description="Manage VISTORA beauty products, multi-image galleries, and optional shade/size/volume variants."
        actions={
          <AdminButton variant="primary" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Product
          </AdminButton>
        }
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPage(1);
        }}
        searchPlaceholder="Search by product name, SKU, or slug..."
      >
        <SelectInput
          aria-label="Filter by brand"
          value={brandFilter}
          onChange={(e) => {
            setBrandFilter(e.target.value);
            setPage(1);
          }}
          className="w-auto min-w-[140px]"
        >
          <option value="">All Brands</option>
          {brands.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </SelectInput>

        <SelectInput
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) => {
            setCategoryFilter(e.target.value);
            setPage(1);
          }}
          className="w-auto min-w-[160px]"
        >
          <option value="">All Categories</option>
          {parentCategories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </SelectInput>

        <SelectInput
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="w-auto min-w-[140px]"
        >
          <option value="active_and_inactive">Active &amp; Inactive</option>
          <option value="active">Active Only</option>
          <option value="inactive">Inactive Only</option>
          <option value="archived">Archived</option>
        </SelectInput>

        <SelectInput
          aria-label="Sort products"
          value={`${sortBy}:${sortDir}`}
          onChange={(e) => {
            const [col, dir] = e.target.value.split(':');
            setSortBy(col);
            setSortDir(dir);
          }}
          className="w-auto min-w-[155px]"
        >
          <option value="created_at:desc">Newest First</option>
          <option value="name:asc">Name (A–Z)</option>
          <option value="selling_price:asc">Price: Low to High</option>
          <option value="selling_price:desc">Price: High to Low</option>
        </SelectInput>
      </SearchFilterBar>

      <ErrorAlert message={isError ? error?.message : ''} onRetry={refetch} />

      {isLoading ? (
        <LoadingState label="Loading product catalogue..." />
      ) : (
        <>
          <DataTable
            columns={columns}
            rows={items}
            emptyState={
              <EmptyState
                icon={Package}
                title="No products in catalogue"
                description="Add your first beauty product (~50 initial products target) with real INR MRP, selling price, SKU, and images."
                action={
                  <AdminButton variant="primary" onClick={openCreate}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add First Product
                  </AdminButton>
                }
              />
            }
          />
          <Pagination page={page} pageSize={pageSize} total={total} onPageChange={setPage} />
        </>
      )}

      {/* Create / Edit Product Modal */}
      <Modal
        isOpen={productModalOpen}
        onClose={() => setProductModalOpen(false)}
        title={editingProduct ? `Edit Product: ${editingProduct.name}` : 'Create Beauty Product'}
        size="lg"
      >
        <form onSubmit={handleProductSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Product Name" htmlFor="prod-name" required>
              <TextInput
                id="prod-name"
                value={form.name}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    name: e.target.value,
                    slug: editingProduct ? p.slug : slugify(e.target.value),
                  }))
                }
                required
              />
            </FormField>
            <FormField label="URL Slug" htmlFor="prod-slug" required>
              <TextInput
                id="prod-slug"
                value={form.slug}
                onChange={(e) => setForm((p) => ({ ...p, slug: slugify(e.target.value) }))}
                required
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="SKU (Unique)" htmlFor="prod-sku" required>
              <TextInput
                id="prod-sku"
                placeholder="VIS-SKN-001"
                value={form.sku}
                onChange={(e) => setForm((p) => ({ ...p, sku: e.target.value.toUpperCase() }))}
                required
              />
            </FormField>
            <FormField label="Barcode / EAN" htmlFor="prod-barcode">
              <TextInput
                id="prod-barcode"
                value={form.barcode}
                onChange={(e) => setForm((p) => ({ ...p, barcode: e.target.value }))}
              />
            </FormField>
            <FormField label="Product Type" htmlFor="prod-type">
              <SelectInput
                id="prod-type"
                value={form.product_type}
                onChange={(e) => setForm((p) => ({ ...p, product_type: e.target.value }))}
              >
                <option value="physical">Physical Product</option>
                <option value="digital">Digital Product</option>
              </SelectInput>
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FormField label="Brand" htmlFor="prod-brand" required>
              <SelectInput
                id="prod-brand"
                value={form.brand_id}
                onChange={(e) => setForm((p) => ({ ...p, brand_id: e.target.value }))}
                required
              >
                <option value="">Select brand...</option>
                {brands.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="Main Category" htmlFor="prod-cat" required>
              <SelectInput
                id="prod-cat"
                value={form.category_id}
                onChange={(e) =>
                  setForm((p) => ({ ...p, category_id: e.target.value, subcategory_id: '' }))
                }
                required
              >
                <option value="">Select category...</option>
                {parentCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="Subcategory" htmlFor="prod-subcat">
              <SelectInput
                id="prod-subcat"
                value={form.subcategory_id}
                onChange={(e) => setForm((p) => ({ ...p, subcategory_id: e.target.value }))}
                disabled={!form.category_id}
              >
                <option value="">None</option>
                {subcategories.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    {sc.name}
                  </option>
                ))}
              </SelectInput>
            </FormField>

            <FormField label="GST Tax Class" htmlFor="prod-tax">
              <SelectInput
                id="prod-tax"
                value={form.tax_class_id}
                onChange={(e) => setForm((p) => ({ ...p, tax_class_id: e.target.value }))}
              >
                <option value="">Unassigned</option>
                {taxClasses.map((tc) => (
                  <option key={tc.id} value={tc.id}>
                    {tc.name} ({tc.code})
                  </option>
                ))}
              </SelectInput>
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FormField label="MRP (INR)" htmlFor="prod-mrp" required>
              <TextInput
                id="prod-mrp"
                type="number"
                step="0.01"
                min="0"
                value={form.mrp}
                onChange={(e) => setForm((p) => ({ ...p, mrp: e.target.value }))}
                required
              />
            </FormField>
            <FormField
              label="Selling Price (INR)"
              htmlFor="prod-selling"
              required
              hint="Must be <= MRP"
            >
              <TextInput
                id="prod-selling"
                type="number"
                step="0.01"
                min="0"
                value={form.selling_price}
                onChange={(e) => setForm((p) => ({ ...p, selling_price: e.target.value }))}
                required
              />
            </FormField>
            {!editingProduct && !form.has_variants ? (
              <>
                <FormField label="Initial Stock" htmlFor="prod-stock">
                  <TextInput
                    id="prod-stock"
                    type="number"
                    min="0"
                    value={form.initial_stock}
                    onChange={(e) => setForm((p) => ({ ...p, initial_stock: e.target.value }))}
                  />
                </FormField>
                <FormField label="Low-Stock Threshold" htmlFor="prod-threshold">
                  <TextInput
                    id="prod-threshold"
                    type="number"
                    min="0"
                    value={form.low_stock_threshold}
                    onChange={(e) => setForm((p) => ({ ...p, low_stock_threshold: e.target.value }))}
                  />
                </FormField>
              </>
            ) : null}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Suitable Skin Types (comma-separated)"
              htmlFor="prod-skin"
              hint="e.g. Dry, Oily, Sensitive, Combination"
            >
              <TextInput
                id="prod-skin"
                value={form.skin_types_text}
                onChange={(e) => setForm((p) => ({ ...p, skin_types_text: e.target.value }))}
              />
            </FormField>
            <FormField
              label="Beauty Concerns (comma-separated)"
              htmlFor="prod-concerns"
              hint="e.g. Hydration, Acne, Sun Protection"
            >
              <TextInput
                id="prod-concerns"
                value={form.concerns_text}
                onChange={(e) => setForm((p) => ({ ...p, concerns_text: e.target.value }))}
              />
            </FormField>
          </div>

          <FormField label="Short Description" htmlFor="prod-short-desc">
            <TextInput
              id="prod-short-desc"
              value={form.short_description}
              onChange={(e) => setForm((p) => ({ ...p, short_description: e.target.value }))}
            />
          </FormField>

          <FormField label="Full Description" htmlFor="prod-desc">
            <TextareaInput
              id="prod-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
          </FormField>

          <div className="grid gap-3 rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-ivory)] p-4 sm:grid-cols-2 lg:grid-cols-3">
            <ToggleCheckbox
              label="Active"
              checked={form.is_active}
              onChange={(v) => setForm((p) => ({ ...p, is_active: v }))}
            />
            <ToggleCheckbox
              label="Featured Product"
              checked={form.is_featured}
              onChange={(v) => setForm((p) => ({ ...p, is_featured: v }))}
            />
            <ToggleCheckbox
              label="Best Seller"
              checked={form.is_best_seller}
              onChange={(v) => setForm((p) => ({ ...p, is_best_seller: v }))}
            />
            <ToggleCheckbox
              label="New Arrival"
              checked={form.is_new_arrival}
              onChange={(v) => setForm((p) => ({ ...p, is_new_arrival: v }))}
            />
            <ToggleCheckbox
              label="Has Variants"
              hint="Optional — enable only if product has shades, sizes, or pack variants"
              checked={form.has_variants}
              onChange={(v) => setForm((p) => ({ ...p, has_variants: v }))}
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-[var(--color-sand)] pt-4">
            <AdminButton variant="secondary" onClick={() => setProductModalOpen(false)}>
              Cancel
            </AdminButton>
            <AdminButton type="submit" isLoading={saveProductMutation.isPending}>
              {editingProduct ? 'Save Product' : 'Create Product'}
            </AdminButton>
          </div>
        </form>
      </Modal>

      {/* Media Gallery & Optional Variants Modal */}
      <Modal
        isOpen={Boolean(detailModalProductId)}
        onClose={() => {
          setDetailModalProductId(null);
          setEditingVariant(null);
          setVariantForm(EMPTY_VARIANT);
        }}
        title={detailProduct ? `Manage Media & Variants: ${detailProduct.name}` : 'Product Media & Variants'}
        size="lg"
      >
        {loadingDetail ? (
          <LoadingState label="Loading product gallery and variants..." />
        ) : detailProduct ? (
          <div className="space-y-5">
            <div className="flex gap-2 border-b border-[var(--color-sand)] pb-3">
              <AdminButton
                variant={detailTab === 'images' ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setDetailTab('images')}
              >
                Images ({detailProduct.images?.length || 0})
              </AdminButton>
              <AdminButton
                variant={detailTab === 'variants' ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => setDetailTab('variants')}
              >
                Variants ({detailProduct.variants?.length || 0})
              </AdminButton>
            </div>

            {detailTab === 'images' ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-ivory)] p-4">
                  <div>
                    <p className="text-sm font-medium text-[var(--color-ink)]">
                      Upload Product Images
                    </p>
                    <p className="text-xs text-[var(--color-muted)]">
                      Stored in Supabase Storage (<code>product-images</code>). Select multiple files at once.
                    </p>
                  </div>
                  <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-[var(--radius-md)] bg-[var(--color-rose-gold-dark)] px-4 text-xs font-medium text-[var(--color-white)] hover:bg-[#5e2f36]">
                    <Upload className="h-4 w-4" aria-hidden="true" />
                    {uploadingImage ? 'Uploading...' : 'Select Images'}
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      disabled={uploadingImage}
                      onChange={(e) => {
                        if (e.target.files?.length) handleUploadProductImages(e.target.files);
                        e.target.value = '';
                      }}
                      className="sr-only"
                    />
                  </label>
                </div>

                {!detailProduct.images || detailProduct.images.length === 0 ? (
                  <EmptyState
                    icon={ImagePlus}
                    title="No images uploaded yet"
                    description="Upload product photography above and choose a primary image."
                  />
                ) : (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {[...detailProduct.images]
                      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
                      .map((img) => (
                        <div
                          key={img.id}
                          className="flex flex-col justify-between rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-3"
                        >
                          <div className="relative mb-3 aspect-[4/5] overflow-hidden rounded-[var(--radius-sm)] bg-[var(--color-ivory)]">
                            <img
                              src={img.image_url}
                              alt={img.alt_text || detailProduct.name}
                              className="h-full w-full object-cover"
                            />
                            {img.is_primary ? (
                              <span className="absolute top-2 left-2 rounded bg-[var(--color-rose-gold-dark)] px-2 py-0.5 text-[10px] font-semibold text-[var(--color-white)] uppercase">
                                Primary
                              </span>
                            ) : null}
                          </div>

                          <div className="space-y-2">
                            <div className="flex items-center gap-2">
                              <label className="text-[11px] text-[var(--color-muted)]">Order:</label>
                              <input
                                type="number"
                                defaultValue={img.sort_order ?? 0}
                                onBlur={async (e) => {
                                  await catalogService.updateProductImageOrder(img.id, e.target.value);
                                  refetchDetail();
                                }}
                                className="w-16 rounded border border-[var(--color-sand)] px-2 py-1 text-xs"
                              />
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {!img.is_primary ? (
                                <AdminButton
                                  variant="secondary"
                                  size="sm"
                                  onClick={async () => {
                                    await catalogService.setPrimaryProductImage(img.id);
                                    refetchDetail();
                                    queryClient.invalidateQueries({ queryKey: ['admin-products'] });
                                  }}
                                >
                                  <Star className="h-3.5 w-3.5" aria-hidden="true" />
                                  Set Primary
                                </AdminButton>
                              ) : null}
                              <label className="inline-flex min-h-[34px] cursor-pointer items-center rounded-[var(--radius-md)] border border-[var(--color-sand)] px-2.5 text-xs hover:bg-[var(--color-cream)]">
                                Replace
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp,image/avif"
                                  onChange={(e) => {
                                    const f = e.target.files?.[0];
                                    if (f) handleReplaceImage(img, f);
                                    e.target.value = '';
                                  }}
                                  className="sr-only"
                                />
                              </label>
                              <AdminButton
                                variant="ghost"
                                size="sm"
                                onClick={async () => {
                                  await catalogService.deleteProductImage(img);
                                  refetchDetail();
                                  queryClient.invalidateQueries({ queryKey: ['admin-products'] });
                                  toast.success('Image deleted');
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5 text-[var(--color-error)]" aria-hidden="true" />
                              </AdminButton>
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-5">
                <p className="text-xs text-[var(--color-muted)]">
                  Variants are optional. Add variants only when this product comes in multiple shades,
                  colours, volumes, weights, or pack sizes.
                </p>

                {detailProduct.variants?.length > 0 ? (
                  <div className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--color-sand)]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-[var(--color-cream)] text-[var(--color-muted)] uppercase">
                        <tr>
                          <th className="px-3 py-2">Variant</th>
                          <th className="px-3 py-2">SKU</th>
                          <th className="px-3 py-2">Attributes</th>
                          <th className="px-3 py-2">Price Override</th>
                          <th className="px-3 py-2 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--color-sand)]">
                        {detailProduct.variants.map((v) => (
                          <tr key={v.id}>
                            <td className="px-3 py-2 font-medium">{v.variant_label}</td>
                            <td className="px-3 py-2">{v.sku}</td>
                            <td className="px-3 py-2 text-[var(--color-muted)]">
                              {[v.shade_name, v.colour_name, v.size_label, v.volume_label, v.weight_label, v.pack_size]
                                .filter(Boolean)
                                .join(' • ') || '—'}
                            </td>
                            <td className="px-3 py-2">
                              {v.selling_price !== null ? formatInr(v.selling_price) : 'Inherits product'}
                            </td>
                            <td className="px-3 py-2 text-right">
                              <div className="inline-flex gap-1">
                                <AdminButton
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => {
                                    setEditingVariant(v);
                                    setVariantForm({
                                      sku: v.sku || '',
                                      barcode: v.barcode || '',
                                      variant_label: v.variant_label || '',
                                      size_label: v.size_label || '',
                                      volume_label: v.volume_label || '',
                                      weight_label: v.weight_label || '',
                                      pack_size: v.pack_size || '',
                                      colour_name: v.colour_name || '',
                                      colour_hex: v.colour_hex || '',
                                      shade_name: v.shade_name || '',
                                      skin_type_tag: v.skin_type_tag || '',
                                      custom_attribute_name: v.custom_attribute_name || '',
                                      custom_attribute_value: v.custom_attribute_value || '',
                                      mrp: v.mrp !== null ? String(v.mrp) : '',
                                      selling_price: v.selling_price !== null ? String(v.selling_price) : '',
                                      initial_stock: '0',
                                      is_active: Boolean(v.is_active),
                                    });
                                  }}
                                >
                                  Edit
                                </AdminButton>
                                <AdminButton
                                  variant="ghost"
                                  size="sm"
                                  onClick={async () => {
                                    await catalogService.deleteVariant(v.id, detailProduct.id);
                                    refetchDetail();
                                    queryClient.invalidateQueries({ queryKey: ['admin-products'] });
                                    toast.success('Variant deleted');
                                  }}
                                >
                                  <Trash2 className="h-3.5 w-3.5 text-[var(--color-error)]" aria-hidden="true" />
                                </AdminButton>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : null}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!variantForm.variant_label.trim() || !variantForm.sku.trim()) {
                      toast.error('Missing fields', 'Variant label and SKU are required.');
                      return;
                    }
                    saveVariantMutation.mutate({
                      productId: detailProduct.id,
                      payload: variantForm,
                      variantId: editingVariant?.id || null,
                    });
                  }}
                  className="space-y-3 rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-ivory)] p-4"
                >
                  <h3 className="font-[var(--font-serif)] text-base font-medium">
                    {editingVariant ? `Edit Variant: ${editingVariant.variant_label}` : 'Add New Variant'}
                  </h3>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <FormField label="Variant Label" required>
                      <TextInput
                        placeholder="e.g. Ruby Woo / 50 ml"
                        value={variantForm.variant_label}
                        onChange={(e) => setVariantForm((p) => ({ ...p, variant_label: e.target.value }))}
                        required
                      />
                    </FormField>
                    <FormField label="Variant SKU" required>
                      <TextInput
                        placeholder="VIS-VAR-001"
                        value={variantForm.sku}
                        onChange={(e) =>
                          setVariantForm((p) => ({ ...p, sku: e.target.value.toUpperCase() }))
                        }
                        required
                      />
                    </FormField>
                    <FormField label="Shade Name">
                      <TextInput
                        placeholder="e.g. Warm Rose 04"
                        value={variantForm.shade_name}
                        onChange={(e) => setVariantForm((p) => ({ ...p, shade_name: e.target.value }))}
                      />
                    </FormField>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-4">
                    <FormField label="Colour Name">
                      <TextInput
                        value={variantForm.colour_name}
                        onChange={(e) => setVariantForm((p) => ({ ...p, colour_name: e.target.value }))}
                      />
                    </FormField>
                    <FormField label="Colour HEX">
                      <TextInput
                        placeholder="#C4775F"
                        value={variantForm.colour_hex}
                        onChange={(e) => setVariantForm((p) => ({ ...p, colour_hex: e.target.value }))}
                      />
                    </FormField>
                    <FormField label="Volume">
                      <TextInput
                        placeholder="e.g. 50 ml"
                        value={variantForm.volume_label}
                        onChange={(e) => setVariantForm((p) => ({ ...p, volume_label: e.target.value }))}
                      />
                    </FormField>
                    <FormField label="Weight / Size / Pack">
                      <TextInput
                        placeholder="e.g. 100 g / Pack of 2"
                        value={variantForm.weight_label}
                        onChange={(e) => setVariantForm((p) => ({ ...p, weight_label: e.target.value }))}
                      />
                    </FormField>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-4">
                    <FormField label="MRP Override (INR)">
                      <TextInput
                        type="number"
                        step="0.01"
                        value={variantForm.mrp}
                        onChange={(e) => setVariantForm((p) => ({ ...p, mrp: e.target.value }))}
                      />
                    </FormField>
                    <FormField label="Selling Override (INR)">
                      <TextInput
                        type="number"
                        step="0.01"
                        value={variantForm.selling_price}
                        onChange={(e) =>
                          setVariantForm((p) => ({ ...p, selling_price: e.target.value }))
                        }
                      />
                    </FormField>
                    {!editingVariant ? (
                      <FormField label="Initial Stock">
                        <TextInput
                          type="number"
                          min="0"
                          value={variantForm.initial_stock}
                          onChange={(e) =>
                            setVariantForm((p) => ({ ...p, initial_stock: e.target.value }))
                          }
                        />
                      </FormField>
                    ) : null}
                    <div className="flex items-end pb-2">
                      <ToggleCheckbox
                        label="Active"
                        checked={variantForm.is_active}
                        onChange={(v) => setVariantForm((p) => ({ ...p, is_active: v }))}
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2">
                    {editingVariant ? (
                      <AdminButton
                        variant="secondary"
                        size="sm"
                        onClick={() => {
                          setEditingVariant(null);
                          setVariantForm(EMPTY_VARIANT);
                        }}
                      >
                        Cancel Edit
                      </AdminButton>
                    ) : null}
                    <AdminButton type="submit" size="sm" isLoading={saveVariantMutation.isPending}>
                      {editingVariant ? 'Save Variant' : 'Add Variant'}
                    </AdminButton>
                  </div>
                </form>
              </div>
            )}
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => deleteProductMutation.mutate(confirmDelete)}
        isLoading={deleteProductMutation.isPending}
        title="Archive or Delete Product"
        message={`If "${confirmDelete?.name}" appears in historical orders, it will be safely archived instead of deleted. Continue?`}
        confirmLabel="Confirm"
      />
    </div>
  );
}
