import { Printer, X } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { formatInr } from '@/lib/format';
import { formatDateTime } from '@/utils/adminHelpers';

function formatAddress(addr) {
  if (!addr || typeof addr !== 'object') return '—';
  return [
    addr.recipient_name,
    addr.line1,
    addr.line2,
    addr.landmark,
    [addr.city, addr.state, addr.pincode].filter(Boolean).join(', '),
    addr.country,
    addr.phone ? `Phone: ${addr.phone}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export function InvoiceModal({ invoice, onClose }) {
  if (!invoice) return null;

  const items = invoice.items || [];
  const taxBreakdowns = invoice.tax_breakdowns || [];
  const biz = invoice.business_settings || {};
  const taxMeta = invoice.business_tax_settings || {};
  const orderMeta = invoice.order || {};

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/50 p-4 print:static print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-label={`Tax Invoice ${invoice.invoice_number}`}
    >
      <div className="my-8 w-full max-w-4xl rounded-[var(--radius-md)] border border-[var(--color-sand)] bg-[var(--color-paper)] p-6 shadow-[var(--shadow-card)] print:my-0 print:max-w-none print:border-0 print:shadow-none sm:p-8">
        {/* Screen-only toolbar */}
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-sand)] pb-4 print:hidden">
          <div>
            <p className="text-[11px] font-semibold tracking-[0.14em] text-[var(--color-rose-gold-dark)] uppercase">
              GST Tax Invoice
            </p>
            <h2 className="font-[var(--font-serif)] text-2xl font-medium text-[var(--color-ink)]">
              {invoice.invoice_number}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="primary" size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              Print / Save PDF
            </Button>
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              <X className="h-4 w-4" aria-hidden="true" />
              Close
            </Button>
          </div>
        </div>

        {/* Printable GST Invoice Sheet */}
        <div className="space-y-6 text-xs text-[var(--color-ink)]">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--color-sand)] pb-5">
            <div>
              <p className="font-[var(--font-serif)] text-2xl font-semibold tracking-[0.06em] text-[var(--color-ink)]">
                {invoice.seller_legal_name || biz.store_name || 'VISTORA'}
              </p>
              {biz.tagline ? <p className="text-[var(--color-muted)]">{biz.tagline}</p> : null}
              {biz.business_address ? (
                <p className="mt-2 whitespace-pre-line text-[var(--color-muted)]">
                  {[biz.business_address, [biz.city, biz.state, biz.pincode].filter(Boolean).join(', ')]
                    .filter(Boolean)
                    .join('\n')}
                </p>
              ) : null}
              {invoice.seller_gstin ? (
                <p className="mt-1 font-medium">GSTIN: {invoice.seller_gstin}</p>
              ) : null}
              {biz.support_email ? <p className="text-[var(--color-muted)]">{biz.support_email}</p> : null}
            </div>

            <div className="text-left sm:text-right space-y-1">
              <p className="text-sm font-semibold uppercase tracking-wider text-[var(--color-rose-gold-dark)]">
                Tax Invoice
              </p>
              <p>
                <strong>Invoice #:</strong> {invoice.invoice_number}
              </p>
              <p>
                <strong>Issued:</strong> {formatDateTime(invoice.issued_at)}
              </p>
              {orderMeta.order_number ? (
                <p>
                  <strong>Order #:</strong> {orderMeta.order_number}
                </p>
              ) : null}
              {orderMeta.razorpay_payment_id ? (
                <p>
                  <strong>Payment ID:</strong> {orderMeta.razorpay_payment_id}
                </p>
              ) : null}
              <p>
                <strong>Place of Supply:</strong> {invoice.buyer_state || 'India'}
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded border border-[var(--color-sand)] bg-[var(--color-ivory)] p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                Billed To
              </p>
              <p className="mt-1 font-semibold">{invoice.buyer_name}</p>
              <p className="mt-1 whitespace-pre-line text-[var(--color-muted)]">
                {formatAddress(invoice.billing_address_snapshot)}
              </p>
            </div>
            <div className="rounded border border-[var(--color-sand)] bg-[var(--color-ivory)] p-3.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--color-muted)]">
                Shipped To
              </p>
              <p className="mt-1 whitespace-pre-line text-[var(--color-muted)]">
                {formatAddress(invoice.delivery_address_snapshot)}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded border border-[var(--color-sand)]">
            <table className="w-full text-left text-[11px]">
              <thead className="bg-[var(--color-cream)] uppercase">
                <tr>
                  <th className="px-3 py-2">Item &amp; SKU</th>
                  <th className="px-3 py-2">HSN</th>
                  <th className="px-3 py-2 text-right">Qty</th>
                  <th className="px-3 py-2 text-right">Taxable</th>
                  <th className="px-3 py-2 text-right">GST %</th>
                  <th className="px-3 py-2 text-right">CGST</th>
                  <th className="px-3 py-2 text-right">SGST</th>
                  <th className="px-3 py-2 text-right">IGST</th>
                  <th className="px-3 py-2 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-sand)]">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-2">
                      <p className="font-medium">{item.product_name_snapshot}</p>
                      <p className="text-[10px] text-[var(--color-muted)]">
                        {item.sku_snapshot}
                        {item.variant_description_snapshot
                          ? ` • ${item.variant_description_snapshot}`
                          : ''}
                      </p>
                    </td>
                    <td className="px-3 py-2">{item.hsn_code_snapshot || '—'}</td>
                    <td className="px-3 py-2 text-right">{item.quantity}</td>
                    <td className="px-3 py-2 text-right">{formatInr(item.taxable_value)}</td>
                    <td className="px-3 py-2 text-right">{item.applied_tax_rate}%</td>
                    <td className="px-3 py-2 text-right">{formatInr(item.cgst_amount)}</td>
                    <td className="px-3 py-2 text-right">{formatInr(item.sgst_amount)}</td>
                    <td className="px-3 py-2 text-right">{formatInr(item.igst_amount)}</td>
                    <td className="px-3 py-2 text-right font-semibold">{formatInr(item.line_total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {taxBreakdowns.length > 0 ? (
            <div className="overflow-x-auto rounded border border-[var(--color-sand)]">
              <table className="w-full text-left text-[11px]">
                <thead className="bg-[var(--color-ivory)] uppercase">
                  <tr>
                    <th className="px-3 py-1.5">HSN Summary</th>
                    <th className="px-3 py-1.5 text-right">Rate</th>
                    <th className="px-3 py-1.5 text-right">Taxable Value</th>
                    <th className="px-3 py-1.5 text-right">CGST</th>
                    <th className="px-3 py-1.5 text-right">SGST</th>
                    <th className="px-3 py-1.5 text-right">IGST</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--color-sand)]">
                  {taxBreakdowns.map((tb) => (
                    <tr key={tb.id}>
                      <td className="px-3 py-1.5">{tb.hsn_code || 'NA'}</td>
                      <td className="px-3 py-1.5 text-right">{tb.applied_tax_rate}%</td>
                      <td className="px-3 py-1.5 text-right">{formatInr(tb.taxable_amount)}</td>
                      <td className="px-3 py-1.5 text-right">{formatInr(tb.cgst_amount)}</td>
                      <td className="px-3 py-1.5 text-right">{formatInr(tb.sgst_amount)}</td>
                      <td className="px-3 py-1.5 text-right">{formatInr(tb.igst_amount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          <div className="flex flex-wrap items-end justify-between gap-4 border-t border-[var(--color-sand)] pt-4">
            <div className="max-w-md space-y-1 text-[11px] text-[var(--color-muted)]">
              {taxMeta.invoice_terms ? <p>{taxMeta.invoice_terms}</p> : null}
              <p>{taxMeta.invoice_footer_note || 'This is a computer-generated GST tax invoice.'}</p>
            </div>
            <dl className="min-w-[240px] space-y-1.5 text-xs">
              <div className="flex justify-between">
                <dt className="text-[var(--color-muted)]">Subtotal</dt>
                <dd>{formatInr(invoice.subtotal)}</dd>
              </div>
              {Number(invoice.discount_amount) > 0 ? (
                <div className="flex justify-between text-[var(--color-success)]">
                  <dt>Discount</dt>
                  <dd>-{formatInr(invoice.discount_amount)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between">
                <dt className="text-[var(--color-muted)]">Shipping</dt>
                <dd>{formatInr(invoice.shipping_charge)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--color-muted)]">Taxable Value</dt>
                <dd>{formatInr(invoice.taxable_amount)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--color-muted)]">Total GST</dt>
                <dd>{formatInr(invoice.total_tax)}</dd>
              </div>
              <div className="flex justify-between border-t border-[var(--color-sand)] pt-2 text-sm font-semibold">
                <dt>Grand Total (INR)</dt>
                <dd>{formatInr(invoice.final_amount)}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
