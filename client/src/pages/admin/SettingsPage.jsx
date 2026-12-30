import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import {
  AdminButton,
  AdminCard,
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
import { formatInr } from '@/utils/adminHelpers';

export function SettingsPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [biz, setBiz] = useState({
    store_name: 'VISTORA',
    tagline: 'Beauty, Confidence & You',
    logo_url: '',
    logo_path: '',
    support_email: '',
    support_phone: '',
    business_address: '',
    city: '',
    state: '',
    pincode: '',
    country: 'India',
    currency: 'INR',
    website_status: 'active',
    business_info: '',
    razorpay_enabled: true,
    razorpay_mode: 'test',
    auto_confirm_paid_orders: true,
    auto_generate_invoice_on_paid: true,
    email_notifications_enabled: false,
    sender_name: 'VISTORA',
    sender_email: '',
  });

  const [ship, setShip] = useState({
    shipping_enabled: true,
    default_shipping_charge: '',
    free_shipping_threshold: '',
    estimated_delivery_days: '',
    cod_enabled: false,
    delivery_notes: '',
    default_shipping_tax_rate: '0',
    pincode_check_enabled: false,
    allowed_pincodes_text: '',
    blocked_pincodes_text: '',
  });

  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [zoneModalOpen, setZoneModalOpen] = useState(false);
  const [zoneForm, setZoneForm] = useState({
    zone_name: '',
    statesText: '',
    shipping_charge: '0',
    free_shipping_threshold: '',
    estimated_days: '',
    is_active: true,
  });

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: () => operationsService.getBusinessAndShippingSettings(),
  });

  useEffect(() => {
    if (data?.business) {
      setBiz({
        store_name: data.business.store_name || 'VISTORA',
        tagline: data.business.tagline || '',
        logo_url: data.business.logo_url || '',
        logo_path: data.business.logo_path || '',
        support_email: data.business.support_email || '',
        support_phone: data.business.support_phone || '',
        business_address: data.business.business_address || '',
        city: data.business.city || '',
        state: data.business.state || '',
        pincode: data.business.pincode || '',
        country: data.business.country || 'India',
        currency: data.business.currency || 'INR',
        website_status: data.business.website_status || 'active',
        business_info: data.business.business_info || '',
        razorpay_enabled: data.business.razorpay_enabled ?? true,
        razorpay_mode: data.business.razorpay_mode || 'test',
        auto_confirm_paid_orders: data.business.auto_confirm_paid_orders ?? true,
        auto_generate_invoice_on_paid: data.business.auto_generate_invoice_on_paid ?? true,
        email_notifications_enabled: Boolean(data.business.email_notifications_enabled),
        sender_name: data.business.sender_name || 'VISTORA',
        sender_email: data.business.sender_email || '',
      });
    }
    if (data?.shipping) {
      setShip({
        shipping_enabled: Boolean(data.shipping.shipping_enabled),
        default_shipping_charge:
          data.shipping.default_shipping_charge !== null
            ? String(data.shipping.default_shipping_charge)
            : '',
        free_shipping_threshold:
          data.shipping.free_shipping_threshold !== null
            ? String(data.shipping.free_shipping_threshold)
            : '',
        estimated_delivery_days: data.shipping.estimated_delivery_days || '',
        cod_enabled: Boolean(data.shipping.cod_enabled),
        delivery_notes: data.shipping.delivery_notes || '',
        default_shipping_tax_rate:
          data.shipping.default_shipping_tax_rate !== null &&
          data.shipping.default_shipping_tax_rate !== undefined
            ? String(data.shipping.default_shipping_tax_rate)
            : '0',
        pincode_check_enabled: Boolean(data.shipping.pincode_check_enabled),
        allowed_pincodes_text: Array.isArray(data.shipping.allowed_pincodes)
          ? data.shipping.allowed_pincodes.join(', ')
          : '',
        blocked_pincodes_text: Array.isArray(data.shipping.blocked_pincodes)
          ? data.shipping.blocked_pincodes.join(', ')
          : '',
      });
    }
  }, [data]);

  const saveBizMutation = useMutation({
    mutationFn: (payload) => operationsService.saveBusinessSettings(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      toast.success('Website settings saved');
    },
    onError: (err) => toast.error('Unable to save settings', err.message),
  });

  const saveShipMutation = useMutation({
    mutationFn: (payload) => operationsService.saveShippingSettings(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      toast.success('Shipping settings saved');
    },
    onError: (err) => toast.error('Unable to save shipping settings', err.message),
  });

  const saveZoneMutation = useMutation({
    mutationFn: (payload) => operationsService.saveShippingZone(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
      toast.success('Shipping zone added');
      setZoneModalOpen(false);
    },
    onError: (err) => toast.error('Unable to add zone', err.message),
  });

  if (isLoading) return <LoadingState label="Loading store & shipping configuration..." />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Configuration"
        title="Website & Shipping Settings"
        description="Configure VISTORA store details, website status, shipping charges, thresholds, and zones."
      />

      <ErrorAlert message={isError ? error?.message : ''} onRetry={refetch} />

      {/* Website Settings */}
      <AdminCard title="Website & Business Settings" description="Blank fields are intentionally left unconfigured until confirmed.">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveBizMutation.mutate(biz);
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Store Name" required>
              <TextInput
                value={biz.store_name}
                onChange={(e) => setBiz((p) => ({ ...p, store_name: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Tagline">
              <TextInput
                value={biz.tagline}
                onChange={(e) => setBiz((p) => ({ ...p, tagline: e.target.value }))}
              />
            </FormField>
            <FormField label="Website Status">
              <SelectInput
                value={biz.website_status}
                onChange={(e) => setBiz((p) => ({ ...p, website_status: e.target.value }))}
              >
                <option value="active">Active</option>
                <option value="maintenance">Maintenance Mode</option>
                <option value="coming_soon">Coming Soon</option>
              </SelectInput>
            </FormField>
          </div>

          <ImageUploadBox
            label="Store Logo (Supabase Storage: store-assets)"
            imageUrl={biz.logo_url}
            isUploading={uploadingLogo}
            onFileSelect={async (file) => {
              setUploadingLogo(true);
              try {
                const res = await operationsService.uploadStoreLogo(file);
                setBiz((p) => ({ ...p, logo_url: res.publicUrl, logo_path: res.path }));
              } catch (err) {
                toast.error('Upload failed', err.message);
              } finally {
                setUploadingLogo(false);
              }
            }}
            onRemove={() => setBiz((p) => ({ ...p, logo_url: '', logo_path: '' }))}
          />

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="Support Email">
              <TextInput
                type="email"
                value={biz.support_email}
                onChange={(e) => setBiz((p) => ({ ...p, support_email: e.target.value }))}
              />
            </FormField>
            <FormField label="Support Phone">
              <TextInput
                value={biz.support_phone}
                onChange={(e) => setBiz((p) => ({ ...p, support_phone: e.target.value }))}
              />
            </FormField>
            <FormField label="Currency">
              <TextInput value={biz.currency} disabled />
            </FormField>
          </div>

          <FormField label="Business Address">
            <TextInput
              value={biz.business_address}
              onChange={(e) => setBiz((p) => ({ ...p, business_address: e.target.value }))}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="City">
              <TextInput value={biz.city} onChange={(e) => setBiz((p) => ({ ...p, city: e.target.value }))} />
            </FormField>
            <FormField label="State">
              <TextInput value={biz.state} onChange={(e) => setBiz((p) => ({ ...p, state: e.target.value }))} />
            </FormField>
            <FormField label="Pincode (6 digits)">
              <TextInput
                value={biz.pincode}
                onChange={(e) => setBiz((p) => ({ ...p, pincode: e.target.value }))}
              />
            </FormField>
          </div>

          <FormField label="Business Information / Legal Note">
            <TextareaInput
              rows={2}
              value={biz.business_info}
              onChange={(e) => setBiz((p) => ({ ...p, business_info: e.target.value }))}
            />
          </FormField>

          <div className="space-y-4 rounded-xl border border-neutral-200 bg-neutral-50/70 p-4">
            <div>
              <h3 className="text-sm font-semibold text-neutral-900">
                Razorpay Payment Gateway & Order Automation
              </h3>
              <p className="text-xs text-neutral-500">
                API keys (<code>RAZORPAY_KEY_ID</code>, <code>RAZORPAY_KEY_SECRET</code>,{' '}
                <code>RAZORPAY_WEBHOOK_SECRET</code>) must remain exclusively in server environment
                variables — never enter secrets here.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Razorpay Environment Mode">
                <SelectInput
                  value={biz.razorpay_mode}
                  onChange={(e) => setBiz((p) => ({ ...p, razorpay_mode: e.target.value }))}
                >
                  <option value="test">Test / Sandbox Mode</option>
                  <option value="live">Live Production Mode</option>
                </SelectInput>
              </FormField>
            </div>
            <div className="flex flex-wrap gap-6">
              <ToggleCheckbox
                label="Razorpay Online Payments Enabled"
                checked={biz.razorpay_enabled}
                onChange={(v) => setBiz((p) => ({ ...p, razorpay_enabled: v }))}
              />
              <ToggleCheckbox
                label="Auto-Confirm Orders on Verified Payment"
                checked={biz.auto_confirm_paid_orders}
                onChange={(v) => setBiz((p) => ({ ...p, auto_confirm_paid_orders: v }))}
              />
              <ToggleCheckbox
                label="Auto-Generate GST Invoice When Paid"
                checked={biz.auto_generate_invoice_on_paid}
                onChange={(v) => setBiz((p) => ({ ...p, auto_generate_invoice_on_paid: v }))}
              />
            </div>
          </div>

          <div className="space-y-4 rounded-xl border border-neutral-200 bg-neutral-50/70 p-4">
            <div>
              <h3 className="text-sm font-semibold text-neutral-900">
                Email Notifications (Order Confirmation & Receipts)
              </h3>
              <p className="text-xs text-neutral-500">
                Configure sender identity here and supply <code>RESEND_API_KEY</code> or{' '}
                <code>SMTP_HOST</code>/<code>SMTP_USER</code>/<code>SMTP_PASS</code> in server
                environment variables.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Sender Display Name">
                <TextInput
                  placeholder="VISTORA"
                  value={biz.sender_name}
                  onChange={(e) => setBiz((p) => ({ ...p, sender_name: e.target.value }))}
                />
              </FormField>
              <FormField label="Sender Email Address">
                <TextInput
                  type="email"
                  placeholder="orders@vistora.in"
                  value={biz.sender_email}
                  onChange={(e) => setBiz((p) => ({ ...p, sender_email: e.target.value }))}
                />
              </FormField>
            </div>
            <ToggleCheckbox
              label="Send Automatic Order Confirmation Emails"
              checked={biz.email_notifications_enabled}
              onChange={(v) => setBiz((p) => ({ ...p, email_notifications_enabled: v }))}
            />
          </div>

          <div className="flex justify-end">
            <AdminButton type="submit" isLoading={saveBizMutation.isPending}>
              Save Website Settings
            </AdminButton>
          </div>
        </form>
      </AdminCard>

      {/* Shipping Settings */}
      <AdminCard
        title="Shipping Configuration"
        description="Configure default shipping fee, optional free-shipping threshold, and delivery zones (no external courier API)."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveShipMutation.mutate(ship);
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-4">
            <FormField label="Default Shipping Charge (INR)">
              <TextInput
                type="number"
                step="0.01"
                min="0"
                placeholder="Not configured"
                value={ship.default_shipping_charge}
                onChange={(e) =>
                  setShip((p) => ({ ...p, default_shipping_charge: e.target.value }))
                }
              />
            </FormField>
            <FormField label="Free-Shipping Threshold (INR)">
              <TextInput
                type="number"
                step="0.01"
                min="0"
                placeholder="Optional"
                value={ship.free_shipping_threshold}
                onChange={(e) =>
                  setShip((p) => ({ ...p, free_shipping_threshold: e.target.value }))
                }
              />
            </FormField>
            <FormField label="Shipping GST Rate (%)">
              <TextInput
                type="number"
                step="0.01"
                min="0"
                max="28"
                placeholder="0"
                value={ship.default_shipping_tax_rate}
                onChange={(e) =>
                  setShip((p) => ({ ...p, default_shipping_tax_rate: e.target.value }))
                }
              />
            </FormField>
            <FormField label="Estimated Delivery Window">
              <TextInput
                placeholder="e.g. 3–5 business days"
                value={ship.estimated_delivery_days}
                onChange={(e) =>
                  setShip((p) => ({ ...p, estimated_delivery_days: e.target.value }))
                }
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label="Allowed Pincodes (comma-separated)"
              hint="Leave empty to allow all Indian pincodes except blocked ones."
            >
              <TextareaInput
                rows={2}
                placeholder="400001, 400002, 560001"
                value={ship.allowed_pincodes_text}
                onChange={(e) =>
                  setShip((p) => ({ ...p, allowed_pincodes_text: e.target.value }))
                }
              />
            </FormField>
            <FormField
              label="Blocked Pincodes (comma-separated)"
              hint="Orders to these 6-digit pincodes will be declined at checkout."
            >
              <TextareaInput
                rows={2}
                placeholder="799001, 194101"
                value={ship.blocked_pincodes_text}
                onChange={(e) =>
                  setShip((p) => ({ ...p, blocked_pincodes_text: e.target.value }))
                }
              />
            </FormField>
          </div>

          <FormField label="Delivery Policy Notes">
            <TextareaInput
              rows={2}
              value={ship.delivery_notes}
              onChange={(e) => setShip((p) => ({ ...p, delivery_notes: e.target.value }))}
            />
          </FormField>

          <div className="flex flex-wrap gap-6">
            <ToggleCheckbox
              label="Shipping Enabled"
              checked={ship.shipping_enabled}
              onChange={(v) => setShip((p) => ({ ...p, shipping_enabled: v }))}
            />
            <ToggleCheckbox
              label="Cash on Delivery (COD) Enabled"
              checked={ship.cod_enabled}
              onChange={(v) => setShip((p) => ({ ...p, cod_enabled: v }))}
            />
            <ToggleCheckbox
              label="Enforce Pincode Serviceability Check"
              checked={ship.pincode_check_enabled}
              onChange={(v) => setShip((p) => ({ ...p, pincode_check_enabled: v }))}
            />
          </div>

          <div className="flex justify-end">
            <AdminButton type="submit" isLoading={saveShipMutation.isPending}>
              Save Shipping Settings
            </AdminButton>
          </div>
        </form>
      </AdminCard>

      {/* Shipping Zones */}
      <AdminCard
        title="Shipping Zones"
        description="Regional rate overrides across Indian states."
        actions={
          <AdminButton
            variant="secondary"
            size="sm"
            onClick={() => {
              setZoneForm({
                zone_name: '',
                statesText: '',
                shipping_charge: '0',
                free_shipping_threshold: '',
                estimated_days: '',
                is_active: true,
              });
              setZoneModalOpen(true);
            }}
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Zone
          </AdminButton>
        }
      >
        {(data?.zones || []).length === 0 ? (
          <p className="text-xs text-[var(--color-muted)]">No custom shipping zones added.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[var(--color-sand)] text-[var(--color-muted)] uppercase">
                <tr>
                  <th className="py-2 pr-3">Zone</th>
                  <th className="py-2 pr-3">States</th>
                  <th className="py-2 pr-3">Charge</th>
                  <th className="py-2 pr-3">Free Threshold</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-sand)]/60">
                {data.zones.map((z) => (
                  <tr key={z.id}>
                    <td className="py-2.5 pr-3 font-medium">{z.zone_name}</td>
                    <td className="py-2.5 pr-3">{(z.states || []).join(', ') || 'All'}</td>
                    <td className="py-2.5 pr-3">{formatInr(z.shipping_charge)}</td>
                    <td className="py-2.5 pr-3">
                      {z.free_shipping_threshold !== null ? formatInr(z.free_shipping_threshold) : '—'}
                    </td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge label={z.is_active ? 'Active' : 'Inactive'} tone={z.is_active ? 'success' : 'neutral'} />
                    </td>
                    <td className="py-2.5 text-right">
                      <AdminButton
                        variant="ghost"
                        size="sm"
                        onClick={async () => {
                          await operationsService.deleteShippingZone(z.id);
                          queryClient.invalidateQueries({ queryKey: ['admin-settings'] });
                        }}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[var(--color-error)]" aria-hidden="true" />
                      </AdminButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </AdminCard>

      <Modal
        isOpen={zoneModalOpen}
        onClose={() => setZoneModalOpen(false)}
        title="Add Shipping Zone"
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveZoneMutation.mutate(zoneForm);
          }}
          className="space-y-4"
        >
          <FormField label="Zone Name" required>
            <TextInput
              placeholder="e.g. Metro Cities / West India"
              value={zoneForm.zone_name}
              onChange={(e) => setZoneForm((p) => ({ ...p, zone_name: e.target.value }))}
              required
            />
          </FormField>
          <FormField label="States (comma-separated)">
            <TextInput
              placeholder="Maharashtra, Gujarat, Goa"
              value={zoneForm.statesText}
              onChange={(e) => setZoneForm((p) => ({ ...p, statesText: e.target.value }))}
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Shipping Charge (INR)" required>
              <TextInput
                type="number"
                min="0"
                step="0.01"
                value={zoneForm.shipping_charge}
                onChange={(e) => setZoneForm((p) => ({ ...p, shipping_charge: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Free Threshold (INR)">
              <TextInput
                type="number"
                min="0"
                step="0.01"
                value={zoneForm.free_shipping_threshold}
                onChange={(e) =>
                  setZoneForm((p) => ({ ...p, free_shipping_threshold: e.target.value }))
                }
              />
            </FormField>
          </div>
          <ToggleCheckbox
            label="Active"
            checked={zoneForm.is_active}
            onChange={(v) => setZoneForm((p) => ({ ...p, is_active: v }))}
          />
          <div className="flex justify-end gap-2">
            <AdminButton variant="secondary" onClick={() => setZoneModalOpen(false)}>
              Cancel
            </AdminButton>
            <AdminButton type="submit" isLoading={saveZoneMutation.isPending}>
              Save Zone
            </AdminButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
