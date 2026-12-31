import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, ShieldCheck } from 'lucide-react';
import { format, addDays } from 'date-fns';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { addConsultation } from '@/features/clinic/clinicSlice';
import { usePermission } from '@/permissions/usePermission';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, Input, Modal, SearchableSelect, Select, Textarea } from '@/components/common';
import { formatDate, generateId } from '@/utils/formatters';

export const ConsultationsPage: React.FC = () => {
  const { consultations, patients, staff } = useAppSelector((s) => s.clinic);
  const { actor, can } = usePermission();
  const dispatch = useAppDispatch();

  const [searchParams, setSearchParams] = useSearchParams();
  const pinnedPatientId = searchParams.get('patientId');
  const pinnedPatient = pinnedPatientId ? patients.find((p) => p.id === pinnedPatientId) : undefined;
  const invalidPinnedPatient = Boolean(pinnedPatientId && !pinnedPatient);
  const [modalOpen, setModalOpen] = useState(Boolean(pinnedPatient));
  const [formError, setFormError] = useState<string | null>(null);
  // F14: Never fabricate plausible clinical vitals — start all unmeasured fields blank/unknown.
  const [form, setForm] = useState({
    patientId: pinnedPatient?.id ?? '',
    chiefComplaint: '',
    symptoms: '',
    bloodPressure: '',
    heartRate: '',
    temperatureF: '',
    spO2: '',
    weightKg: '',
    heightCm: '',
    examinationNotes: '',
    diagnosis: '',
    treatmentPlan: '',
    investigations: '',
    followUpDate: format(addDays(new Date(), 7), 'yyyy-MM-dd'),
  });

  // F15: Keep encounter patient context pinned when arriving via ?patientId=...
  useEffect(() => {
    if (pinnedPatient) {
      setForm((prev) => ({ ...prev, patientId: pinnedPatient.id }));
      setModalOpen(true);
    }
  }, [pinnedPatient]);

  const closeConsultModal = () => {
    setModalOpen(false);
    setFormError(null);
    if (searchParams.has('patientId')) {
      const next = new URLSearchParams(searchParams);
      next.delete('patientId');
      setSearchParams(next, { replace: true });
    }
  };

  const parseOptionalNumber = (raw: string): number | undefined => {
    const trimmed = raw.trim();
    if (!trimmed) return undefined;
    const num = Number(trimmed);
    return Number.isFinite(num) && num > 0 ? num : undefined;
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.patientId) {
      setFormError('Please select a patient.');
      return;
    }
    if (!form.chiefComplaint.trim()) {
      setFormError('Chief complaint is required.');
      return;
    }
    if (!form.diagnosis.trim()) {
      setFormError('Primary diagnosis is required before signing.');
      return;
    }
    setFormError(null);
    dispatch(
      addConsultation({
        actor,
        consultation: {
          id: generateId('con').toLowerCase(),
          patientId: form.patientId,
          doctorId: actor.id,
          date: format(new Date(), 'yyyy-MM-dd'),
          symptoms: form.symptoms.split(',').map((s) => s.trim()).filter(Boolean),
          chiefComplaint: form.chiefComplaint.trim(),
          vitals: {
            bloodPressure: form.bloodPressure.trim() || undefined,
            heartRate: parseOptionalNumber(form.heartRate),
            temperatureF: parseOptionalNumber(form.temperatureF),
            spO2: parseOptionalNumber(form.spO2),
            weightKg: parseOptionalNumber(form.weightKg),
            heightCm: parseOptionalNumber(form.heightCm),
            measuredAt: new Date().toISOString(),
            recordedBy: actor.name,
          },
          examinationNotes: form.examinationNotes.trim(),
          diagnosis: form.diagnosis.trim(),
          treatmentPlan: form.treatmentPlan.trim(),
          investigations: form.investigations.split(',').map((s) => s.trim()).filter(Boolean),
          followUpDate: form.followUpDate || undefined,
          signed: true,
          signedAt: new Date().toISOString(),
        },
      })
    );
    setModalOpen(false);
    setForm({
      ...form,
      chiefComplaint: '',
      symptoms: '',
      bloodPressure: '',
      heartRate: '',
      temperatureF: '',
      spO2: '',
      weightKg: '',
      heightCm: '',
      examinationNotes: '',
      diagnosis: '',
      treatmentPlan: '',
      investigations: '',
    });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="EMR Records"
        title="Consultations"
        description="Structured vitals, examination notes, diagnoses, treatment plans, and signed electronic medical records."
        actions={
          can('consultations:write:clinic') && (
            <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setModalOpen(true)}>
              New Consultation
            </Button>
          )
        }
      />

      {invalidPinnedPatient && (
        <div role="alert" className="rounded-2xl border border-status-danger/25 bg-status-danger-bg px-4 py-3 text-xs font-medium text-status-danger">
          Invalid patient ID (<code>{pinnedPatientId}</code>). No patient was selected automatically — choose a patient manually or return to the registry.
        </div>
      )}

      <div className="space-y-4">
        {consultations.map((c) => {
          const pat = patients.find((p) => p.id === c.patientId);
          const doc = staff.find((s) => s.id === c.doctorId);
          return (
            <Card key={c.id} padding="lg" className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-display text-lg font-bold text-ink-950">{c.diagnosis}</h3>
                    <Badge tone="mint" dot>
                      <ShieldCheck className="h-3 w-3" /> Signed EMR
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-text-secondary">
                    <strong>{pat?.fullName}</strong> · {doc?.name} · {formatDate(c.date)}
                  </p>
                </div>
                {c.followUpDate && (
                  <Badge tone="info">Follow-up: {formatDate(c.followUpDate)}</Badge>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 rounded-2xl bg-bg-primary p-3.5 text-xs">
                <div><span className="text-text-muted">BP</span><div className="font-semibold text-ink-950 mt-0.5">{c.vitals.bloodPressure ?? 'Not recorded'}</div></div>
                <div><span className="text-text-muted">Pulse</span><div className="font-semibold text-ink-950 mt-0.5">{c.vitals.heartRate !== undefined ? `${c.vitals.heartRate} bpm` : 'Not recorded'}</div></div>
                <div><span className="text-text-muted">Temp</span><div className="font-semibold text-ink-950 mt-0.5">{c.vitals.temperatureF !== undefined ? `${c.vitals.temperatureF} °F` : 'Not recorded'}</div></div>
                <div><span className="text-text-muted">SpO2</span><div className="font-semibold text-ink-950 mt-0.5">{c.vitals.spO2 !== undefined ? `${c.vitals.spO2}%` : 'Not recorded'}</div></div>
                <div><span className="text-text-muted">Weight</span><div className="font-semibold text-ink-950 mt-0.5">{c.vitals.weightKg !== undefined ? `${c.vitals.weightKg} kg` : 'Not recorded'}</div></div>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-sm">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-1">
                    Chief Complaint & Symptoms
                  </div>
                  <p className="text-text-secondary">{c.chiefComplaint}</p>
                  {c.symptoms.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {c.symptoms.map((s) => (
                        <Badge key={s} tone="neutral">{s}</Badge>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-text-muted mb-1">
                    Treatment Plan
                  </div>
                  <p className="text-text-secondary">{c.treatmentPlan}</p>
                </div>
              </div>

              <div className="rounded-xl bg-mint-50/70 border border-mint-200/70 px-4 py-3 text-xs text-ink-900">
                <strong>Examination Notes:</strong> {c.examinationNotes}
              </div>
            </Card>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onClose={closeConsultModal}
        title="Record & Sign Consultation"
        description="Creates an immutable signed EMR entry linked to the patient's chart."
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={closeConsultModal}>Cancel</Button>
            <Button type="submit" form="consultation-form" variant="primary">Sign & Save EMR</Button>
          </>
        }
      >
        <form id="consultation-form" onSubmit={handleSave} className="space-y-4">
          {pinnedPatient && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-mint-50 border border-mint-200/80 px-3.5 py-2 text-xs text-ink-950">
              <span>
                Pinned encounter: <strong>{pinnedPatient.fullName}</strong> ({pinnedPatient.patientCode})
              </span>
              {pinnedPatient.allergies.length > 0 && (
                <Badge tone="danger">Allergy: {pinnedPatient.allergies.join(', ')}</Badge>
              )}
            </div>
          )}
          {formError && (
            <div role="alert" className="rounded-xl bg-status-danger-bg px-3 py-2 text-xs font-medium text-status-danger">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <SearchableSelect
              label="Patient"
              value={form.patientId}
              searchPlaceholder="Search by patient name, ID, or phone…"
              options={patients.map((p) => ({
                value: p.id,
                label: p.fullName,
                sublabel: p.phone,
                badge: p.patientCode,
                keywords: `${p.phone} ${p.patientCode} ${p.email}`,
              }))}
              onChange={(val) => setForm({ ...form, patientId: val })}
            />
            <Input
              label="Follow-up Date"
              type="date"
              value={form.followUpDate}
              onChange={(e) => setForm({ ...form, followUpDate: e.target.value })}
            />
          </div>
          <Input
            label="Chief Complaint"
            placeholder="Primary reason for consultation"
            value={form.chiefComplaint}
            onChange={(e) => setForm({ ...form, chiefComplaint: e.target.value })}
          />
          <Input
            label="Symptoms (comma separated)"
            placeholder="Fever, cough, fatigue"
            value={form.symptoms}
            onChange={(e) => setForm({ ...form, symptoms: e.target.value })}
          />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <Input label="BP" value={form.bloodPressure} onChange={(e) => setForm({ ...form, bloodPressure: e.target.value })} />
            <Input label="HR (bpm)" value={form.heartRate} onChange={(e) => setForm({ ...form, heartRate: e.target.value })} />
            <Input label="Temp (°F)" value={form.temperatureF} onChange={(e) => setForm({ ...form, temperatureF: e.target.value })} />
            <Input label="SpO2 (%)" value={form.spO2} onChange={(e) => setForm({ ...form, spO2: e.target.value })} />
            <Input label="Weight (kg)" value={form.weightKg} onChange={(e) => setForm({ ...form, weightKg: e.target.value })} />
          </div>
          <Input
            label="Primary Diagnosis"
            placeholder="e.g. Acute Bronchitis"
            value={form.diagnosis}
            onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
          />
          <Textarea
            label="Examination Notes"
            value={form.examinationNotes}
            onChange={(e) => setForm({ ...form, examinationNotes: e.target.value })}
          />
          <Textarea
            label="Treatment Plan"
            value={form.treatmentPlan}
            onChange={(e) => setForm({ ...form, treatmentPlan: e.target.value })}
          />
          <Input
            label="Investigations (comma separated)"
            placeholder="CBC, Chest X-Ray"
            value={form.investigations}
            onChange={(e) => setForm({ ...form, investigations: e.target.value })}
          />
        </form>
      </Modal>
    </div>
  );
};
