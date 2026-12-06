import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, FolderTree, Plus, Trash2 } from 'lucide-react';
import {
  AdminButton,
  ConfirmDialog,
  DataTable,
  EmptyState,
  ErrorAlert,
  FormField,
  ImageUploadBox,
  LoadingState,
  Modal,
  PageHeader,
  SearchFilterBar,
  SelectInput,
  StatusBadge,
  TextInput,
  TextareaInput,
  ToggleCheckbox,
} from '@/components/admin/AdminUI';
import { useAdminAuth } from '@/contexts/AdminAuthContext';
import { useToast } from '@/contexts/ToastContext';
import { catalogService } from '@/services/catalogService';
import { slugify } from '@/utils/adminHelpers';

const EMPTY_FORM = {
  parent_id: '',
  name: '',
  slug: '',
  description: '',
  image_url: '',
  image_path: '',
  icon_name: '',
  display_order: 0,
  is_active: true,
};

export function CategoriesPage() {
  const toast = useToast();
  const queryClient = useQueryClient();
  const { authReady, can } = useAdminAuth();

  const canRead = authReady && can('categories', 'read');
  const canCreate = authReady && can('categories', 'create');
  const canUpdate = authReady && can('categories', 'update');
  const canDelete = authReady && can('categories', 'delete');

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [uploading, setUploading] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);

  const {
    data: categories = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-categories', search, status],
    queryFn: () => catalogService.listCategories({ search, status }),
    enabled: canRead,
    retry: false,
  });

  const { data: allCategories = [] } = useQuery({
    queryKey: ['admin-categories-all'],
    queryFn: () => catalogService.listCategories(),
    enabled: canRead,
    retry: false,
  });

  const parentLookup = useMemo(() => {
    const map = new Map();
    for (const cat of allCategories) {
      map.set(cat.id, cat.name);
    }
    return map;
  }, [allCategories]);

  const saveMutation = useMutation({
    mutationFn: ({ payload, id }) => catalogService.saveCategory(payload, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
      queryClient.invalidateQueries({ queryKey: ['admin-categories-all'] });
      toast.success(editing ? 'Category updated' : 'Category created');
      setModalOpen(false);
      setEditing(null);
      setForm(EMPTY_FORM);
    },
    onError: (err) => toast.error('Unable to save category', err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (cat) => catalogService.deleteCategory(cat),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-categories'] });
      queryClient.invalidateQueries({ queryKey: ['admin-categories-all'] });
      toast.success('Category deleted');
      setConfirmTarget(null);
    },
    onError: (err) => {
      toast.error('Cannot delete category', err.message);
      setConfirmTarget(null);
    },
  });

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (cat) => {
    setEditing(cat);
    setForm({
      parent_id: cat.parent_id || '',
      name: cat.name || '',
      slug: cat.slug || '',
      description: cat.description || '',
      image_url: cat.image_url || '',
      image_path: cat.image_path || '',
      icon_name: cat.icon_name || '',
      display_order: cat.display_order ?? 0,
      is_active: Boolean(cat.is_active),
    });
    setModalOpen(true);
  };

  const handleImageUpload = async (file) => {
    setUploading(true);
    try {
      const uploaded = await catalogService.uploadCategoryImage(
        editing?.id || slugify(form.name) || 'new',
        file
      );
      setForm((prev) => ({ ...prev, image_url: uploaded.publicUrl, image_path: uploaded.path }));
      toast.info('Category image uploaded', 'Save the category to persist.');
    } catch (err) {
      toast.error('Upload failed', err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Validation error', 'Category name is required.');
      return;
    }
    saveMutation.mutate({ payload: form, id: editing?.id || null });
  };

  const columns = [
    {
      key: 'name',
      header: 'Category / Subcategory',
      render: (row) => (
        <div className="flex items-center gap-3">
          {row.image_url ? (
            <img
              src={row.image_url}
              alt={row.name}
              className="h-9 w-9 rounded-[var(--radius-sm)] border border-[var(--color-sand)] object-cover"
            />
          ) : null}
          <div>
            <p className="font-medium text-[var(--color-ink)]">
              {row.parent_id ? `↳ ${row.name}` : row.name}
            </p>
            <p className="text-xs text-[var(--color-taupe)]">{row.slug}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'parent',
      header: 'Parent Category',
      render: (row) =>
        row.parent_id ? (
          <StatusBadge label={parentLookup.get(row.parent_id) || 'Parent'} tone="blush" />
        ) : (
          <span className="text-xs text-[var(--color-taupe)]">Top-Level</span>
        ),
    },
    {
      key: 'display_order',
      header: 'Order',
      render: (row) => row.display_order ?? 0,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <StatusBadge label={row.is_active ? 'Active' : 'Inactive'} tone={row.is_active ? 'success' : 'neutral'} />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center gap-1.5">
          {canUpdate ? (
            <AdminButton variant="secondary" size="sm" onClick={() => openEdit(row)}>
              <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
              Edit
            </AdminButton>
          ) : null}
          {canDelete ? (
            <AdminButton variant="ghost" size="sm" onClick={() => setConfirmTarget(row)}>
              <Trash2 className="h-3.5 w-3.5 text-[var(--color-error)]" aria-hidden="true" />
            </AdminButton>
          ) : null}
        </div>
      ),
    },
  ];

  const availableParents = allCategories.filter((c) => !c.parent_id && c.id !== editing?.id);

  return (
    <div>
      <PageHeader
        eyebrow="Catalogue"
        title="Categories & Subcategories"
        description="Organize VISTORA's 6 main beauty departments and nested subcategories with safe relationship checks."
        actions={
          canCreate ? (
            <AdminButton variant="primary" onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Category
            </AdminButton>
          ) : null
        }
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search categories or slugs..."
      >
        <SelectInput
          aria-label="Filter category status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="w-auto min-w-[140px]"
        >
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
        </SelectInput>
      </SearchFilterBar>

      <ErrorAlert message={isError ? error?.message : ''} onRetry={refetch} />

      {isLoading ? (
        <LoadingState label="Loading categories..." />
      ) : (
        <DataTable
          columns={columns}
          rows={categories}
          emptyState={
            <EmptyState
              icon={FolderTree}
              title="No categories found"
              description="Run database_setup.sql to seed VISTORA's 6 main categories and subcategories, or create one here."
            />
          }
        />
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Category: ${editing.name}` : 'Create Category / Subcategory'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Category Name" htmlFor="cat-name" required>
              <TextInput
                id="cat-name"
                value={form.name}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    name: e.target.value,
                    slug: editing ? p.slug : slugify(e.target.value),
                  }))
                }
                required
              />
            </FormField>
            <FormField label="Slug" htmlFor="cat-slug" required>
              <TextInput
                id="cat-slug"
                value={form.slug}
                onChange={(e) => setForm((p) => ({ ...p, slug: slugify(e.target.value) }))}
                required
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Parent Category"
              htmlFor="cat-parent"
              hint="Leave empty for a top-level main category"
            >
              <SelectInput
                id="cat-parent"
                value={form.parent_id}
                onChange={(e) => setForm((p) => ({ ...p, parent_id: e.target.value }))}
              >
                <option value="">— Top-Level Category —</option>
                {availableParents.map((parent) => (
                  <option key={parent.id} value={parent.id}>
                    {parent.name}
                  </option>
                ))}
              </SelectInput>
            </FormField>
            <FormField label="Display Order" htmlFor="cat-order">
              <TextInput
                id="cat-order"
                type="number"
                value={form.display_order}
                onChange={(e) => setForm((p) => ({ ...p, display_order: e.target.value }))}
              />
            </FormField>
          </div>

          <ImageUploadBox
            label="Category Image (Supabase Storage: category-images)"
            imageUrl={form.image_url}
            isUploading={uploading}
            onFileSelect={handleImageUpload}
            onRemove={() => setForm((p) => ({ ...p, image_url: '', image_path: '' }))}
          />

          <FormField label="Description" htmlFor="cat-desc">
            <TextareaInput
              id="cat-desc"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
          </FormField>

          <ToggleCheckbox
            label="Active"
            checked={form.is_active}
            onChange={(v) => setForm((p) => ({ ...p, is_active: v }))}
          />

          <div className="flex justify-end gap-2.5 border-t border-[var(--color-sand)] pt-4">
            <AdminButton variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </AdminButton>
            <AdminButton type="submit" isLoading={saveMutation.isPending}>
              {editing ? 'Save Category' : 'Create Category'}
            </AdminButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={() => deleteMutation.mutate(confirmTarget)}
        isLoading={deleteMutation.isPending}
        title="Delete Category"
        message={`Delete "${confirmTarget?.name}"? Categories with subcategories or products are protected and cannot be deleted.`}
        confirmLabel="Delete"
      />
    </div>
  );
}
