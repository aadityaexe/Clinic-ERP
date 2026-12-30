import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Edit3,
  FileText,
  FolderOpen,
  Plus,
  Receipt,
  Stethoscope,
  Pill,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { addPatientDocument, updatePatient } from '@/features/clinic/clinicSlice';
import { usePermission } from '@/permissions/usePermission';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
  Select,
  Tabs,
} from '@/components/common';
import { calculateAge, formatCurrency, formatDate, generateId, getInitials } from '@/utils/formatters';
import { getInvoiceLedgerSummary } from '@/utils/invoiceMath';
import { estimateRefill } from '@/utils/medicationMath';
import type { PatientDocument } from '@/types/domain';

export const PatientDetailPage: React.FC = () => {
  const { id } = useParams();
  const { patients, consultations, prescriptions, medicationSchedules, invoices, staff } =
    useAppSelector((s) => s.clinic);
  const { actor, can } = usePermission();
  const dispatch = useAppDispatch();

  const patient = patients.find((p) => p.id === id);
  const [tab, setTab] = useState('overview');
  const [docModal, setDocModal] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState({
    phone: patient?.phone ?? '',
    email: patient?.email ?? '',
    address: patient?.address ?? '',
    emergencyContact: patient?.emergencyContact ?? '',
    allergies: patient?.allergies.join(', ') ?? '',
    chronicConditions: patient?.chronicConditions.join(', ') ?? '',
    status: (patient?.status ?? 'Active') as 'Active' | 'Follow-up Due' | 'Inactive',
  });
  const [docForm, setDocForm] = useState({
    title: '',
    category: 'Lab Report' as PatientDocument['category'],
    notes: '',
  });

  if (!patient) {
    return (
      <EmptyState
        title="Patient not found"
        description="The requested patient record could not be located."
        action={
          <Link to="/patients">
            <Button variant="primary">Back to patients</Button>
          </Link>
        }
      />
    );
  }

  const patConsults = consultations.filter((c) => c.patientId === patient.id);
  const patRx = prescriptions.filter((r) => r.patientId === patient.id);
  const patMeds = medicationSchedules.filter((m) => m.patientId === patient.id);
  const patInvoices = invoices.filter((i) => i.patientId === patient.id);
  const assignedDoc = staff.find((s) => s.id === patient.assignedDoctorId);

  const handleUploadDoc = (e: React.FormEvent) => {
    e.preventDefault();
    if (!docForm.title.trim()) return;
    dispatch(
      addPatientDocument({
        patientId: patient.id,
        actor,
        document: {
          id: generateId('DOC'),
          title: docForm.title.trim(),
          category: docForm.category,
          uploadedAt: new Date().toISOString().slice(0, 10),
          uploadedBy: actor.name,
          fileSize: '340 KB',
          notes: docForm.notes.trim() || undefined,
        },
      })
    );
    setDocForm({ title: '', category: 'Lab Report', notes: '' });
    setDocModal(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <Link
          to="/patients"
          className="group inline-flex items-center gap-2 rounded-full border border-border-subtle bg-white px-4 py-2 text-xs font-semibold text-ink-900 shadow-2xs transition-all duration-150 hover:border-ink-950/25 hover:bg-ink-50"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-text-secondary transition-transform duration-150 group-hover:-translate-x-0.5 group-hover:text-ink-950" />
          Back to Patients
        </Link>
        <Badge tone={patient.status === 'Active' ? 'mint' : 'warning'} dot>
          {patient.status}
        </Badge>
      </div>

      {/* Hero Summary Card */}
      <Card variant="dark" padding="lg" className="relative overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-20 h-60 w-60 rounded-full bg-mint-300/15 blur-3xl"
        />
        <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <div className="hidden sm:flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-mint-300 font-display text-lg font-extrabold text-ink-950 shadow-sm">
              {getInitials(patient.fullName)}
            </div>
            <div className="space-y-1.5">
              <div className="font-mono text-caption uppercase tracking-[0.18em] text-mint-300">
                {patient.patientCode}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
                {patient.fullName}
              </h1>
              <p className="text-xs sm:text-sm text-white/70">
                {calculateAge(patient.dob)} yrs · {patient.gender} · Blood Group{' '}
                <strong className="text-white">{patient.bloodGroup}</strong> · Physician:{' '}
                <strong className="text-white">{assignedDoc?.name ?? 'Unassigned'}</strong>
              </p>
              {patient.allergies.length > 0 && (
                <div className="inline-flex items-center gap-1.5 rounded-full bg-red-500/20 border border-red-400/30 px-2.5 py-0.5 text-caption font-medium text-red-100">
                  <AlertTriangle className="h-3 w-3" /> Allergy Alert:{' '}
                  {patient.allergies.join(', ')}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {can('consultations:write:clinic') && (
              <Link to={`/consultations?patientId=${patient.id}`}>
                <Button variant="mint" size="sm" leftIcon={<Stethoscope className="h-4 w-4" />}>
                  New Consultation
                </Button>
              </Link>
            )}
            {can('prescriptions:write:clinic') && (
              <Link to={`/prescriptions?patientId=${patient.id}`}>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-white/20 bg-white/10 text-white hover:bg-white/20"
                  leftIcon={<FileText className="h-4 w-4" />}
                >
                  Write Rx
                </Button>
              </Link>
            )}
            {can('patients:write:clinic') && (
              <Button
                variant="outline"
                size="sm"
                className="border-white/20 bg-white/10 text-white hover:bg-white/20"
                leftIcon={<Edit3 className="h-4 w-4" />}
                onClick={() => {
                  setEditForm({
                    phone: patient.phone,
                    email: patient.email,
                    address: patient.address,
                    emergencyContact: patient.emergencyContact,
                    allergies: patient.allergies.join(', '),
                    chronicConditions: patient.chronicConditions.join(', '),
                    status: patient.status,
                  });
                  setEditOpen(true);
                }}
              >
                Edit Profile
              </Button>
            )}
            <Button
              variant="outline"
              size="sm"
              className="border-white/20 bg-white/10 text-white hover:bg-white/20"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setDocModal(true)}
            >
              Add Document
            </Button>
          </div>
        </div>
      </Card>

      {/* F03: Filter chart tabs by granular resource permissions */}
      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'overview', label: 'Overview' },
          ...(can('consultations:read:clinic')
            ? [{ id: 'consultations', label: 'Visits & EMR', count: patConsults.length }]
            : []),
          ...(can('prescriptions:read:clinic')
            ? [{ id: 'prescriptions', label: 'Prescriptions', count: patRx.length }]
            : []),
          ...(can('medications:read:clinic')
            ? [{ id: 'medications', label: 'Medications', count: patMeds.length }]
            : []),
          ...(can('billing:read:clinic')
            ? [{ id: 'billing', label: 'Billing', count: patInvoices.length }]
            : []),
          { id: 'documents', label: 'Documents', count: patient.documents.length },
        ]}
      />

      {tab === 'overview' && (() => {
        const latestConsult = patConsults[0];
        const pendingDues = patInvoices.reduce(
          (sum, inv) => sum + getInvoiceLedgerSummary(inv).balanceDue,
          0
        );
        return (
          <div className="space-y-4">
            {/* Clickable Chart Summary Strip */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {can('consultations:read:clinic') && (
                <button
                  type="button"
                  onClick={() => setTab('consultations')}
                  className="rounded-2xl border border-border-subtle bg-white p-3.5 text-left shadow-[var(--shadow-card)] hover:border-ink-950/25 transition-colors cursor-pointer"
                >
                  <div className="text-caption font-semibold uppercase tracking-wider text-text-muted">Visits & EMR</div>
                  <div className="mt-1 font-display text-2xl font-bold text-ink-950">{patConsults.length}</div>
                  <div className="text-caption text-mint-700 font-medium">Open history →</div>
                </button>
              )}
              {can('prescriptions:read:clinic') && (
                <button
                  type="button"
                  onClick={() => setTab('prescriptions')}
                  className="rounded-2xl border border-border-subtle bg-white p-3.5 text-left shadow-[var(--shadow-card)] hover:border-ink-950/25 transition-colors cursor-pointer"
                >
                  <div className="text-caption font-semibold uppercase tracking-wider text-text-muted">Prescriptions</div>
                  <div className="mt-1 font-display text-2xl font-bold text-ink-950">{patRx.length}</div>
                  <div className="text-caption text-mint-700 font-medium">View orders →</div>
                </button>
              )}
              {can('billing:read:clinic') && (
                <button
                  type="button"
                  onClick={() => setTab('billing')}
                  className="rounded-2xl border border-border-subtle bg-white p-3.5 text-left shadow-[var(--shadow-card)] hover:border-ink-950/25 transition-colors cursor-pointer"
                >
                  <div className="text-caption font-semibold uppercase tracking-wider text-text-muted">Pending Dues</div>
                  <div className="mt-1 font-display text-2xl font-bold text-ink-950">{formatCurrency(pendingDues)}</div>
                  <div className="text-caption text-mint-700 font-medium">{patInvoices.length} invoice(s) →</div>
                </button>
              )}
              <button
                type="button"
                onClick={() => setTab('documents')}
                className="rounded-2xl border border-border-subtle bg-white p-3.5 text-left shadow-[var(--shadow-card)] hover:border-ink-950/25 transition-colors cursor-pointer"
              >
                <div className="text-caption font-semibold uppercase tracking-wider text-text-muted">Documents</div>
                <div className="mt-1 font-display text-2xl font-bold text-ink-950">{patient.documents.length}</div>
                <div className="text-caption text-mint-700 font-medium">Reports & files →</div>
              </button>
            </div>

            {/* Latest Recorded Vitals */}
            {latestConsult && can('consultations:read:clinic') && (
              <Card padding="md" className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-sm font-bold text-ink-950">Latest Recorded Vitals</h2>
                  <span className="text-caption text-text-muted">
                    From {formatDate(latestConsult.date)} · {latestConsult.diagnosis}
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 text-xs">
                  <div className="rounded-xl bg-bg-primary p-2.5">
                    <div className="text-text-muted">Blood Pressure</div>
                    <div className="mt-0.5 font-display text-sm font-bold text-ink-950">{latestConsult.vitals.bloodPressure ?? 'Not recorded'}</div>
                  </div>
                  <div className="rounded-xl bg-bg-primary p-2.5">
                    <div className="text-text-muted">Heart Rate</div>
                    <div className="mt-0.5 font-display text-sm font-bold text-ink-950">{latestConsult.vitals.heartRate !== undefined ? `${latestConsult.vitals.heartRate} bpm` : 'Not recorded'}</div>
                  </div>
                  <div className="rounded-xl bg-bg-primary p-2.5">
                    <div className="text-text-muted">Temperature</div>
                    <div className="mt-0.5 font-display text-sm font-bold text-ink-950">{latestConsult.vitals.temperatureF !== undefined ? `${latestConsult.vitals.temperatureF} °F` : 'Not recorded'}</div>
                  </div>
                  <div className="rounded-xl bg-bg-primary p-2.5">
                    <div className="text-text-muted">SpO2</div>
                    <div className="mt-0.5 font-display text-sm font-bold text-ink-950">{latestConsult.vitals.spO2 !== undefined ? `${latestConsult.vitals.spO2}%` : 'Not recorded'}</div>
                  </div>
                  <div className="rounded-xl bg-bg-primary p-2.5">
                    <div className="text-text-muted">Weight</div>
                    <div className="mt-0.5 font-display text-sm font-bold text-ink-950">{latestConsult.vitals.weightKg !== undefined ? `${latestConsult.vitals.weightKg} kg` : 'Not recorded'}</div>
                  </div>
                </div>
              </Card>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Card padding="lg" className="space-y-4">
                <h2 className="font-display text-lg font-bold text-ink-950">Demographics & Contact</h2>
                <dl className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <dt className="text-xs text-text-muted">Phone</dt>
                    <dd className="mt-0.5 font-medium text-ink-950">{patient.phone}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-text-muted">Email</dt>
                    <dd className="mt-0.5 font-medium text-ink-950 break-all">{patient.email || '—'}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-text-muted">Address</dt>
                    <dd className="mt-0.5 font-medium text-ink-950">{patient.address}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-text-muted">Emergency Contact</dt>
                    <dd className="mt-0.5 font-medium text-ink-950">{patient.emergencyContact}</dd>
                  </div>
                </dl>
              </Card>

              <Card padding="lg" className="space-y-4">
                <h2 className="font-display text-lg font-bold text-ink-950">Clinical Profile</h2>
                <div className="space-y-3 text-sm">
                  <div>
                    <div className="text-xs text-text-muted mb-1">Allergies</div>
                    <div className="flex flex-wrap gap-1.5">
                      {patient.allergies.length > 0 ? (
                        patient.allergies.map((a) => (
                          <Badge key={a} tone="danger">
                            {a}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-text-secondary">No known allergies</span>
                      )}
                    </div>
                  </div>
                  <div>
                    <div className="text-xs text-text-muted mb-1">Chronic Conditions</div>
                    <div className="flex flex-wrap gap-1.5">
                      {patient.chronicConditions.length > 0 ? (
                        patient.chronicConditions.map((c) => (
                          <Badge key={c} tone="info">
                            {c}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-text-secondary">None recorded</span>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border-subtle">
                    <div>
                      <div className="text-xs text-text-muted">Registered</div>
                      <div className="font-medium text-ink-950">{formatDate(patient.registeredAt)}</div>
                    </div>
                    <div>
                      <div className="text-xs text-text-muted">Last Visit</div>
                      <div className="font-medium text-ink-950">{formatDate(patient.lastVisitAt)}</div>
                    </div>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        );
      })()}

      {tab === 'consultations' && can('consultations:read:clinic') && (
        <div className="space-y-4">
          {patConsults.length === 0 ? (
            <EmptyState title="No consultations yet" description="Signed clinical notes will appear here." />
          ) : (
            patConsults.map((c) => (
              <Card key={c.id} padding="lg" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-ink-950">{c.diagnosis}</h3>
                    <p className="text-xs text-text-secondary">{formatDate(c.date)} · {c.chiefComplaint}</p>
                  </div>
                  <Badge tone="mint">{c.signed ? 'Signed EMR' : 'Draft'}</Badge>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 rounded-2xl bg-bg-primary p-3 text-xs">
                  <div><span className="text-text-muted">BP:</span> <strong>{c.vitals.bloodPressure}</strong></div>
                  <div><span className="text-text-muted">HR:</span> <strong>{c.vitals.heartRate} bpm</strong></div>
                  <div><span className="text-text-muted">Temp:</span> <strong>{c.vitals.temperatureF}°F</strong></div>
                  <div><span className="text-text-muted">SpO2:</span> <strong>{c.vitals.spO2}%</strong></div>
                  <div><span className="text-text-muted">Weight:</span> <strong>{c.vitals.weightKg} kg</strong></div>
                </div>
                <p className="text-sm text-text-secondary leading-relaxed">{c.examinationNotes}</p>
                <div className="text-xs text-ink-900 bg-mint-50 rounded-xl px-3.5 py-2.5 border border-mint-200/70">
                  <strong>Plan:</strong> {c.treatmentPlan}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'prescriptions' && (
        <div className="space-y-4">
          {patRx.length === 0 ? (
            <EmptyState title="No prescriptions yet" description="Issued prescriptions appear here." />
          ) : (
            patRx.map((rx) => (
              <Card key={rx.id} padding="lg" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-ink-950">{rx.rxNumber}</span>
                      <Badge tone="dark">v{rx.version}</Badge>
                      <Badge tone={rx.status === 'Dispensed' ? 'success' : 'mint'}>{rx.status}</Badge>
                    </div>
                    <p className="text-xs text-text-secondary mt-1">{rx.diagnosisSummary} · {formatDate(rx.issuedAt)}</p>
                  </div>
                </div>
                <div className="divide-y divide-border-subtle">
                  {rx.items.map((item) => (
                    <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                      <div>
                        <span className="font-semibold text-ink-950">{item.brandName}</span>{' '}
                        <span className="text-xs text-text-muted">({item.genericName} · {item.strength})</span>
                      </div>
                      <div className="text-xs text-text-secondary">
                        {item.dosage} · {item.pattern} · {item.mealInstruction} · {item.durationDays} days
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'medications' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {patMeds.length === 0 ? (
            <EmptyState title="No active schedules" description="Medication plans generated from prescriptions appear here." />
          ) : (
            patMeds.map((m) => {
              const est = estimateRefill({
                pattern: m.pattern,
                doseUnitsPerIntake: m.doseUnitsPerIntake,
                actualRemainingUnits: m.actualRemainingUnits,
                startDateIso: m.startDate,
                durationDays: m.durationDays,
              });
              return (
                <Card key={m.id} padding="md" className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-mint-100 text-mint-700">
                        <Pill className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="font-semibold text-sm text-ink-950">{m.medicineName}</div>
                        <div className="text-xs text-text-muted">{m.strength} · {m.pattern} · {m.mealInstruction}</div>
                      </div>
                    </div>
                    <Badge tone={est.needsRefillReview ? 'warning' : 'mint'}>
                      {m.actualRemainingUnits} left
                    </Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-2 rounded-xl bg-bg-primary p-3 text-xs">
                    <div>
                      <div className="text-text-muted">Course Left</div>
                      <div className="font-semibold">{est.daysLeftInCourse}d</div>
                    </div>
                    <div>
                      <div className="text-text-muted">Supply Left</div>
                      <div className="font-semibold">
                        {est.expectedDepletionDays !== null ? `${est.expectedDepletionDays}d` : 'SOS'}
                      </div>
                    </div>
                    <div>
                      <div className="text-text-muted">Prescribed</div>
                      <div className="font-semibold">{m.prescribedTotalUnits} units</div>
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      )}

      {tab === 'billing' && can('billing:read:clinic') && (
        <div className="space-y-3">
          {patInvoices.length === 0 ? (
            <EmptyState icon={<Receipt className="h-5 w-5" />} title="No invoices" description="Patient billing history will appear here." />
          ) : (
            patInvoices.map((inv) => (
              <Card key={inv.id} padding="md" className="flex items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-ink-950">{inv.invoiceNumber}</span>
                    <Badge tone={inv.status === 'Paid' ? 'success' : inv.status === 'Partial' ? 'warning' : 'danger'}>
                      {inv.status}
                    </Badge>
                  </div>
                  <div className="text-xs text-text-secondary mt-1">{formatDate(inv.issuedAt)}</div>
                </div>
                <div className="text-right">
                  <div className="font-display font-bold text-ink-950">{formatCurrency(inv.totalAmount)}</div>
                  <div className="text-xs text-text-muted">Paid {formatCurrency(inv.paidAmount)}</div>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'documents' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {patient.documents.length === 0 ? (
            <div className="sm:col-span-2 lg:col-span-3">
              <EmptyState
                icon={<FolderOpen className="h-5 w-5" />}
                title="No documents uploaded"
                description="Store lab reports, imaging summaries, and discharge documents."
                action={<Button onClick={() => setDocModal(true)}>Upload Document Metadata</Button>}
              />
            </div>
          ) : (
            patient.documents.map((doc) => (
              <Card key={doc.id} padding="md" className="space-y-2">
                <div className="flex items-center justify-between">
                  <Badge tone="neutral">{doc.category}</Badge>
                  <span className="text-caption text-text-muted">{doc.fileSize}</span>
                </div>
                <div className="font-semibold text-sm text-ink-950">{doc.title}</div>
                {doc.notes && <p className="text-xs text-text-secondary">{doc.notes}</p>}
                <div className="pt-2 text-caption text-text-muted border-t border-border-subtle">
                  {formatDate(doc.uploadedAt)} · By {doc.uploadedBy}
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      <Modal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        title={`Edit Patient Profile · ${patient.fullName}`}
        description="Updates are audited under the current staff account."
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditOpen(false)}>Cancel</Button>
            <Button type="submit" form="edit-patient-form" variant="primary">Save Profile</Button>
          </>
        }
      >
        <form
          id="edit-patient-form"
          onSubmit={(e) => {
            e.preventDefault();
            dispatch(
              updatePatient({
                id: patient.id,
                actor,
                patch: {
                  phone: editForm.phone.trim(),
                  email: editForm.email.trim(),
                  address: editForm.address.trim(),
                  emergencyContact: editForm.emergencyContact.trim(),
                  allergies: editForm.allergies.split(',').map((s) => s.trim()).filter(Boolean),
                  chronicConditions: editForm.chronicConditions.split(',').map((s) => s.trim()).filter(Boolean),
                  status: editForm.status,
                },
              })
            );
            setEditOpen(false);
          }}
          className="grid grid-cols-1 gap-3.5 sm:grid-cols-2"
        >
          <Input label="Phone" value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} />
          <Input label="Email" type="email" value={editForm.email} onChange={(e) => setEditForm({ ...editForm, email: e.target.value })} />
          <div className="sm:col-span-2">
            <Input label="Address" value={editForm.address} onChange={(e) => setEditForm({ ...editForm, address: e.target.value })} />
          </div>
          <Input label="Emergency Contact" value={editForm.emergencyContact} onChange={(e) => setEditForm({ ...editForm, emergencyContact: e.target.value })} />
          <Select
            label="Status"
            value={editForm.status}
            options={['Active', 'Follow-up Due', 'Inactive'].map((s) => ({ value: s, label: s }))}
            onChange={(e) => setEditForm({ ...editForm, status: e.target.value as 'Active' | 'Follow-up Due' | 'Inactive' })}
          />
          <Input label="Allergies (comma separated)" value={editForm.allergies} onChange={(e) => setEditForm({ ...editForm, allergies: e.target.value })} />
          <Input label="Chronic Conditions (comma separated)" value={editForm.chronicConditions} onChange={(e) => setEditForm({ ...editForm, chronicConditions: e.target.value })} />
        </form>
      </Modal>

      <Modal
        open={docModal}
        onClose={() => setDocModal(false)}
        title="Add Patient Document"
        description="Metadata-only document entry for the frontend demo build."
        footer={
          <>
            <Button variant="ghost" onClick={() => setDocModal(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleUploadDoc}>
              Save Document
            </Button>
          </>
        }
      >
        <form onSubmit={handleUploadDoc} className="space-y-4">
          <Input
            label="Document Title"
            placeholder="e.g. HbA1c Report Q4"
            value={docForm.title}
            onChange={(e) => setDocForm({ ...docForm, title: e.target.value })}
          />
          <Select
            label="Category"
            value={docForm.category}
            options={['Lab Report', 'Imaging', 'Discharge Summary', 'ID Proof', 'Prescription PDF'].map(
              (c) => ({ value: c, label: c })
            )}
            onChange={(e) =>
              setDocForm({ ...docForm, category: e.target.value as PatientDocument['category'] })
            }
          />
          <Input
            label="Clinical Note (optional)"
            placeholder="Brief observation"
            value={docForm.notes}
            onChange={(e) => setDocForm({ ...docForm, notes: e.target.value })}
          />
        </form>
      </Modal>
    </div>
  );
};
