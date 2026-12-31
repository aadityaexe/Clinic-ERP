import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { addDays, format } from 'date-fns';
import { AlertTriangle, BookmarkPlus, Edit3, FileText, History, Plus, Printer, RotateCw, Trash2 } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import {
  createPrescription,
  deletePrescriptionTemplate,
  revisePrescription,
  savePrescriptionTemplate,
} from '@/features/clinic/clinicSlice';
import { MEDICINE_CATALOG } from '@/data/seedData';
import { usePermission } from '@/permissions/usePermission';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, Input, Modal, SearchableSelect, Select, Textarea } from '@/components/common';
import { formatDate, formatDateTime, generateId } from '@/utils/formatters';
import { findAllergyMatches } from '@/utils/allergyMatch';
import { calculatePrescribedQuantity, type DosingPattern } from '@/utils/medicationMath';
import type { Prescription, PrescriptionItem, PrescriptionTemplate } from '@/types/domain';

export const PrescriptionsPage: React.FC = () => {
  const { prescriptions, prescriptionTemplates, patients, staff, settings } = useAppSelector(
    (s) => s.clinic
  );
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
  const [medicineId, setMedicineId] = useState(MEDICINE_CATALOG[0]?.id ?? 'med-1');
  const [pattern, setPattern] = useState<DosingPattern>('OD');
  const [mealInstruction, setMealInstruction] = useState<PrescriptionItem['mealInstruction']>('After Meal');
  const [durationDays, setDurationDays] = useState(5);
  const [route, setRoute] = useState<PrescriptionItem['route']>('Oral');
  const [itemInstructions, setItemInstructions] = useState('');
  const [draftItems, setDraftItems] = useState<PrescriptionItem[]>([]);
  const [allergyOverrideReason, setAllergyOverrideReason] = useState('');
  const [templateName, setTemplateName] = useState('');
  const [templateNotice, setTemplateNotice] = useState<string | null>(null);

  const selectedMed = MEDICINE_CATALOG.find((m) => m.id === medicineId);
  const selectedPatient = patients.find((p) => p.id === patientId);
  const allergyMatches = findAllergyMatches(selectedPatient?.allergies ?? [], draftItems);

  const loadTemplateIntoDraft = (tpl: PrescriptionTemplate) => {
    const today = format(new Date(), 'yyyy-MM-dd');
    setDiagnosisSummary(tpl.diagnosisSummary);
    setSpecialInstructions(tpl.specialInstructions ?? '');
    setDraftItems(
      tpl.items.map((it) => ({
        ...it,
        id: generateId('rxi'),
        startDate: today,
        endDate: format(addDays(new Date(), it.durationDays), 'yyyy-MM-dd'),
      }))
    );
    setAllergyOverrideReason('');
    setTemplateNotice(`Loaded template "${tpl.name}" as an editable draft.`);
    setTimeout(() => setTemplateNotice(null), 4000);
  };

  const handleRepeatRxAsDraft = (rx: Prescription) => {
    const today = format(new Date(), 'yyyy-MM-dd');
    setPatientId(rx.patientId);
    setDiagnosisSummary(rx.diagnosisSummary);
    setSpecialInstructions(rx.specialInstructions ?? '');
    setDraftItems(
      rx.items.map((it) => ({
        ...it,
        id: generateId('rxi'),
        startDate: today,
        endDate: format(addDays(new Date(), it.durationDays), 'yyyy-MM-dd'),
      }))
    );
    setAllergyOverrideReason('');
    setRxError(null);
    setCreateOpen(true);
    setTemplateNotice(`Loaded ${rx.rxNumber} as an editable draft — review before signing.`);
    setTimeout(() => setTemplateNotice(null), 5000);
  };

  const handleSaveAsTemplate = () => {
    if (!templateName.trim() || draftItems.length === 0) {
      setRxError('Enter a template name and add at least one medicine line to save a template.');
      return;
    }
    setRxError(null);
    dispatch(
      savePrescriptionTemplate({
        actor,
        template: {
          id: generateId('tpl').toLowerCase(),
          name: templateName.trim(),
          diagnosisSummary: diagnosisSummary.trim() || templateName.trim(),
          specialInstructions: specialInstructions.trim() || undefined,
          createdBy: actor.name,
          createdAt: new Date().toISOString(),
          items: draftItems.map(({ id: _id, startDate: _s, endDate: _e, ...rest }) => rest),
        },
      })
    );
    setTemplateName('');
    setTemplateNotice('Prescription template saved.');
    setTimeout(() => setTemplateNotice(null), 4000);
  };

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
    if (allergyMatches.length > 0 && !allergyOverrideReason.trim()) {
      setRxError('Allergy warning detected (basic text match). Enter an override reason to proceed.');
      return;
    }
    setRxError(null);
    const nowIso = new Date().toISOString();
    dispatch(
      createPrescription({
        actor,
        prescription: {
          id: generateId('rx').toLowerCase(),
          rxNumber: `RX-2026-0${prescriptions.length + 401}`,
          patientId,
          doctorId: actor.id,
          consultationId: pinnedConsultationId,
          issuedAt: nowIso,
          diagnosisSummary: diagnosisSummary.trim(),
          items: draftItems,
          allergyOverrides:
            allergyMatches.length > 0
              ? allergyMatches.map((m) => ({
                  allergen: m.allergen,
                  medicineName: m.medicineName,
                  genericName: m.genericName,
                  reason: allergyOverrideReason.trim(),
                  overriddenBy: actor.name,
                  overriddenAt: nowIso,
                }))
              : undefined,
          specialInstructions: specialInstructions.trim() || undefined,
          followUpDate: format(addDays(new Date(), 7), 'yyyy-MM-dd'),
          version: 1,
          status: 'Active',
          revisions: [
            {
              version: 1,
              editedAt: nowIso,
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
    setAllergyOverrideReason('');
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
        description="Create clinical prescriptions with dosage, frequency, duration, meal instructions, immutable revision history, and printable Rx views."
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
                    <>
                      <Button
                        size="sm"
                        variant="ghost"
                        leftIcon={<RotateCw className="h-3.5 w-3.5" />}
                        onClick={() => handleRepeatRxAsDraft(rx)}
                      >
                        Repeat as Draft
                      </Button>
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
                    </>
                  )}
                </div>
              </div>

              {rx.allergyOverrides && rx.allergyOverrides.length > 0 && (
                <div className="rounded-xl border border-status-warning/30 bg-status-warning-bg/50 px-3.5 py-2 text-xs text-ink-950 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-status-warning">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Allergy Warning Override Recorded (basic text match)
                  </div>
                  {rx.allergyOverrides.map((ov, idx) => (
                    <div key={`${ov.allergen}-${idx}`}>
                      <strong>{ov.medicineName}</strong> matched <em>{ov.allergen}</em> — Reason: {ov.reason} ({ov.overriddenBy})
                    </div>
                  ))}
                </div>
              )}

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
          {templateNotice && (
            <div role="status" className="rounded-xl bg-mint-50 border border-mint-200 px-3 py-2 text-xs font-medium text-mint-700">
              {templateNotice}
            </div>
          )}

          {/* Saved Prescription Templates */}
          {prescriptionTemplates.length > 0 && (
            <div className="rounded-2xl border border-border-subtle bg-bg-primary/50 p-3 space-y-2">
              <div className="text-caption font-semibold uppercase tracking-wider text-text-muted">
                Saved Templates (opens as editable draft)
              </div>
              <div className="flex flex-wrap gap-2">
                {prescriptionTemplates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-white px-2.5 py-1 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => loadTemplateIntoDraft(tpl)}
                      className="font-medium text-ink-950 hover:text-mint-700 cursor-pointer"
                    >
                      {tpl.name}
                    </button>
                    <button
                      type="button"
                      onClick={() => dispatch(deletePrescriptionTemplate({ id: tpl.id, actor }))}
                      className="text-text-muted hover:text-status-danger cursor-pointer"
                      aria-label={`Delete template ${tpl.name}`}
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SearchableSelect
              label="Patient"
              value={patientId}
              searchPlaceholder="Search by patient name, ID, or phone…"
              options={patients.map((p) => ({
                value: p.id,
                label: p.fullName,
                sublabel: p.phone,
                badge: p.patientCode,
                keywords: `${p.phone} ${p.patientCode} ${p.email}`,
              }))}
              onChange={setPatientId}
            />
            <Input
              label="Diagnosis Summary"
              placeholder="e.g. Acute Sinusitis"
              value={diagnosisSummary}
              onChange={(e) => setDiagnosisSummary(e.target.value)}
            />
          </div>

          {selectedPatient && (selectedPatient.allergies.length > 0 || prescriptions.some((r) => r.patientId === selectedPatient.id)) && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                {selectedPatient.allergies.length > 0 && (
                  <Badge tone="danger">Recorded Allergies: {selectedPatient.allergies.join(', ')}</Badge>
                )}
              </div>
              {(() => {
                const latestRx = prescriptions.find((r) => r.patientId === selectedPatient.id);
                if (!latestRx) return null;
                return (
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    leftIcon={<RotateCw className="h-3 w-3" />}
                    onClick={() => handleRepeatRxAsDraft(latestRx)}
                  >
                    Repeat Last Rx ({latestRx.rxNumber})
                  </Button>
                );
              })()}
            </div>
          )}

          <div className="rounded-2xl border border-border-subtle bg-bg-primary/60 p-4 space-y-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Add Medicine Line
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <SearchableSelect
                  label="Medicine"
                  value={medicineId}
                  searchPlaceholder="Search brand or generic name…"
                  options={MEDICINE_CATALOG.map((m) => ({
                    value: m.id,
                    label: `${m.brandName} (${m.strength})`,
                    sublabel: m.genericName,
                    badge: m.category,
                    keywords: `${m.genericName} ${m.strength} ${m.category}`,
                  }))}
                  onChange={setMedicineId}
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

          {allergyMatches.length > 0 && (
            <div role="alert" className="rounded-2xl border border-status-danger/35 bg-status-danger-bg/60 p-4 space-y-2.5">
              <div className="flex items-start gap-2 text-xs text-status-danger">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Allergy Warning — Basic Text Match Only</div>
                  <p className="text-ink-900 mt-0.5">
                    This is a <strong>basic text match</strong> against recorded allergies, <strong>not a full drug-safety or cross-reactivity check</strong>.
                  </p>
                  <ul className="mt-1 list-disc list-inside text-ink-900">
                    {allergyMatches.map((m, idx) => (
                      <li key={`${m.allergen}-${idx}`}>
                        <strong>{m.medicineName}</strong> ({m.genericName}) matches recorded allergy <strong>"{m.allergen}"</strong> ({m.matchedField})
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
              <Input
                label="Clinical Override Reason (required to sign)"
                placeholder="e.g. Patient tolerated previously under supervision / confirmed no true allergy"
                value={allergyOverrideReason}
                onChange={(e) => setAllergyOverrideReason(e.target.value)}
              />
            </div>
          )}

          {draftItems.length > 0 && (
            <div className="flex flex-wrap items-end gap-2 rounded-2xl border border-border-subtle bg-bg-primary/40 p-3">
              <div className="flex-1 min-w-[200px]">
                <Input
                  label="Save draft as template (optional)"
                  placeholder="e.g. Adult URI Standard"
                  value={templateName}
                  onChange={(e) => setTemplateName(e.target.value)}
                />
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                leftIcon={<BookmarkPlus className="h-3.5 w-3.5" />}
                onClick={handleSaveAsTemplate}
              >
                Save Template
              </Button>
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
