import React from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  FileText,
  FolderOpen,
  Pill,
  Printer,
  Receipt,
  X,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { logDoseConfirmation, recordPayment } from '@/features/clinic/clinicSlice';
import { usePermission } from '@/permissions/usePermission';
import { Badge, Button, Card, EmptyState } from '@/components/common';
import { formatCurrency, formatDate, formatDateTime, generateId } from '@/utils/formatters';
import { calculateAdherenceRate, estimateRefill } from '@/utils/medicationMath';

export const PatientPortalDetailPage: React.FC = () => {
  const { section, itemId } = useParams<{ section?: string; itemId?: string }>();
  const { user, actor } = usePermission();
  const {
    patients,
    prescriptions,
    medicationSchedules,
    invoices,
    staff,
    settings,
  } = useAppSelector((s) => s.clinic);
  const dispatch = useAppDispatch();

  // F06: Fail closed when patient linkage is missing — never fall back to pat-101.
  const ownPatientId = user?.patientId;
  const patient = ownPatientId ? patients.find((p) => p.id === ownPatientId) : undefined;

  const backLink = (to: string, label: string) => (
    <Link
      to={to}
      className="group inline-flex items-center gap-2 rounded-full border border-border-subtle bg-white px-4 py-2 text-xs font-semibold text-ink-900 shadow-2xs transition-all duration-150 hover:border-ink-950/25 hover:bg-ink-50 no-print"
    >
      <ArrowLeft className="h-3.5 w-3.5 text-text-secondary transition-transform duration-150 group-hover:-translate-x-0.5 group-hover:text-ink-950" />
      {label}
    </Link>
  );

  // ── 1. Medication Detail Page ──
  if (section === 'medications') {
    const sched = medicationSchedules.find(
      (m) => m.id === itemId && m.patientId === ownPatientId
    );
    if (!sched) {
      return (
        <EmptyState
          title="Medication record not found"
          description="This medication schedule is unavailable or belongs to another patient."
          action={backLink('/portal/medications', 'Back to My Medications')}
        />
      );
    }
    const est = estimateRefill({
      pattern: sched.pattern,
      doseUnitsPerIntake: sched.doseUnitsPerIntake,
      actualRemainingUnits: sched.actualRemainingUnits,
      startDateIso: sched.startDate,
      durationDays: sched.durationDays,
    });
    const taken = sched.doseLogs.filter((l) => l.status === 'Taken').length;
    const missed = sched.doseLogs.filter((l) => l.status === 'Missed').length;
    const skipped = sched.doseLogs.filter((l) => l.status === 'Skipped').length;
    const adherence = calculateAdherenceRate(taken, missed, skipped);
    const doc = staff.find((s) => s.id === sched.doctorId);

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          {backLink('/portal/medications', 'Back to My Medications')}
          <Badge tone={est.needsRefillReview ? 'warning' : 'mint'} dot>
            {est.needsRefillReview ? 'Refill Review Due' : 'On Track'}
          </Badge>
        </div>

        <Card variant="dark" padding="lg" className="space-y-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-mint-300 text-ink-950">
              <Pill className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-[0.14em] text-mint-300">
                Medication Schedule
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">
                {sched.medicineName} <span className="text-white/60 text-xl font-normal">{sched.strength}</span>
              </h1>
            </div>
          </div>
          <p className="text-sm text-white/70">
            Prescribed by <strong className="text-white">{doc?.name ?? 'Clinician'}</strong> ·{' '}
            {sched.pattern} · {sched.mealInstruction} · Started {formatDate(sched.startDate)}
          </p>
        </Card>

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Card padding="md">
            <div className="text-xs text-text-muted">Prescribed Course Left</div>
            <div className="mt-1 font-display text-2xl font-bold text-ink-950">{est.daysLeftInCourse} days</div>
            <div className="text-caption text-text-muted mt-0.5">Ends {formatDate(est.courseEndDateIso)}</div>
          </Card>
          <Card padding="md">
            <div className="text-xs text-text-muted">Expected Supply</div>
            <div className="mt-1 font-display text-2xl font-bold text-ink-950">
              {est.expectedDepletionDays !== null ? `${est.expectedDepletionDays} days` : 'SOS'}
            </div>
            <div className="text-caption text-text-muted mt-0.5">At {sched.pattern} dosing</div>
          </Card>
          <Card padding="md">
            <div className="text-xs text-text-muted">Actual Remaining</div>
            <div className="mt-1 font-display text-2xl font-bold text-ink-950">
              {sched.actualRemainingUnits !== null ? `${sched.actualRemainingUnits} units` : 'Unconfirmed'}
            </div>
            <div className="text-caption text-text-muted mt-0.5">of {sched.prescribedTotalUnits} prescribed</div>
          </Card>
          <Card padding="md">
            <div className="text-xs text-text-muted">Adherence Rate</div>
            <div className="mt-1 font-display text-2xl font-bold text-mint-700">
              {adherence !== null ? `${adherence}%` : 'No reports'}
            </div>
            <div className="text-caption text-text-muted mt-0.5">{taken} taken · {missed} missed · {skipped} skip</div>
          </Card>
        </div>

        <Card padding="lg" className="space-y-4">
          <h2 className="font-display text-lg font-bold text-ink-950">Dose Log History</h2>
          <div className="divide-y divide-border-subtle">
            {sched.doseLogs.map((log) => (
              <div key={log.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5 text-sm">
                <div>
                  <div className="font-semibold text-ink-950">
                    {formatDate(log.scheduledDate)} · {log.scheduledTime}
                  </div>
                  <div className="text-xs text-text-secondary">
                    {log.note ?? 'Awaiting confirmation'}
                    {log.recordedAt ? ` · Logged ${formatDateTime(log.recordedAt)}` : ''}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    tone={
                      log.status === 'Taken'
                        ? 'success'
                        : log.status === 'Missed'
                          ? 'danger'
                          : 'neutral'
                    }
                    dot
                  >
                    {log.status}
                  </Badge>
                  {log.status === 'Pending' && (
                    <>
                      <Button
                        size="sm"
                        variant="mint"
                        leftIcon={<Check className="h-3.5 w-3.5" />}
                        onClick={() =>
                          dispatch(
                            logDoseConfirmation({
                              scheduleId: sched.id,
                              logId: log.id,
                              status: 'Taken',
                              actor,
                            })
                          )
                        }
                      >
                        Confirm
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        leftIcon={<X className="h-3.5 w-3.5" />}
                        onClick={() =>
                          dispatch(
                            logDoseConfirmation({
                              scheduleId: sched.id,
                              logId: log.id,
                              status: 'Skipped',
                              actor,
                            })
                          )
                        }
                      >
                        Skip
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
          <div className="rounded-xl bg-mint-50 border border-mint-200/70 px-4 py-3 text-xs text-ink-900">
            Simulated reminders never assume consumption. Remaining units decrease only when you confirm a dose as taken, and prescriptions are never auto-renewed.
          </div>
        </Card>
      </div>
    );
  }

  // ── 2. Prescription Detail Page ──
  if (section === 'prescriptions') {
    const rx = prescriptions.find((r) => r.id === itemId && r.patientId === ownPatientId);
    if (!rx) {
      return (
        <EmptyState
          title="Prescription not found"
          description="This prescription could not be found."
          action={backLink('/portal/prescriptions', 'Back to My Prescriptions')}
        />
      );
    }
    const doc = staff.find((s) => s.id === rx.doctorId);

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 no-print">
          {backLink('/portal/prescriptions', 'Back to My Prescriptions')}
          <Button variant="primary" leftIcon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
            Print / Save PDF
          </Button>
        </div>

        <Card padding="lg" className="space-y-4 print-card">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ink-200 pb-5">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-mint-700">
                <FileText className="h-3.5 w-3.5" /> Official Prescription Copy
              </div>
              <h1 className="mt-1 font-display text-2xl font-bold text-ink-950">{settings.clinicName}</h1>
              <p className="text-xs text-text-secondary">{settings.address}</p>
              <p className="text-xs text-text-muted">Reg: {settings.registrationNumber} · {settings.phone}</p>
            </div>
            <div className="text-right">
              <div className="font-mono text-lg font-bold text-ink-950">{rx.rxNumber}</div>
              <div className="mt-1 flex justify-end gap-1.5">
                <Badge tone="dark">v{rx.version}</Badge>
                <Badge tone="mint">{rx.status}</Badge>
              </div>
              <div className="mt-1 text-xs text-text-muted">{formatDateTime(rx.issuedAt)}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 rounded-2xl bg-bg-primary p-4 text-xs">
            <div>
              <div className="text-text-muted">Patient</div>
              <div className="font-semibold text-ink-950 mt-0.5">{patient?.fullName} ({patient?.patientCode})</div>
            </div>
            <div>
              <div className="text-text-muted">Prescribing Doctor</div>
              <div className="font-semibold text-ink-950 mt-0.5">{doc?.name}</div>
            </div>
            <div>
              <div className="text-text-muted">Diagnosis</div>
              <div className="font-semibold text-ink-950 mt-0.5">{rx.diagnosisSummary}</div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-subtle text-caption font-semibold uppercase tracking-wider text-text-muted">
                <tr>
                  <th className="py-3">Medicine</th>
                  <th className="py-3">Dosage & Pattern</th>
                  <th className="py-3">Meal Instruction</th>
                  <th className="py-3">Duration</th>
                  <th className="py-3 text-right">Quantity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {rx.items.map((it) => (
                  <tr key={it.id}>
                    <td className="py-3.5">
                      <div className="font-semibold text-ink-950">{it.brandName} ({it.strength})</div>
                      <div className="text-xs text-text-muted">{it.genericName} · {it.route}</div>
                      {it.instructions && (
                        <div className="text-xs text-mint-700 mt-0.5">{it.instructions}</div>
                      )}
                    </td>
                    <td className="py-3.5 text-xs">{it.dosage} · <Badge tone="neutral">{it.pattern}</Badge></td>
                    <td className="py-3.5 text-xs text-text-secondary">{it.mealInstruction}</td>
                    <td className="py-3.5 text-xs text-text-secondary">{it.durationDays} days</td>
                    <td className="py-3.5 text-right font-semibold text-ink-950">{it.totalQuantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {rx.specialInstructions && (
            <div className="rounded-xl bg-mint-50 border border-mint-200/70 px-4 py-3 text-xs text-ink-900">
              <strong>Doctor Instructions:</strong> {rx.specialInstructions}
            </div>
          )}

          <div className="flex flex-wrap justify-between gap-2 border-t border-border-subtle pt-4 text-xs text-text-muted">
            <span>Follow-up Date: <strong className="text-ink-950">{formatDate(rx.followUpDate)}</strong></span>
            <span>Demo clinician sign-off · <strong className="text-ink-950">{doc?.name}</strong></span>
          </div>
        </Card>
      </div>
    );
  }

  // ── 3. Report / Document Detail Page ──
  if (section === 'reports') {
    const doc = patient?.documents.find((d) => d.id === itemId);
    if (!doc) {
      return (
        <EmptyState
          title="Document not found"
          description="This report could not be located in your records."
          action={backLink('/portal/reports', 'Back to Reports & Docs')}
        />
      );
    }

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 no-print">
          {backLink('/portal/reports', 'Back to Reports & Docs')}
          <Button variant="primary" leftIcon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
            Print Summary
          </Button>
        </div>

        <Card padding="lg" className="space-y-4 max-w-3xl print-card">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-mint-100 text-mint-700">
              <FolderOpen className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="mint">{doc.category}</Badge>
                <span className="text-xs text-text-muted">{doc.fileSize}</span>
              </div>
              <h1 className="font-display text-2xl font-bold text-ink-950">{doc.title}</h1>
              <p className="text-xs text-text-secondary">
                Shared on {formatDate(doc.uploadedAt)} by <strong>{doc.uploadedBy}</strong>
              </p>
            </div>
          </div>

          <div className="rounded-2xl bg-bg-primary p-5 border border-border-subtle space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Clinical Observation / Notes
            </div>
            <p className="text-sm text-ink-900 leading-relaxed">
              {doc.notes ?? 'No additional observation notes were attached to this document.'}
            </p>
          </div>

          <div className="rounded-xl bg-mint-50 border border-mint-200/70 px-4 py-3 text-xs text-ink-900">
            Metadata-only record in this frontend demo. File bytes and download storage require backend integration.
          </div>
        </Card>
      </div>
    );
  }

  // ── 4. Invoice / Receipt Detail Page ──
  if (section === 'billing') {
    const inv = invoices.find((i) => i.id === itemId && i.patientId === ownPatientId);
    if (!inv) {
      return (
        <EmptyState
          title="Invoice not found"
          description="This billing record could not be located."
          action={backLink('/portal/billing', 'Back to Bills & Receipts')}
        />
      );
    }
    const balance = Math.max(0, inv.totalAmount - inv.paidAmount - inv.refundedAmount);

    const handlePay = (method: 'UPI' | 'Card') => {
      if (balance <= 0) return;
      dispatch(
        recordPayment({
          invoiceId: inv.id,
          actor,
          payment: {
            id: generateId('PAY'),
            amount: balance,
            method,
            paidAt: new Date().toISOString(),
            reference: `DEMO-${method}-${Date.now().toString().slice(-5)}`,
            receivedBy: 'Patient Portal (Demo)',
          },
        })
      );
    };

    return (
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3 no-print">
          {backLink('/portal/billing', 'Back to Bills & Receipts')}
          <Button variant="primary" leftIcon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
            Print Receipt
          </Button>
        </div>

        <Card padding="lg" className="space-y-4 max-w-4xl print-card">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-ink-200 pb-5">
            <div>
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-mint-700">
                <Receipt className="h-3.5 w-3.5" /> Invoice & Receipt
              </div>
              <h1 className="mt-1 font-display text-2xl font-bold text-ink-950">{settings.clinicName}</h1>
              <p className="text-xs text-text-secondary">{settings.address}</p>
              <p className="text-xs text-text-muted">GST: {settings.gstNumber}</p>
            </div>
            <div className="text-right">
              <div className="font-mono text-lg font-bold text-ink-950">{inv.invoiceNumber}</div>
              <div className="mt-1">
                <Badge
                  tone={inv.status === 'Paid' ? 'success' : inv.status === 'Partial' ? 'warning' : 'danger'}
                  dot
                >
                  {inv.status}
                </Badge>
              </div>
              <div className="mt-1 text-xs text-text-muted">{formatDateTime(inv.issuedAt)}</div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border-subtle text-caption font-semibold uppercase tracking-wider text-text-muted">
                <tr>
                  <th className="py-3">Description</th>
                  <th className="py-3">Category</th>
                  <th className="py-3 text-right">Qty</th>
                  <th className="py-3 text-right">Unit Price</th>
                  <th className="py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {inv.items.map((it) => (
                  <tr key={it.id}>
                    <td className="py-3 font-medium text-ink-950">{it.description}</td>
                    <td className="py-3"><Badge tone="neutral">{it.category}</Badge></td>
                    <td className="py-3 text-right text-xs">{it.quantity}</td>
                    <td className="py-3 text-right text-xs">{formatCurrency(it.unitPrice)}</td>
                    <td className="py-3 text-right font-semibold">{formatCurrency(it.quantity * it.unitPrice)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-2xl bg-bg-primary p-4 text-sm">
            <div>
              <div className="text-xs text-text-muted">Total Amount</div>
              <div className="font-display text-xl font-bold text-ink-950">{formatCurrency(inv.totalAmount)}</div>
            </div>
            <div>
              <div className="text-xs text-text-muted">Paid</div>
              <div className="font-display text-xl font-bold text-status-success">{formatCurrency(inv.paidAmount)}</div>
            </div>
            <div>
              <div className="text-xs text-text-muted">Balance Due</div>
              <div className="font-display text-xl font-bold text-ink-950">{formatCurrency(balance)}</div>
            </div>
          </div>

          {inv.payments.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                Payment History
              </div>
              <div className="divide-y divide-border-subtle rounded-2xl border border-border-subtle px-4">
                {inv.payments.map((pay) => (
                  <div key={pay.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
                    <div>
                      <strong className="text-ink-950">{pay.method}</strong> · {pay.reference} ·{' '}
                      <span className="text-text-muted">{formatDateTime(pay.paidAt)}</span>
                    </div>
                    <span className="font-semibold text-status-success">{formatCurrency(pay.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {balance > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-mint-50 border border-mint-200/70 p-4 no-print">
              <div className="text-xs text-ink-900">
                <strong>Demo Balance Settlement:</strong> Simulate paying {formatCurrency(balance)} (no real charge).
              </div>
              <div className="flex gap-2">
                <Button size="sm" variant="mint" onClick={() => handlePay('UPI')}>
                  Pay via UPI (Demo)
                </Button>
                <Button size="sm" variant="primary" onClick={() => handlePay('Card')}>
                  Pay via Card (Demo)
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    );
  }

  return (
    <EmptyState
      title="Detail page not found"
      description="Choose a section from the sidebar to explore your records."
      action={backLink('/portal', 'Back to Patient Portal')}
    />
  );
};
