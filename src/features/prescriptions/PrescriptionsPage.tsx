import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { addDays, format } from 'date-fns';
import { Edit3, FileText, History, Plus, Printer, Pill } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import {
  createPrescription,
  dispensePrescription,
  revisePrescription,
} from '@/features/clinic/clinicSlice';
import { usePermission } from '@/permissions/usePermission';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, Input, Modal, Select, Textarea } from '@/components/common';
import { formatDate, formatDateTime, generateId } from '@/utils/formatters';
import { calculatePrescribedQuantity, type DosingPattern } from '@/utils/medicationMath';
import type { Prescription, PrescriptionItem } from '@/types/domain';

export const PrescriptionsPage: React.FC = () => {
  const { prescriptions, patients, inventory, staff, settings } = useAppSelector((s) => s.clinic);
  const { actor, can } = usePermission();
  const dispatch = useAppDispatch();

  const [searchParams, setSearchParams] = useSearchParams();
  const pinnedPatientId = searchParams.get('patientId');
  const pinnedConsultationId = searchParams.get('consultationId') ?? undefined;
  const pinnedPatient = pinnedPatientId ? patients.find((p) => p.id === pinnedPatientId) : undefined;
  const invalidPinnedPatient = Boolean(pinnedPatientId && !pinnedPatient);
  const [createOpen, setCreateOpen] = useState(Boolean(pinnedPatient));
  const [rxError, setRxError] = useState<string | null>(null);
  const [printRx, setPrintRx] = useState<Prescription | null>(null);
  const [reviseTarget, setReviseTarget] = useState<Prescription | null>(null);
  const [reviseReason, setReviseReason] = useState('');
  const [reviseInstructions, setReviseInstructions] = useState('');

  const [patientId, setPatientId] = useState(pinnedPatient?.id ?? '');

  useEffect(() => {
    if (pinnedPatient) {
      setPatientId(pinnedPatient.id);
      setCreateOpen(true);
    }
  }, [pinnedPatient]);

  const closeCreateModal = () => {
    setCreateOpen(false);
    setRxError(null);
    if (searchParams.has('patientId') || searchParams.has('consultationId')) {
      const next = new URLSearchParams(searchParams);
      next.delete('patientId');
      next.delete('consultationId');
      setSearchParams(next, { replace: true });
    }
  };
  const [diagnosisSummary, setDiagnosisSummary] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [medicineId, setMedicineId] = useState(inventory[0]?.id ?? 'med-1');
  const [pattern, setPattern] = useState<DosingPattern>('OD');
  const [mealInstruction, setMealInstruction] = useState<PrescriptionItem['mealInstruction']>('After Meal');
  const [durationDays, setDurationDays] = useState(5);
  const [route, setRoute] = useState<PrescriptionItem['route']>('Oral');
  const [itemInstructions, setItemInstructions] = useState('');
  const [draftItems, setDraftItems] = useState<PrescriptionItem[]>([]);

  const selectedMed = inventory.find((m) => m.id === medicineId);

  const handleAddDraftItem = () => {
    if (!selectedMed) return;
    const today = format(new Date(), 'yyyy-MM-dd');
    const qty = calculatePrescribedQuantity({
      pattern,
      doseUnitsPerIntake: 1,
      durationDays,
      sosMaxUnits: pattern === 'SOS' ? 10 : undefined,
    });
    setDraftItems((prev) => [
      ...prev,
      {
        id: generateId('rxi'),
        medicineId: selectedMed.id,
        brandName: selectedMed.brandName,
        genericName: selectedMed.genericName,
        strength: selectedMed.strength,
        route,
        dosage: `1 ${selectedMed.unit}`,
        pattern,
        doseUnitsPerIntake: 1,
        mealInstruction,
        durationDays,
        startDate: today,
        endDate: format(addDays(new Date(), durationDays), 'yyyy-MM-dd'),
        totalQuantity: qty,
        instructions: itemInstructions.trim() || undefined,
      },
    ]);
    setItemInstructions('');
  };

  const handleCreateRx = (e: React.FormEvent) => {
    e.preventDefault();
    if (!patientId) {
      setRxError('Please select a patient.');
      return;
    }
    if (!diagnosisSummary.trim()) {
      setRxError('Please enter a diagnosis summary.');
      return;
    }
    if (draftItems.length === 0) {
      setRxError('Add at least one medicine line before signing.');
      return;
    }
    setRxError(null);
    dispatch(
      createPrescription({
        actor,
        prescription: {
          id: generateId('rx').toLowerCase(),
          rxNumber: `RX-2026-0${prescriptions.length + 401}`,
          patientId,
          doctorId: actor.id,
          consultationId: pinnedConsultationId,
          issuedAt: new Date().toISOString(),
          diagnosisSummary: diagnosisSummary.trim(),
          items: draftItems,
          specialInstructions: specialInstructions.trim() || undefined,
          followUpDate: format(addDays(new Date(), 7), 'yyyy-MM-dd'),
          version: 1,
          status: 'Active',
          revisions: [
            {
              version: 1,
              editedAt: new Date().toISOString(),
              editedBy: actor.name,
              reason: 'Initial signed prescription',
              snapshotNote: `${draftItems.length} medicine(s) prescribed.`,
            },
          ],
        },
      })
    );
    setDraftItems([]);
    setDiagnosisSummary('');
    setSpecialInstructions('');
    setCreateOpen(false);
  };

  const handleRevise = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviseTarget || !reviseReason.trim()) return;
    dispatch(
      revisePrescription({
        id: reviseTarget.id,
        reason: reviseReason.trim(),
        specialInstructions: reviseInstructions.trim(),
        actor,
      })
    );
    setReviseTarget(null);
    setReviseReason('');
    setReviseInstructions('');
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Medication Orders"
        title="Prescriptions"
        description="Build prescriptions with automatic quantity calculation, immutable revision history, printable Rx views, and stock-deducting dispensing."
        actions={
          can('prescriptions:write:clinic') && (
            <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>
              Write Prescription
            </Button>
          )
        }
      />

      {invalidPinnedPatient && (
        <div role="alert" className="rounded-2xl border border-status-danger/25 bg-status-danger-bg px-4 py-3 text-xs font-medium text-status-danger">
          Invalid patient ID (<code>{pinnedPatientId}</code>). No patient was selected automatically — choose a patient manually.
        </div>
      )}

      <div className="space-y-4">
        {prescriptions.map((rx) => {
          const pat = patients.find((p) => p.id === rx.patientId);
          const doc = staff.find((s) => s.id === rx.doctorId);
          return (
            <Card key={rx.id} padding="lg" className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-base font-bold text-ink-950">{rx.rxNumber}</span>
                    <Badge tone="dark">v{rx.version}</Badge>
                    <Badge
                      tone={
                        rx.status === 'Dispensed'
                          ? 'success'
                          : rx.status === 'Revised'
                            ? 'info'
                            : 'mint'
                      }
                      dot
                    >
                      {rx.status}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-text-secondary">
                    <strong>{pat?.fullName}</strong> · Prescribed by {doc?.name} ·{' '}
                    {formatDateTime(rx.issuedAt)}
                  </p>
                  <p className="mt-1 text-sm font-medium text-ink-900">{rx.diagnosisSummary}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<Printer className="h-3.5 w-3.5" />}
                    onClick={() => setPrintRx(rx)}
                  >
                    Print View
                  </Button>
                  {can('prescriptions:write:clinic') && (
                    <Button
                      size="sm"
                      variant="secondary"
                      leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                      onClick={() => {
                        setReviseTarget(rx);
                        setReviseInstructions(rx.specialInstructions ?? '');
                      }}
                    >
                      Revise
                    </Button>
                  )}
                  {can('prescriptions:dispense:clinic') && rx.status !== 'Dispensed' && (
                    <Button
                      size="sm"
                      variant="mint"
                      leftIcon={<Pill className="h-3.5 w-3.5" />}
                      onClick={() => dispatch(dispensePrescription({ id: rx.id, actor }))}
                    >
                      Dispense
                    </Button>
                  )}
                </div>
              </div>

              <div className="divide-y divide-border-subtle rounded-2xl border border-border-subtle bg-bg-primary/50 px-4">
                {rx.items.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3 text-sm"
                  >
                    <div>
                      <span className="font-semibold text-ink-950">{item.brandName}</span>{' '}
                      <span className="text-xs text-text-muted">
                        ({item.genericName} · {item.strength})
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-text-secondary">
                      <Badge tone="neutral">{item.pattern}</Badge>
                      <span>{item.mealInstruction}</span>
                      <span>· {item.durationDays} days</span>
                      <span className="font-semibold text-ink-950">· Qty {item.totalQuantity}</span>
                    </div>
                  </div>
                ))}
              </div>

              {rx.specialInstructions && (
                <div className="text-xs text-ink-900 rounded-xl bg-mint-50 border border-mint-200/60 px-3.5 py-2.5">
                  <strong>Instructions:</strong> {rx.specialInstructions}
                </div>
              )}

              {/* Revision History */}
              <div className="flex items-start gap-2 text-xs text-text-muted pt-1">
                <History className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                <div className="space-y-0.5">
                  {rx.revisions.map((rev) => (
                    <div key={rev.version}>
                      <strong className="text-text-secondary">v{rev.version}</strong> · {rev.editedBy} ·{' '}
                      {rev.reason} ({formatDate(rev.editedAt)})
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Create Prescription Modal */}
      <Modal
        open={createOpen}
        onClose={closeCreateModal}
        title="Write New Prescription"
        description="Automatically computes quantities and creates patient medication schedules."
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={closeCreateModal}>Cancel</Button>
            <Button type="submit" form="rx-form" variant="primary">Sign & Issue Rx</Button>
          </>
        }
      >
        <form id="rx-form" onSubmit={handleCreateRx} className="space-y-4">
          {pinnedPatient && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-mint-50 border border-mint-200/80 px-3.5 py-2 text-xs text-ink-950">
              <span>
                Pinned patient: <strong>{pinnedPatient.fullName}</strong> ({pinnedPatient.patientCode})
              </span>
              {pinnedPatient.allergies.length > 0 && (
                <Badge tone="danger">Allergy: {pinnedPatient.allergies.join(', ')}</Badge>
              )}
            </div>
          )}
          {rxError && (
            <div role="alert" className="rounded-xl bg-status-danger-bg px-3 py-2 text-xs font-medium text-status-danger">
              {rxError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Select
              label="Patient"
              value={patientId}
              options={patients.map((p) => ({ value: p.id, label: `${p.fullName} (${p.patientCode})` }))}
              onChange={(e) => setPatientId(e.target.value)}
            />
            <Input
              label="Diagnosis Summary"
              placeholder="e.g. Acute Sinusitis"
              value={diagnosisSummary}
              onChange={(e) => setDiagnosisSummary(e.target.value)}
            />
          </div>

          <div className="rounded-2xl border border-border-subtle bg-bg-primary/60 p-4 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Add Medicine Line
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <Select
                  label="Medicine"
                  value={medicineId}
                  options={inventory.map((m) => ({
                    value: m.id,
                    label: `${m.brandName} (${m.strength})`,
                  }))}
                  onChange={(e) => setMedicineId(e.target.value)}
                />
              </div>
              <Select
                label="Frequency"
                value={pattern}
                options={['OD', 'BD', 'TDS', 'QID', 'SOS', 'QOD', 'WEEKLY'].map((p) => ({
                  value: p,
                  label: p,
                }))}
                onChange={(e) => setPattern(e.target.value as DosingPattern)}
              />
              <Input
                label="Days"
                type="number"
                min={1}
                max={90}
                value={durationDays}
                onChange={(e) => setDurationDays(Number(e.target.value) || 1)}
              />
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Select
                label="Route"
                value={route}
                options={['Oral', 'Inhaled', 'Topical', 'Drops', 'IV', 'IM'].map((r) => ({
                  value: r,
                  label: r,
                }))}
                onChange={(e) => setRoute(e.target.value as PrescriptionItem['route'])}
              />
              <Select
                label="Meal Instruction"
                value={mealInstruction}
                options={['Before Meal', 'After Meal', 'With Meal', 'Empty Stomach', 'Anytime'].map(
                  (m) => ({ value: m, label: m })
                )}
                onChange={(e) =>
                  setMealInstruction(e.target.value as PrescriptionItem['mealInstruction'])
                }
              />
              <Input
                label="Item Note (optional)"
                placeholder="e.g. Take at bedtime"
                value={itemInstructions}
                onChange={(e) => setItemInstructions(e.target.value)}
              />
            </div>
            <div className="flex justify-end">
              <Button variant="mint" size="sm" onClick={handleAddDraftItem}>
                + Add Medicine
              </Button>
            </div>
          </div>

          {draftItems.length > 0 && (
            <div className="divide-y divide-border-subtle rounded-2xl border border-border-subtle px-4">
              {draftItems.map((it) => (
                <div key={it.id} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <strong>{it.brandName}</strong> ({it.route}, {it.pattern}, {it.durationDays}d, {it.mealInstruction})
                    {it.instructions && <div className="text-xs text-text-muted">{it.instructions}</div>}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="mint">Qty {it.totalQuantity}</Badge>
                    <button
                      type="button"
                      onClick={() => setDraftItems((prev) => prev.filter((x) => x.id !== it.id))}
                      className="text-xs font-medium text-status-danger hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          <Textarea
            label="Special Instructions"
            placeholder="Allergy precautions, hydration, warning signs..."
            value={specialInstructions}
            onChange={(e) => setSpecialInstructions(e.target.value)}
          />
        </form>
      </Modal>

      {/* Revise Modal */}
      <Modal
        open={Boolean(reviseTarget)}
        onClose={() => setReviseTarget(null)}
        title={`Revise ${reviseTarget?.rxNumber ?? ''}`}
        description="Creates a new version while preserving the complete prior history."
        footer={
          <>
            <Button variant="ghost" onClick={() => setReviseTarget(null)}>Cancel</Button>
            <Button variant="primary" onClick={handleRevise}>Save Revision</Button>
          </>
        }
      >
        <form onSubmit={handleRevise} className="space-y-4">
          <Input
            label="Reason for Revision"
            placeholder="e.g. Updated bedtime dosing note"
            value={reviseReason}
            onChange={(e) => setReviseReason(e.target.value)}
          />
          <Textarea
            label="Updated Special Instructions"
            value={reviseInstructions}
            onChange={(e) => setReviseInstructions(e.target.value)}
          />
        </form>
      </Modal>

      {/* Printable Prescription Modal */}
      <Modal
        open={Boolean(printRx)}
        onClose={() => setPrintRx(null)}
        title="Printable Prescription Preview"
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setPrintRx(null)}>Close</Button>
            <Button variant="primary" leftIcon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
              Print / Save PDF
            </Button>
          </>
        }
      >
        {printRx && (() => {
          const pat = patients.find((p) => p.id === printRx.patientId);
          const doc = staff.find((s) => s.id === printRx.doctorId);
          return (
            <div className="rounded-2xl border border-border-strong bg-white p-6 space-y-5 print-card">
              <div className="flex items-start justify-between border-b border-ink-200 pb-4">
                <div>
                  <h3 className="font-display text-xl font-bold text-ink-950">{settings.clinicName}</h3>
                  <p className="text-xs text-text-secondary">{settings.address}</p>
                  <p className="text-xs text-text-muted">{settings.phone} · Reg: {settings.registrationNumber}</p>
                </div>
                <div className="text-right">
                  <div className="font-mono text-sm font-bold text-ink-950">{printRx.rxNumber}</div>
                  <div className="text-xs text-text-muted">Version v{printRx.version}</div>
                  <div className="text-xs text-text-muted">{formatDate(printRx.issuedAt)}</div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs bg-bg-primary rounded-xl p-3.5">
                <div><strong>Patient:</strong> {pat?.fullName} ({pat?.patientCode})</div>
                <div><strong>Doctor:</strong> {doc?.name}</div>
                <div className="col-span-2"><strong>Diagnosis:</strong> {printRx.diagnosisSummary}</div>
              </div>
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5" /> Rx Medications
                </div>
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-ink-200 text-text-muted">
                      <th className="py-2">Medicine</th>
                      <th className="py-2">Pattern</th>
                      <th className="py-2">Meal</th>
                      <th className="py-2">Days</th>
                      <th className="py-2 text-right">Qty</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {printRx.items.map((it) => (
                      <tr key={it.id}>
                        <td className="py-2.5">
                          <div className="font-semibold text-ink-950">{it.brandName} ({it.strength})</div>
                          <div className="text-text-muted">{it.genericName} · {it.route}</div>
                          {it.instructions && (
                            <div className="text-caption text-mint-700 mt-0.5">{it.instructions}</div>
                          )}
                        </td>
                        <td className="py-2.5">{it.pattern}</td>
                        <td className="py-2.5">{it.mealInstruction}</td>
                        <td className="py-2.5">{it.durationDays}</td>
                        <td className="py-2.5 text-right font-semibold">{it.totalQuantity}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {printRx.specialInstructions && (
                <div className="text-xs text-ink-900 border-t border-ink-200 pt-3">
                  <strong>Instructions:</strong> {printRx.specialInstructions}
                </div>
              )}
              <div className="flex justify-between pt-6 text-xs text-text-muted">
                <span>Follow-up: {formatDate(printRx.followUpDate)}</span>
                <span className="font-semibold text-ink-950">Demo clinician sign-off · {doc?.name}</span>
              </div>
            </div>
          );
        })()}
      </Modal>
    </div>
  );
};
