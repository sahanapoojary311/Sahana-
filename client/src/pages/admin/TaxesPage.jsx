import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, ReceiptText, Trash2 } from 'lucide-react';
import {
  AdminButton,
  AdminCard,
  EmptyState,
  ErrorAlert,
  FormField,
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
import { taxCouponService } from '@/services/taxCouponService';
import { formatDate } from '@/utils/adminHelpers';

export function TaxesPage() {
  const toast = useToast();
  const queryClient = useQueryClient();

  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState(null);
  const [classForm, setClassForm] = useState({
    name: '',
    code: '',
    hsn_code: '',
    description: '',
    is_active: true,
  });

  const [rateModalClassId, setRateModalClassId] = useState(null);
  const [rateForm, setRateForm] = useState({
    rate_name: '',
    total_gst_rate: '18',
    cgst_rate: '9',
    sgst_rate: '9',
    igst_rate: '18',
    effective_from: new Date().toISOString().slice(0, 10),
    effective_to: '',
    is_active: true,
  });

  const [bizTax, setBizTax] = useState({
    gst_registered: true,
    legal_name: '',
    gstin: '',
    pan: '',
    registered_state: '',
    registered_state_code: '',
    prices_include_gst: true,
    default_tax_class_id: '',
    invoice_prefix: 'VIS',
    invoice_next_sequence: '1',
    invoice_financial_year: '',
    invoice_terms: '',
    invoice_footer_note: '',
  });

  const {
    data: taxClasses = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['admin-tax-classes'],
    queryFn: () => taxCouponService.listTaxClasses(),
  });

  const { data: settings } = useQuery({
    queryKey: ['admin-business-tax-settings'],
    queryFn: () => taxCouponService.getBusinessTaxSettings(),
  });

  useEffect(() => {
    if (settings) {
      setBizTax({
        gst_registered: Boolean(settings.gst_registered),
        legal_name: settings.legal_name || '',
        gstin: settings.gstin || '',
        pan: settings.pan || '',
        registered_state: settings.registered_state || '',
        registered_state_code: settings.registered_state_code || '',
        prices_include_gst: Boolean(settings.prices_include_gst),
        default_tax_class_id: settings.default_tax_class_id || '',
        invoice_prefix: settings.invoice_prefix || 'VIS',
        invoice_next_sequence:
          settings.invoice_next_sequence !== null && settings.invoice_next_sequence !== undefined
            ? String(settings.invoice_next_sequence)
            : '1',
        invoice_financial_year: settings.invoice_financial_year || '',
        invoice_terms: settings.invoice_terms || '',
        invoice_footer_note: settings.invoice_footer_note || '',
      });
    }
  }, [settings]);

  const saveClassMutation = useMutation({
    mutationFn: ({ payload, id }) => taxCouponService.saveTaxClass(payload, id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-tax-classes'] });
      toast.success(editingClass ? 'Tax class updated' : 'Tax class created');
      setClassModalOpen(false);
      setEditingClass(null);
    },
    onError: (err) => toast.error('Unable to save tax class', err.message),
  });

  const saveRateMutation = useMutation({
    mutationFn: (payload) => taxCouponService.saveTaxRate(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-tax-classes'] });
      toast.success('GST tax rate saved');
      setRateModalClassId(null);
    },
    onError: (err) => toast.error('Unable to save tax rate', err.message),
  });

  const saveBizTaxMutation = useMutation({
    mutationFn: (payload) => taxCouponService.saveBusinessTaxSettings(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-business-tax-settings'] });
      toast.success('Business GST settings saved');
    },
    onError: (err) => toast.error('Unable to save business tax settings', err.message),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Taxation"
        title="GST & Tax Management"
        description="Configure Indian GST tax classes, CGST/SGST/IGST rates with effective dates, and business tax registration details."
        actions={
          <AdminButton
            variant="primary"
            onClick={() => {
              setEditingClass(null);
              setClassForm({ name: '', code: '', hsn_code: '', description: '', is_active: true });
              setClassModalOpen(true);
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Tax Class
          </AdminButton>
        }
      />

      <ErrorAlert message={isError ? error?.message : ''} onRetry={refetch} />

      {bizTax.gst_registered &&
      (!bizTax.legal_name.trim() || !bizTax.gstin.trim() || !bizTax.registered_state.trim()) ? (
        <div
          role="alert"
          className="rounded-[var(--radius-md)] border border-[var(--color-warning)]/40 bg-[var(--color-warning-bg)] px-4 py-3 text-xs text-[var(--color-warning)]"
        >
          <strong>Business Tax Setup Incomplete:</strong> Enter your official{' '}
          <strong>Registered Legal Name</strong>, <strong>GSTIN</strong>, and{' '}
          <strong>Registered State</strong> below before enabling live GST invoices. Without a
          Registered State, inter-state IGST vs intra-state CGST/SGST cannot be differentiated.
        </div>
      ) : null}

      {/* Business Tax Registration Settings */}
      <AdminCard
        title="Business Tax Settings"
        description="Configured values are stored without hardcoding unverified GSTIN or rates. Historical orders keep their own snapshots."
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveBizTaxMutation.mutate(bizTax);
          }}
          className="space-y-4"
        >
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FormField label="Registered Legal Name">
              <TextInput
                value={bizTax.legal_name}
                onChange={(e) => setBizTax((p) => ({ ...p, legal_name: e.target.value }))}
              />
            </FormField>
            <FormField label="GSTIN (15 characters)">
              <TextInput
                placeholder="Enter official GSTIN"
                value={bizTax.gstin}
                onChange={(e) => setBizTax((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))}
              />
            </FormField>
            <FormField label="PAN">
              <TextInput
                value={bizTax.pan}
                onChange={(e) => setBizTax((p) => ({ ...p, pan: e.target.value.toUpperCase() }))}
              />
            </FormField>
            <FormField label="Registered State">
              <TextInput
                placeholder="e.g. Maharashtra"
                value={bizTax.registered_state}
                onChange={(e) => setBizTax((p) => ({ ...p, registered_state: e.target.value }))}
              />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <FormField label="State GST Code">
              <TextInput
                placeholder="e.g. 27"
                value={bizTax.registered_state_code}
                onChange={(e) =>
                  setBizTax((p) => ({ ...p, registered_state_code: e.target.value }))
                }
              />
            </FormField>
            <FormField label="Default Tax Class">
              <SelectInput
                value={bizTax.default_tax_class_id}
                onChange={(e) =>
                  setBizTax((p) => ({ ...p, default_tax_class_id: e.target.value }))
                }
              >
                <option value="">None selected</option>
                {taxClasses.map((tc) => (
                  <option key={tc.id} value={tc.id}>
                    {tc.name} ({tc.code})
                  </option>
                ))}
              </SelectInput>
            </FormField>
            <FormField label="Invoice Prefix">
              <TextInput
                value={bizTax.invoice_prefix}
                onChange={(e) =>
                  setBizTax((p) => ({ ...p, invoice_prefix: e.target.value.toUpperCase() }))
                }
              />
            </FormField>
            <FormField label="Invoice Financial Year" hint="e.g. 2026-27 (blank = auto)">
              <TextInput
                placeholder="2026-27"
                value={bizTax.invoice_financial_year}
                onChange={(e) =>
                  setBizTax((p) => ({ ...p, invoice_financial_year: e.target.value }))
                }
              />
            </FormField>
            <FormField label="Next Invoice Sequence Number">
              <TextInput
                type="number"
                min="1"
                value={bizTax.invoice_next_sequence}
                onChange={(e) =>
                  setBizTax((p) => ({ ...p, invoice_next_sequence: e.target.value }))
                }
              />
            </FormField>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <FormField label="Invoice Terms & Declaration">
              <TextareaInput
                rows={2}
                placeholder="Subject to local jurisdiction. Goods once sold can be returned per policy."
                value={bizTax.invoice_terms}
                onChange={(e) => setBizTax((p) => ({ ...p, invoice_terms: e.target.value }))}
              />
            </FormField>
            <FormField label="Invoice Footer Note">
              <TextareaInput
                rows={2}
                placeholder="Thank you for shopping with VISTORA."
                value={bizTax.invoice_footer_note}
                onChange={(e) => setBizTax((p) => ({ ...p, invoice_footer_note: e.target.value }))}
              />
            </FormField>
          </div>

          <div className="flex flex-wrap gap-6 pt-1">
            <ToggleCheckbox
              label="GST Registered"
              checked={bizTax.gst_registered}
              onChange={(v) => setBizTax((p) => ({ ...p, gst_registered: v }))}
            />
            <ToggleCheckbox
              label="Product Selling Prices Include GST (MRP Inclusive)"
              checked={bizTax.prices_include_gst}
              onChange={(v) => setBizTax((p) => ({ ...p, prices_include_gst: v }))}
            />
          </div>

          <div className="flex justify-end">
            <AdminButton type="submit" isLoading={saveBizTaxMutation.isPending}>
              Save Business Tax Settings
            </AdminButton>
          </div>
        </form>
      </AdminCard>

      {/* Tax Classes & Rates */}
      {isLoading ? (
        <LoadingState label="Loading tax classes and rates..." />
      ) : taxClasses.length === 0 ? (
        <EmptyState
          icon={ReceiptText}
          title="No GST tax classes configured"
          description="Create tax classes matching your verified HSN codes and GST slabs (e.g. Cosmetics, Skincare, Fragrance)."
        />
      ) : (
        <div className="space-y-4">
          {taxClasses.map((tc) => (
            <AdminCard
              key={tc.id}
              title={`${tc.name} (${tc.code})`}
              description={tc.hsn_code ? `HSN: ${tc.hsn_code}` : 'No HSN code specified'}
              actions={
                <div className="flex items-center gap-2">
                  <StatusBadge label={tc.is_active ? 'Active' : 'Inactive'} tone={tc.is_active ? 'success' : 'neutral'} />
                  <AdminButton
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setRateModalClassId(tc.id);
                      setRateForm({
                        rate_name: `${tc.name} Standard`,
                        total_gst_rate: '18',
                        cgst_rate: '9',
                        sgst_rate: '9',
                        igst_rate: '18',
                        effective_from: new Date().toISOString().slice(0, 10),
                        effective_to: '',
                        is_active: true,
                      });
                    }}
                  >
                    + Add Rate
                  </AdminButton>
                  <AdminButton
                    variant="ghost"
                    size="sm"
                    onClick={async () => {
                      try {
                        await taxCouponService.deleteTaxClass(tc.id);
                        queryClient.invalidateQueries({ queryKey: ['admin-tax-classes'] });
                        toast.success('Tax class deleted');
                      } catch (err) {
                        toast.error('Cannot delete', err.message);
                      }
                    }}
                  >
                    <Trash2 className="h-3.5 w-3.5 text-[var(--color-error)]" aria-hidden="true" />
                  </AdminButton>
                </div>
              }
            >
              {!tc.rates || tc.rates.length === 0 ? (
                <p className="text-xs text-[var(--color-muted)]">
                  No rates added to this tax class yet.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--color-sand)] text-[var(--color-muted)] uppercase">
                      <tr>
                        <th className="py-2 pr-3">Rate Name</th>
                        <th className="py-2 pr-3">Total GST</th>
                        <th className="py-2 pr-3">CGST</th>
                        <th className="py-2 pr-3">SGST</th>
                        <th className="py-2 pr-3">IGST</th>
                        <th className="py-2 pr-3">Effective From</th>
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 text-right">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--color-sand)]/60">
                      {tc.rates.map((r) => (
                        <tr key={r.id}>
                          <td className="py-2.5 pr-3 font-medium">{r.rate_name}</td>
                          <td className="py-2.5 pr-3">{r.total_gst_rate}%</td>
                          <td className="py-2.5 pr-3">{r.cgst_rate}%</td>
                          <td className="py-2.5 pr-3">{r.sgst_rate}%</td>
                          <td className="py-2.5 pr-3">{r.igst_rate}%</td>
                          <td className="py-2.5 pr-3">
                            {formatDate(r.effective_from)}
                            {r.effective_to ? ` – ${formatDate(r.effective_to)}` : ''}
                          </td>
                          <td className="py-2.5 pr-3">
                            <StatusBadge label={r.is_active ? 'Active' : 'Inactive'} tone={r.is_active ? 'success' : 'neutral'} />
                          </td>
                          <td className="py-2.5 text-right">
                            <AdminButton
                              variant="ghost"
                              size="sm"
                              onClick={async () => {
                                await taxCouponService.deleteTaxRate(r.id);
                                queryClient.invalidateQueries({ queryKey: ['admin-tax-classes'] });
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
          ))}
        </div>
      )}

      {/* Tax Class Modal */}
      <Modal
        isOpen={classModalOpen}
        onClose={() => setClassModalOpen(false)}
        title="Add GST Tax Class"
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveClassMutation.mutate({ payload: classForm, id: editingClass?.id || null });
          }}
          className="space-y-4"
        >
          <FormField label="Tax Class Name" required>
            <TextInput
              placeholder="e.g. Beauty & Cosmetics"
              value={classForm.name}
              onChange={(e) => setClassForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Code" required>
              <TextInput
                placeholder="GST-COSMETICS"
                value={classForm.code}
                onChange={(e) => setClassForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                required
              />
            </FormField>
            <FormField label="HSN Code">
              <TextInput
                placeholder="e.g. 3304"
                value={classForm.hsn_code}
                onChange={(e) => setClassForm((p) => ({ ...p, hsn_code: e.target.value }))}
              />
            </FormField>
          </div>
          <FormField label="Description">
            <TextareaInput
              rows={2}
              value={classForm.description}
              onChange={(e) => setClassForm((p) => ({ ...p, description: e.target.value }))}
            />
          </FormField>
          <ToggleCheckbox
            label="Active"
            checked={classForm.is_active}
            onChange={(v) => setClassForm((p) => ({ ...p, is_active: v }))}
          />
          <div className="flex justify-end gap-2">
            <AdminButton variant="secondary" onClick={() => setClassModalOpen(false)}>
              Cancel
            </AdminButton>
            <AdminButton type="submit" isLoading={saveClassMutation.isPending}>
              Save Class
            </AdminButton>
          </div>
        </form>
      </Modal>

      {/* Add Tax Rate Modal */}
      <Modal
        isOpen={Boolean(rateModalClassId)}
        onClose={() => setRateModalClassId(null)}
        title="Add GST Tax Rate"
        size="sm"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveRateMutation.mutate({ ...rateForm, tax_class_id: rateModalClassId });
          }}
          className="space-y-4"
        >
          <FormField label="Rate Name" required>
            <TextInput
              value={rateForm.rate_name}
              onChange={(e) => setRateForm((p) => ({ ...p, rate_name: e.target.value }))}
              required
            />
          </FormField>
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-neutral-700">
              Standard Indian GST Slab Presets
            </span>
            <div className="flex flex-wrap gap-2">
              {[0, 5, 12, 18, 28].map((slab) => (
                <button
                  key={slab}
                  type="button"
                  onClick={() =>
                    setRateForm((p) => ({
                      ...p,
                      rate_name: p.rate_name || `GST ${slab}%`,
                      total_gst_rate: String(slab),
                      cgst_rate: String(slab / 2),
                      sgst_rate: String(slab / 2),
                      igst_rate: String(slab),
                    }))
                  }
                  className={`rounded border px-2.5 py-1 text-xs font-medium transition ${
                    Number(rateForm.total_gst_rate) === slab
                      ? 'border-neutral-900 bg-neutral-900 text-white'
                      : 'border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50'
                  }`}
                >
                  {slab}% GST
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Total GST (%)" required>
              <TextInput
                type="number"
                step="0.01"
                value={rateForm.total_gst_rate}
                onChange={(e) => {
                  const total = Number(e.target.value) || 0;
                  setRateForm((p) => ({
                    ...p,
                    total_gst_rate: e.target.value,
                    cgst_rate: String(total / 2),
                    sgst_rate: String(total / 2),
                    igst_rate: String(total),
                  }));
                }}
                required
              />
            </FormField>
            <FormField label="IGST (%)" required>
              <TextInput
                type="number"
                step="0.01"
                value={rateForm.igst_rate}
                onChange={(e) => setRateForm((p) => ({ ...p, igst_rate: e.target.value }))}
                required
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="CGST (%)" required>
              <TextInput
                type="number"
                step="0.01"
                value={rateForm.cgst_rate}
                onChange={(e) => setRateForm((p) => ({ ...p, cgst_rate: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="SGST (%)" required>
              <TextInput
                type="number"
                step="0.01"
                value={rateForm.sgst_rate}
                onChange={(e) => setRateForm((p) => ({ ...p, sgst_rate: e.target.value }))}
                required
              />
            </FormField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Effective From" required>
              <TextInput
                type="date"
                value={rateForm.effective_from}
                onChange={(e) => setRateForm((p) => ({ ...p, effective_from: e.target.value }))}
                required
              />
            </FormField>
            <FormField label="Effective To">
              <TextInput
                type="date"
                value={rateForm.effective_to}
                onChange={(e) => setRateForm((p) => ({ ...p, effective_to: e.target.value }))}
              />
            </FormField>
          </div>
          <ToggleCheckbox
            label="Active"
            checked={rateForm.is_active}
            onChange={(v) => setRateForm((p) => ({ ...p, is_active: v }))}
          />
          <div className="flex justify-end gap-2">
            <AdminButton variant="secondary" onClick={() => setRateModalClassId(null)}>
              Cancel
            </AdminButton>
            <AdminButton type="submit" isLoading={saveRateMutation.isPending}>
              Save Rate
            </AdminButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
