import React, { useState } from 'react';
import { CreditCard, Plus, Printer, RotateCcw } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { createInvoice, recordPayment, refundInvoice } from '@/features/clinic/clinicSlice';
import { usePermission } from '@/permissions/usePermission';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, Input, MetricCard, Modal, SearchableSelect, Select } from '@/components/common';
import { formatCurrency, formatDateTime, generateId } from '@/utils/formatters';
import { calculateInvoiceTotals, getInvoiceLedgerSummary } from '@/utils/invoiceMath';
import type { Invoice, PaymentRecord } from '@/types/domain';

export const BillingPage: React.FC = () => {
  const { invoices, patients, settings } = useAppSelector((s) => s.clinic);
  const { actor, can } = usePermission();
  const dispatch = useAppDispatch();

  const [payTarget, setPayTarget] = useState<Invoice | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<PaymentRecord['method']>('UPI');
  const [payError, setPayError] = useState<string | null>(null);
  const [newInvOpen, setNewInvOpen] = useState(false);
  const [invError, setInvError] = useState<string | null>(null);
  const [refundTarget, setRefundTarget] = useState<Invoice | null>(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReasonPreset, setRefundReasonPreset] = useState('Service cancellation');
  const [refundReason, setRefundReason] = useState('');
  const [refundError, setRefundError] = useState<string | null>(null);
  const [refundSuccess, setRefundSuccess] = useState<string | null>(null);
  const [printTarget, setPrintTarget] = useState<Invoice | null>(null);
  const [invPatientId, setInvPatientId] = useState(patients[0]?.id ?? 'pat-101');
  const [invDesc, setInvDesc] = useState('Specialist Consultation');
  const [invAmount, setInvAmount] = useState(String(settings.consultationFee));

  const ledgerSummaries = invoices.map((i) => getInvoiceLedgerSummary(i));
  const totalCollected = ledgerSummaries.reduce((s, l) => s + l.netCollected, 0);
  const totalPending = ledgerSummaries.reduce((s, l) => s + l.balanceDue, 0);
  const totalRefunded = ledgerSummaries.reduce((s, l) => s + l.totalRefunded, 0);

  const handleRecordPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payTarget) return;
    const amt = Number(payAmount);
    const maxDue = getInvoiceLedgerSummary(payTarget).balanceDue;
    if (!Number.isFinite(amt) || amt <= 0) {
      setPayError('Enter a valid positive payment amount.');
      return;
    }
    if (amt > maxDue) {
      setPayError(`Amount cannot exceed balance due (${formatCurrency(maxDue)}).`);
      return;
    }
    setPayError(null);
    dispatch(
      recordPayment({
        invoiceId: payTarget.id,
        actor,
        payment: {
          id: generateId('PAY'),
          amount: amt,
          method: payMethod,
          paidAt: new Date().toISOString(),
          reference: `${payMethod}-${Date.now().toString().slice(-6)}`,
          receivedBy: actor.name,
        },
      })
    );
    setPayTarget(null);
    setPayAmount('');
  };

  const handleCreateInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(invAmount);
    if (!invDesc.trim()) {
      setInvError('Enter a service or line description.');
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      setInvError('Enter a valid positive invoice amount.');
      return;
    }
    setInvError(null);
    const item = {
      id: generateId('ii'),
      description: invDesc,
      category: 'Consultation' as const,
      quantity: 1,
      unitPrice: amt,
    };
    const totals = calculateInvoiceTotals([item], 0, settings.defaultTaxPercent);
    dispatch(
      createInvoice({
        actor,
        invoice: {
          id: generateId('inv').toLowerCase(),
          invoiceNumber: `INV-2026-0${invoices.length + 601}`,
          patientId: invPatientId,
          issuedAt: new Date().toISOString(),
          discount: totals.discount,
          taxPercent: settings.defaultTaxPercent,
          totalAmount: totals.totalAmount,
          paidAmount: 0,
          refundedAmount: 0,
          status: 'Pending',
          items: [item],
          payments: [],
          refunds: [],
        },
      })
    );
    setNewInvOpen(false);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Revenue & Receipts"
        title="Billing & Payments"
        description="Invoices, partial payments, Cash / UPI / Card collections, pending dues, and audited refunds."
        actions={
          can('billing:write:clinic') && (
            <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setNewInvOpen(true)}>
              New Invoice
            </Button>
          )
        }
      />

      {refundSuccess && (
        <div role="status" className="rounded-xl border border-mint-200 bg-mint-50 px-3.5 py-2 text-xs font-medium text-mint-700">
          ✓ {refundSuccess}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard variant="dark" label="Collected" value={formatCurrency(totalCollected)} sublabel={`${invoices.filter((i) => i.status === 'Paid').length} settled invoice(s)`} />
        <MetricCard variant="mint" label="Pending Dues" value={formatCurrency(totalPending)} sublabel={`${invoices.filter((i) => i.status === 'Pending' || i.status === 'Partial').length} open invoice(s)`} />
        <MetricCard label="Refunds Issued" value={formatCurrency(totalRefunded)} sublabel="Audited adjustments" />
      </div>

      {/* Mobile Invoice Cards */}
      <div className="grid grid-cols-1 gap-3 md:hidden">
        {invoices.map((inv) => {
          const pat = patients.find((p) => p.id === inv.patientId);
          const ledger = getInvoiceLedgerSummary(inv);
          const balance = ledger.balanceDue;
          return (
            <Card key={inv.id} padding="md" className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-xs font-bold text-ink-950">{inv.invoiceNumber}</div>
                  <div className="text-sm font-semibold text-ink-950 mt-0.5">{pat?.fullName}</div>
                  <div className="text-caption text-text-muted">{formatDateTime(inv.issuedAt)}</div>
                </div>
                <Badge
                  tone={
                    inv.status === 'Paid'
                      ? 'success'
                      : inv.status === 'Partial'
                        ? 'warning'
                        : inv.status === 'Refunded'
                          ? 'neutral'
                          : 'danger'
                  }
                  dot
                >
                  {inv.status}
                </Badge>
              </div>
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-bg-primary p-2.5 text-xs">
                <div><div className="text-text-muted">Total</div><div className="font-bold text-ink-950">{formatCurrency(inv.totalAmount)}</div></div>
                <div><div className="text-text-muted">Paid</div><div className="font-bold text-status-success">{formatCurrency(inv.paidAmount)}</div></div>
                <div><div className="text-text-muted">Balance</div><div className="font-bold text-ink-950">{formatCurrency(balance)}</div></div>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<Printer className="h-3.5 w-3.5" />}
                  onClick={() => setPrintTarget(inv)}
                >
                  Print
                </Button>
                {can('billing:write:clinic') && balance > 0 && inv.status !== 'Refunded' && (
                  <Button
                    size="sm"
                    variant="mint"
                    leftIcon={<CreditCard className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setPayTarget(inv);
                      setPayAmount(String(balance));
                    }}
                  >
                    Pay
                  </Button>
                )}
                {can('billing:refund:clinic') && ledger.refundableAmount > 0 && inv.status !== 'Refunded' && (
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setRefundTarget(inv);
                      setRefundAmount(String(ledger.refundableAmount));
                      setRefundReason('');
                      setRefundError(null);
                    }}
                  >
                    Refund
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {/* Desktop Invoice Table */}
      <Card padding="none" className="hidden md:block overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="border-b border-border-subtle bg-bg-primary/70 text-caption font-semibold uppercase tracking-wider text-text-muted">
              <tr>
                <th className="px-6 py-3.5">Invoice</th>
                <th className="px-4 py-3.5">Patient</th>
                <th className="px-4 py-3.5">Total</th>
                <th className="px-4 py-3.5">Paid</th>
                <th className="px-4 py-3.5">Balance</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {invoices.map((inv) => {
                const pat = patients.find((p) => p.id === inv.patientId);
                const ledger = getInvoiceLedgerSummary(inv);
                const balance = ledger.balanceDue;
                return (
                  <tr key={inv.id} className="hover:bg-bg-primary/40">
                    <td className="px-6 py-4">
                      <div className="font-mono text-xs font-bold text-ink-950">{inv.invoiceNumber}</div>
                      <div className="text-caption text-text-muted">{formatDateTime(inv.issuedAt)}</div>
                    </td>
                    <td className="px-4 py-4 font-medium text-ink-950">{pat?.fullName}</td>
                    <td className="px-4 py-4 font-semibold">{formatCurrency(inv.totalAmount)}</td>
                    <td className="px-4 py-4 text-status-success">{formatCurrency(inv.paidAmount)}</td>
                    <td className="px-4 py-4 font-semibold">{formatCurrency(balance)}</td>
                    <td className="px-4 py-4">
                      <Badge
                        tone={
                          inv.status === 'Paid'
                            ? 'success'
                            : inv.status === 'Partial'
                              ? 'warning'
                              : inv.status === 'Refunded'
                                ? 'neutral'
                                : 'danger'
                        }
                        dot
                      >
                        {inv.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-right space-x-1.5">
                      <Button
                        size="sm"
                        variant="ghost"
                        leftIcon={<Printer className="h-3.5 w-3.5" />}
                        onClick={() => setPrintTarget(inv)}
                      >
                        Print
                      </Button>
                      {can('billing:write:clinic') && balance > 0 && inv.status !== 'Refunded' && (
                        <Button
                          size="sm"
                          variant="mint"
                          leftIcon={<CreditCard className="h-3.5 w-3.5" />}
                          onClick={() => {
                            setPayTarget(inv);
                            setPayAmount(String(balance));
                          }}
                        >
                          Pay
                        </Button>
                      )}
                      {can('billing:refund:clinic') && ledger.refundableAmount > 0 && inv.status !== 'Refunded' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                          onClick={() => {
                            setRefundTarget(inv);
                            setRefundAmount(String(ledger.refundableAmount));
                            setRefundReason('');
                            setRefundError(null);
                          }}
                        >
                          Refund
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Record Payment Modal */}
      <Modal
        open={Boolean(payTarget)}
        onClose={() => setPayTarget(null)}
        title={`Collect Payment · ${payTarget?.invoiceNumber ?? ''}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setPayTarget(null)}>Cancel</Button>
            <Button type="submit" form="payment-form" variant="primary">Record Payment</Button>
          </>
        }
      >
        <form id="payment-form" onSubmit={handleRecordPayment} className="space-y-4">
          {payError && (
            <div role="alert" className="rounded-xl bg-status-danger-bg px-3 py-2 text-xs font-medium text-status-danger">
              {payError}
            </div>
          )}
          <Input
            label="Amount (₹)"
            type="number"
            value={payAmount}
            onChange={(e) => setPayAmount(e.target.value)}
          />
          <Select
            label="Payment Method"
            value={payMethod}
            options={[
              { value: 'UPI', label: 'UPI' },
              { value: 'Cash', label: 'Cash' },
              { value: 'Card', label: 'Card' },
            ]}
            onChange={(e) => setPayMethod(e.target.value as PaymentRecord['method'])}
          />
        </form>
      </Modal>

      {/* Structured Refund Modal (F19) */}
      <Modal
        open={Boolean(refundTarget)}
        onClose={() => setRefundTarget(null)}
        title={`Issue Refund · ${refundTarget?.invoiceNumber ?? ''}`}
        description="Creates an immutable refund ledger entry linked to this invoice."
        footer={
          <>
            <Button variant="ghost" onClick={() => setRefundTarget(null)}>Cancel</Button>
            <Button type="submit" form="refund-form" variant="danger">Confirm Refund</Button>
          </>
        }
      >
        <form
          id="refund-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!refundTarget) return;
            const maxRef = getInvoiceLedgerSummary(refundTarget).refundableAmount;
            const amt = Number(refundAmount);
            if (!Number.isFinite(amt) || amt <= 0) {
              setRefundError('Enter a valid positive refund amount.');
              return;
            }
            if (amt > maxRef) {
              setRefundError(`Amount exceeds refundable balance (${formatCurrency(maxRef)}).`);
              return;
            }
            const finalReason =
              refundReasonPreset === 'Other'
                ? refundReason.trim()
                : refundReason.trim()
                  ? `${refundReasonPreset}: ${refundReason.trim()}`
                  : refundReasonPreset;
            if (!finalReason) {
              setRefundError('Please enter an explanation for the "Other" refund reason.');
              return;
            }
            setRefundError(null);
            dispatch(
              refundInvoice({
                invoiceId: refundTarget.id,
                amount: amt,
                reason: finalReason,
                actor,
              })
            );
            setRefundSuccess(`Simulated refund of ${formatCurrency(amt)} recorded on ${refundTarget.invoiceNumber}.`);
            setTimeout(() => setRefundSuccess(null), 4000);
            setRefundTarget(null);
          }}
          className="space-y-3.5"
        >
          {refundTarget && (() => {
            const sum = getInvoiceLedgerSummary(refundTarget);
            return (
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-bg-primary p-3 text-xs border border-border-subtle">
                <div><div className="text-text-muted">Gross Paid</div><div className="font-bold text-ink-950">{formatCurrency(sum.grossPaid)}</div></div>
                <div><div className="text-text-muted">Refunded</div><div className="font-bold text-ink-950">{formatCurrency(sum.totalRefunded)}</div></div>
                <div><div className="text-text-muted">Refundable</div><div className="font-bold text-mint-700">{formatCurrency(sum.refundableAmount)}</div></div>
              </div>
            );
          })()}
          {refundError && (
            <div role="alert" className="rounded-xl bg-status-danger-bg px-3 py-2 text-xs font-medium text-status-danger">
              {refundError}
            </div>
          )}
          <Input
            label="Refund Amount (₹)"
            type="number"
            step="0.01"
            value={refundAmount}
            onChange={(e) => setRefundAmount(e.target.value)}
          />
          <Select
            label="Refund Reason"
            value={refundReasonPreset}
            options={[
              'Duplicate payment',
              'Service cancellation',
              'Billing correction',
              'Payment adjustment',
              'Other',
            ].map((r) => ({ value: r, label: r }))}
            onChange={(e) => setRefundReasonPreset(e.target.value)}
          />
          <Input
            label={refundReasonPreset === 'Other' ? 'Explanation (required)' : 'Additional Note (optional)'}
            placeholder="e.g. Cancelled lab test or returned unopened pack"
            value={refundReason}
            onChange={(e) => setRefundReason(e.target.value)}
          />
        </form>
      </Modal>

      {/* New Invoice Modal */}
      <Modal
        open={newInvOpen}
        onClose={() => setNewInvOpen(false)}
        title="Create New Invoice"
        footer={
          <>
            <Button variant="ghost" onClick={() => setNewInvOpen(false)}>Cancel</Button>
            <Button type="submit" form="invoice-form" variant="primary">Generate Invoice</Button>
          </>
        }
      >
        <form id="invoice-form" onSubmit={handleCreateInvoice} className="space-y-4">
          {invError && (
            <div role="alert" className="rounded-xl bg-status-danger-bg px-3 py-2 text-xs font-medium text-status-danger">
              {invError}
            </div>
          )}
          <SearchableSelect
            label="Patient"
            value={invPatientId}
            searchPlaceholder="Search by patient name, ID, or phone…"
            options={patients.map((p) => ({
              value: p.id,
              label: p.fullName,
              sublabel: p.phone,
              badge: p.patientCode,
              keywords: `${p.phone} ${p.patientCode} ${p.email}`,
            }))}
            onChange={setInvPatientId}
          />
          <Input
            label="Service / Description"
            value={invDesc}
            onChange={(e) => setInvDesc(e.target.value)}
          />
          <Input
            label="Amount (₹)"
            type="number"
            value={invAmount}
            onChange={(e) => setInvAmount(e.target.value)}
          />
        </form>
      </Modal>

      {/* Printable Invoice & Receipt Modal */}
      <Modal
        open={Boolean(printTarget)}
        onClose={() => setPrintTarget(null)}
        title={`Invoice & Receipt · ${printTarget?.invoiceNumber ?? ''}`}
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPrintTarget(null)}>Close</Button>
            <Button
              variant="primary"
              leftIcon={<Printer className="h-4 w-4" />}
              onClick={() => window.print()}
            >
              Print / Save PDF
            </Button>
          </>
        }
      >
        {printTarget && (() => {
          const pat = patients.find((p) => p.id === printTarget.patientId);
          const ledger = getInvoiceLedgerSummary(printTarget);
          const totals = calculateInvoiceTotals(
            printTarget.items,
            printTarget.discount,
            printTarget.taxPercent
          );
          return (
            <div className="rounded-2xl border border-border-strong bg-white p-6 space-y-5 print-card">
              <div className="flex items-start justify-between border-b border-ink-200 pb-4">
                <div>
                  <h3 className="font-display text-xl font-bold text-ink-950">{settings.clinicName}</h3>
                  <p className="text-xs text-text-secondary">{settings.address}</p>
                  <p className="text-xs text-text-muted">
                    {settings.phone} · Reg: {settings.registrationNumber}
                  </p>
                  {settings.gstNumber && (
                    <p className="text-xs text-text-muted">GSTIN: {settings.gstNumber}</p>
                  )}
                </div>
                <div className="text-right">
                  <div className="text-caption font-semibold uppercase tracking-wider text-mint-700">
                    {ledger.balanceDue === 0 ? 'Payment Receipt' : 'Tax Invoice'}
                  </div>
                  <div className="font-mono text-sm font-bold text-ink-950">{printTarget.invoiceNumber}</div>
                  <div className="text-xs text-text-muted">{formatDateTime(printTarget.issuedAt)}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs bg-bg-primary rounded-xl p-3.5">
                <div><strong>Patient:</strong> {pat?.fullName} ({pat?.patientCode})</div>
                <div><strong>Status:</strong> {printTarget.status}</div>
                <div className="col-span-2"><strong>Phone:</strong> {pat?.phone ?? '—'}</div>
              </div>

              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-ink-200 text-text-muted">
                    <th className="py-2">Description</th>
                    <th className="py-2">Category</th>
                    <th className="py-2 text-right">Qty</th>
                    <th className="py-2 text-right">Rate</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {printTarget.items.map((it) => (
                    <tr key={it.id}>
                      <td className="py-2.5 font-medium text-ink-950">{it.description}</td>
                      <td className="py-2.5 text-text-muted">{it.category}</td>
                      <td className="py-2.5 text-right">{it.quantity}</td>
                      <td className="py-2.5 text-right">{formatCurrency(it.unitPrice)}</td>
                      <td className="py-2.5 text-right font-semibold">
                        {formatCurrency(it.quantity * it.unitPrice)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex justify-end border-t border-ink-200 pt-3">
                <div className="w-64 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-text-muted">Subtotal</span>
                    <span>{formatCurrency(totals.subtotal)}</span>
                  </div>
                  {totals.discount > 0 && (
                    <div className="flex justify-between">
                      <span className="text-text-muted">Discount</span>
                      <span>− {formatCurrency(totals.discount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span className="text-text-muted">GST / Tax ({printTarget.taxPercent}%)</span>
                    <span>{formatCurrency(totals.taxAmount)}</span>
                  </div>
                  <div className="flex justify-between border-t border-ink-200 pt-1.5 text-sm font-bold text-ink-950">
                    <span>Total</span>
                    <span>{formatCurrency(totals.totalAmount)}</span>
                  </div>
                  <div className="flex justify-between text-status-success">
                    <span>Net Collected</span>
                    <span>{formatCurrency(ledger.netCollected)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-ink-950">
                    <span>Balance Due</span>
                    <span>{formatCurrency(ledger.balanceDue)}</span>
                  </div>
                </div>
              </div>

              {printTarget.payments.length > 0 && (
                <div className="space-y-1.5 border-t border-ink-100 pt-3 text-xs">
                  <div className="font-semibold text-ink-950">Payment Ledger</div>
                  {printTarget.payments.map((p) => (
                    <div key={p.id} className="flex justify-between text-text-secondary">
                      <span>{p.method} · {p.reference} · {formatDateTime(p.paidAt)}</span>
                      <span className="font-semibold text-ink-950">{formatCurrency(p.amount)}</span>
                    </div>
                  ))}
                </div>
              )}

              {(printTarget.refunds?.length ?? 0) > 0 && (
                <div className="space-y-1.5 border-t border-ink-100 pt-3 text-xs">
                  <div className="font-semibold text-status-warning">Refund Ledger</div>
                  {printTarget.refunds?.map((r) => (
                    <div key={r.id} className="flex justify-between text-text-secondary">
                      <span>{r.reference} · {r.reason}</span>
                      <span className="font-semibold text-status-warning">− {formatCurrency(r.amount)}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-between pt-4 text-caption text-text-muted border-t border-ink-100">
                <span>Fictional demo receipt · No payment gateway connected</span>
                <span className="font-semibold text-ink-950">{settings.clinicName}</span>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
};
