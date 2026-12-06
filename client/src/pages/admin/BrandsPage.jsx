import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, Edit2, Plus, Trash2 } from 'lucide-react';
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
import { useToast } from '@/contexts/ToastContext';
import { catalogService } from '@/services/catalogService';
import { slugify } from '@/utils/adminHelpers';

const EMPTY_FORM = {
  name: '',
  slug: '',
  logo_url: '',
  logo_path: '',
  description: '',
  country_of_origin: '',
  website_url: '',
  is_active: true,
  is_archived: false,
};

export function BrandsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState(null);

  const {
    data: brands = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-brands', search, status],
    queryFn: () => catalogService.listBrands({ search, status }),
  });

  const saveMutation = useMutation({
    mutationFn: ({ payload, id }) => catalogService.saveBrand(payload, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-brands'] });
      toast.success(editing ? 'Brand updated' : 'Brand created');
      setModalOpen(false);
      setEditing(null);
      setForm(EMPTY_FORM);
    },
    onError: (err) => toast.error('Unable to save brand', err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (brand) => catalogService.deleteOrArchiveBrand(brand),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['admin-brands'] });
      toast.success(
        res.action === 'archived' ? 'Brand archived' : 'Brand deleted',
        res.action === 'archived'
          ? 'Referenced by existing products, so it was safely archived instead of deleted.'
          : 'Brand removed permanently.'
      );
      setConfirmTarget(null);
    },
    onError: (err) => toast.error('Delete failed', err.message),
  });

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (brand) => {
    setEditing(brand);
    setForm({
      name: brand.name || '',
      slug: brand.slug || '',
      logo_url: brand.logo_url || '',
      logo_path: brand.logo_path || '',
      description: brand.description || '',
      country_of_origin: brand.country_of_origin || '',
      website_url: brand.website_url || '',
      is_active: Boolean(brand.is_active),
      is_archived: Boolean(brand.is_archived),
    });
    setModalOpen(true);
  };

  const handleLogoUpload = async (file) => {
    setUploadingLogo(true);
    try {
      const uploaded = await catalogService.uploadBrandLogo(editing?.id || slugify(form.name) || 'new', file);
      setForm((prev) => ({ ...prev, logo_url: uploaded.publicUrl, logo_path: uploaded.path }));
      toast.info('Logo uploaded', 'Save the brand to persist changes.');
    } catch (err) {
      toast.error('Upload failed', err.message);
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Validation error', 'Brand name is required.');
      return;
    }
    saveMutation.mutate({ payload: form, id: editing?.id || null });
  };

  const columns = [
    {
      key: 'name',
      header: 'Brand',
      render: (row) => (
        <div className="flex items-center gap-3">
          {row.logo_url ? (
            <img
              src={row.logo_url}
              alt={row.name}
              className="h-10 w-10 rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-ivory)] object-contain p-1"
            />
          ) : (
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-[var(--radius-sm)] border border-[var(--color-sand)] bg-[var(--color-cream)] text-xs font-semibold text-[var(--color-rose-gold-dark)]">
              {row.name.slice(0, 2).toUpperCase()}
            </span>
          )}
          <div>
            <p className="font-medium text-[var(--color-ink)]">{row.name}</p>
            <p className="text-xs text-[var(--color-taupe)]">{row.slug}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'country_of_origin',
      header: 'Origin',
      render: (row) => row.country_of_origin || '—',
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) =>
        row.is_archived ? (
          <StatusBadge label="Archived" tone="warning" />
        ) : (
          <StatusBadge label={row.is_active ? 'Active' : 'Inactive'} tone={row.is_active ? 'success' : 'neutral'} />
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center gap-1.5">
          <AdminButton variant="secondary" size="sm" onClick={() => openEdit(row)}>
            <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </AdminButton>
          <AdminButton variant="ghost" size="sm" onClick={() => setConfirmTarget(row)}>
            <Trash2 className="h-3.5 w-3.5 text-[var(--color-error)]" aria-hidden="true" />
          </AdminButton>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Catalogue"
        title="Brand Management"
        description="Manage beauty brands stocked directly in VISTORA's own inventory."
        actions={
          <AdminButton variant="primary" onClick={openCreate}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Brand
          </AdminButton>
        }
      />

      <SearchFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search brands by name or origin..."
      >
        <SelectInput
          aria-label="Filter brand status"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="w-auto min-w-[150px]"
        >
          <option value="all">Active &amp; Inactive</option>
          <option value="active">Active Only</option>
          <option value="inactive">Inactive Only</option>
          <option value="archived">Archived</option>
        </SelectInput>
      </SearchFilterBar>

      <ErrorAlert message={isError ? error?.message : ''} onRetry={refetch} />

      {isLoading ? (
        <LoadingState label="Loading beauty brands..." />
      ) : (
        <DataTable
          columns={columns}
          rows={brands}
          emptyState={
            <EmptyState
              icon={Award}
              title="No brands added yet"
              description="Add the multi-brand beauty labels you source and sell."
              action={
                <AdminButton variant="primary" onClick={openCreate}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Create First Brand
                </AdminButton>
              }
            />
          }
        />
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Brand: ${editing.name}` : 'Create Beauty Brand'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Brand Name" htmlFor="brand-name" required>
              <TextInput
                id="brand-name"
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
            <FormField label="URL Slug" htmlFor="brand-slug" required>
              <TextInput
                id="brand-slug"
                value={form.slug}
                onChange={(e) => setForm((p) => ({ ...p, slug: slugify(e.target.value) }))}
                required
              />
            </FormField>
          </div>

          <ImageUploadBox
            label="Brand Logo (Supabase Storage: brand-assets)"
            imageUrl={form.logo_url}
            isUploading={uploadingLogo}
            onFileSelect={handleLogoUpload}
            onRemove={() => setForm((p) => ({ ...p, logo_url: '', logo_path: '' }))}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Country of Origin" htmlFor="brand-origin">
              <TextInput
                id="brand-origin"
                placeholder="e.g. India, South Korea, France"
                value={form.country_of_origin}
                onChange={(e) => setForm((p) => ({ ...p, country_of_origin: e.target.value }))}
              />
            </FormField>
            <FormField label="Official Website" htmlFor="brand-website">
              <TextInput
                id="brand-website"
                placeholder="https://..."
                value={form.website_url}
                onChange={(e) => setForm((p) => ({ ...p, website_url: e.target.value }))}
              />
            </FormField>
          </div>

          <FormField label="Description" htmlFor="brand-desc">
            <TextareaInput
              id="brand-desc"
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
          </FormField>

          <div className="flex flex-wrap gap-6 pt-1">
            <ToggleCheckbox
              label="Active"
              checked={form.is_active}
              onChange={(v) => setForm((p) => ({ ...p, is_active: v }))}
            />
            {editing ? (
              <ToggleCheckbox
                label="Archived"
                checked={form.is_archived}
                onChange={(v) => setForm((p) => ({ ...p, is_archived: v }))}
              />
            ) : null}
          </div>

          <div className="flex justify-end gap-2.5 border-t border-[var(--color-sand)] pt-4">
            <AdminButton variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </AdminButton>
            <AdminButton type="submit" isLoading={saveMutation.isPending}>
              {editing ? 'Save Changes' : 'Create Brand'}
            </AdminButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmTarget)}
        onClose={() => setConfirmTarget(null)}
        onConfirm={() => deleteMutation.mutate(confirmTarget)}
        isLoading={deleteMutation.isPending}
        title="Delete or Archive Brand"
        message={`If "${confirmTarget?.name}" is referenced by existing products, it will be safely archived instead of deleted. Continue?`}
        confirmLabel="Proceed"
      />
    </div>
  );
}
