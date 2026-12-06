import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Edit2, Image, Plus, Trash2 } from 'lucide-react';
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
  SelectInput,
  StatusBadge,
  TextInput,
  TextareaInput,
  ToggleCheckbox,
} from '@/components/admin/AdminUI';
import { useToast } from '@/contexts/ToastContext';
import { operationsService } from '@/services/operationsService';

const EMPTY_BANNER = {
  title: '',
  description: '',
  placement: 'hero',
  desktop_image_url: '',
  desktop_image_path: '',
  mobile_image_url: '',
  mobile_image_path: '',
  link_destination: '',
  display_order: 0,
  starts_at: '',
  ends_at: '',
  is_active: true,
};

export function BannersPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_BANNER);
  const [uploadingDesktop, setUploadingDesktop] = useState(false);
  const [uploadingMobile, setUploadingMobile] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(null);

  const {
    data: banners = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-banners'],
    queryFn: () => operationsService.listBanners(),
  });

  const saveMutation = useMutation({
    mutationFn: ({ payload, id }) => operationsService.saveBanner(payload, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-banners'] });
      toast.success(editing ? 'Banner updated' : 'Banner created');
      setModalOpen(false);
      setEditing(null);
    },
    onError: (err) => toast.error('Unable to save banner', err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (banner) => operationsService.deleteBanner(banner),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-banners'] });
      toast.success('Banner deleted');
      setConfirmDelete(null);
    },
    onError: (err) => toast.error('Delete failed', err.message),
  });

  const columns = [
    {
      key: 'title',
      header: 'Banner',
      render: (row) => (
        <div className="flex items-center gap-3">
          {row.desktop_image_url ? (
            <img
              src={row.desktop_image_url}
              alt={row.title}
              className="h-11 w-20 rounded-[var(--radius-sm)] border border-[var(--color-sand)] object-cover"
            />
          ) : null}
          <div>
            <p className="font-medium">{row.title}</p>
            <p className="text-xs text-[var(--color-taupe)]">{row.link_destination || 'No link'}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'placement',
      header: 'Placement',
      render: (row) => <StatusBadge label={row.placement.replace(/_/g, ' ')} tone="blush" />,
    },
    { key: 'display_order', header: 'Order' },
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
        <div className="inline-flex gap-1.5">
          <AdminButton
            variant="secondary"
            size="sm"
            onClick={() => {
              setEditing(row);
              setForm({
                title: row.title || '',
                description: row.description || '',
                placement: row.placement || 'hero',
                desktop_image_url: row.desktop_image_url || '',
                desktop_image_path: row.desktop_image_path || '',
                mobile_image_url: row.mobile_image_url || '',
                mobile_image_path: row.mobile_image_path || '',
                link_destination: row.link_destination || '',
                display_order: row.display_order ?? 0,
                starts_at: row.starts_at ? new Date(row.starts_at).toISOString().slice(0, 16) : '',
                ends_at: row.ends_at ? new Date(row.ends_at).toISOString().slice(0, 16) : '',
                is_active: Boolean(row.is_active),
              });
              setModalOpen(true);
            }}
          >
            <Edit2 className="h-3.5 w-3.5" aria-hidden="true" />
            Edit
          </AdminButton>
          <AdminButton variant="ghost" size="sm" onClick={() => setConfirmDelete(row)}>
            <Trash2 className="h-3.5 w-3.5 text-[var(--color-error)]" aria-hidden="true" />
          </AdminButton>
        </div>
      ),
    },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Content Management"
        title="Banners & Homepage Content"
        description="Prepare promotional banners with dedicated desktop and mobile images for future storefront consumption."
        actions={
          <AdminButton
            variant="primary"
            onClick={() => {
              setEditing(null);
              setForm(EMPTY_BANNER);
              setModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Banner
          </AdminButton>
        }
      />

      <ErrorAlert message={isError ? error?.message : ''} onRetry={refetch} />

      {isLoading ? (
        <LoadingState label="Loading banners..." />
      ) : (
        <DataTable
          columns={columns}
          rows={banners}
          emptyState={
            <EmptyState
              icon={Image}
              title="No banners configured"
              description="Upload desktop and mobile campaign banners ready for the Phase 3 storefront."
            />
          }
        />
      )}

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Banner: ${editing.title}` : 'Create Banner'}
        size="lg"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate({
              id: editing?.id || null,
              payload: {
                ...form,
                starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : null,
                ends_at: form.ends_at ? new Date(form.ends_at).toISOString() : null,
              },
            });
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Banner Title" required>
              <TextInput
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Placement">
              <SelectInput
                value={form.placement}
                onChange={(e) => setForm((p) => ({ ...p, placement: e.target.value }))}
              >
                <option value="hero">Hero Campaign</option>
                <option value="announcement">Announcement Bar</option>
                <option value="promo_left">Promo Panel Left</option>
                <option value="promo_right">Promo Panel Right</option>
                <option value="category_spotlight">Category Spotlight</option>
              </SelectInput>
            </FormField>
            <FormField label="Display Order">
              <TextInput
                type="number"
                value={form.display_order}
                onChange={(e) => setForm((p) => ({ ...p, display_order: e.target.value }))}
              />
            </FormField>
          </div>

          <FormField label="Description">
            <TextareaInput
              rows={2}
              value={form.description}
              onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <ImageUploadBox
              label="Desktop Image (banner-images)"
              imageUrl={form.desktop_image_url}
              isUploading={uploadingDesktop}
              onFileSelect={async (file) => {
                setUploadingDesktop(true);
                try {
                  const res = await operationsService.uploadBannerImage('desktop', file);
                  setForm((p) => ({
                    ...p,
                    desktop_image_url: res.publicUrl,
                    desktop_image_path: res.path,
                  }));
                } catch (err) {
                  toast.error('Upload failed', err.message);
                } finally {
                  setUploadingDesktop(false);
                }
              }}
              onRemove={() => setForm((p) => ({ ...p, desktop_image_url: '', desktop_image_path: '' }))}
            />

            <ImageUploadBox
              label="Mobile Image (banner-images)"
              imageUrl={form.mobile_image_url}
              isUploading={uploadingMobile}
              onFileSelect={async (file) => {
                setUploadingMobile(true);
                try {
                  const res = await operationsService.uploadBannerImage('mobile', file);
                  setForm((p) => ({
                    ...p,
                    mobile_image_url: res.publicUrl,
                    mobile_image_path: res.path,
                  }));
                } catch (err) {
                  toast.error('Upload failed', err.message);
                } finally {
                  setUploadingMobile(false);
                }
              }}
              onRemove={() => setForm((p) => ({ ...p, mobile_image_url: '', mobile_image_path: '' }))}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Link Destination">
              <TextInput
                placeholder="/categories/skincare"
                value={form.link_destination}
                onChange={(e) => setForm((p) => ({ ...p, link_destination: e.target.value }))}
              />
            </FormField>
            <FormField label="Start Date">
              <TextInput
                type="datetime-local"
                value={form.starts_at}
                onChange={(e) => setForm((p) => ({ ...p, starts_at: e.target.value }))}
              />
            </FormField>
            <FormField label="End Date">
              <TextInput
                type="datetime-local"
                value={form.ends_at}
                onChange={(e) => setForm((p) => ({ ...p, ends_at: e.target.value }))}
              />
            </FormField>
          </div>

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
              Save Banner
            </AdminButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(confirmDelete)}
        onClose={() => setConfirmDelete(null)}
        onConfirm={() => deleteMutation.mutate(confirmDelete)}
        isLoading={deleteMutation.isPending}
        title="Delete Banner"
        message={`Delete banner "${confirmDelete?.title}" and remove its uploaded media?`}
        confirmLabel="Delete"
      />
    </div>
  );
}
