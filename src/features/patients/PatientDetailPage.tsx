import React, { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Download,
  Edit3,
  Eye,
  FileText,
  FolderOpen,
  Plus,
  Printer,
  Receipt,
  ShieldCheck,
  Stethoscope,
  Pill,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import {
  addPatientDocument,
  recordConsent,
  reviewDataRightsRequest,
  submitDataRightsRequest,
  updatePatient,
  withdrawConsent,
} from '@/features/clinic/clinicSlice';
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
import { calculateAge, formatCurrency, formatDate, formatDateTime, generateId, getInitials } from '@/utils/formatters';
import { calculateInvoiceTotals, getInvoiceLedgerSummary } from '@/utils/invoiceMath';
import { estimateRefill } from '@/utils/medicationMath';
import type {
  ConsentRecord,
  Consultation,
  DataRightsRequest,
  Invoice,
  PatientDocument,
  Prescription,
} from '@/types/domain';

export const PatientDetailPage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    patients,
    consultations,
    prescriptions,
    medicationSchedules,
    invoices,
    consents,
    dataRightsRequests,
    staff,
    settings,
  } = useAppSelector((s) => s.clinic);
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
  const [consentModal, setConsentModal] = useState(false);
  const [consentForm, setConsentForm] = useState({
    purpose: 'Outpatient clinical care & EHR storage',
    noticeVersion: 'v1.0',
    isMinor: false,
    guardianName: '',
    guardianRelation: 'Parent',
  });
  const [withdrawTarget, setWithdrawTarget] = useState<ConsentRecord | null>(null);
  const [withdrawReason, setWithdrawReason] = useState('');
  const [rightsModal, setRightsModal] = useState(false);
  const [rightsForm, setRightsForm] = useState({
    type: 'Correction' as DataRightsRequest['type'],
    details: '',
  });
  const [reviewTarget, setReviewTarget] = useState<DataRightsRequest | null>(null);
  const [reviewStatus, setReviewStatus] = useState<DataRightsRequest['status']>('Approved');
  const [reviewNote, setReviewNote] = useState('');
  const [viewDoc, setViewDoc] = useState<PatientDocument | null>(null);
  const [viewConsult, setViewConsult] = useState<Consultation | null>(null);
  const [viewRx, setViewRx] = useState<Prescription | null>(null);
  const [viewInvoice, setViewInvoice] = useState<Invoice | null>(null);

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
  const patConsents = consents.filter((c) => c.patientId === patient.id);
  const patRights = dataRightsRequests.filter((r) => r.patientId === patient.id);
  const assignedDoc = staff.find((s) => s.id === patient.assignedDoctorId);

  const handleExportPatientJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      disclaimer: 'Fictional demo clinic export — Nexmool Clinic ERP',
      patient,
      consultations: patConsults,
      prescriptions: patRx,
      medicationSchedules: patMeds,
      invoices: patInvoices,
      consents: patConsents,
      dataRightsRequests: patRights,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${patient.patientCode}-data-export.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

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
        <button
          type="button"
          onClick={() => {
            const historyIdx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
            if (historyIdx > 0) {
              navigate(-1);
            } else {
              navigate('/patients');
            }
          }}
          className="group inline-flex items-center gap-2 rounded-full border border-border-subtle bg-white px-4 py-2 text-xs font-semibold text-ink-900 shadow-2xs transition-all duration-150 hover:border-ink-950/25 hover:bg-ink-50 cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5 text-text-secondary transition-transform duration-150 group-hover:-translate-x-0.5 group-hover:text-ink-950" />
          Back
        </button>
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
          { id: 'privacy', label: 'Consent & Data', count: patConsents.length + patRights.length },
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
              <Card
                key={c.id}
                padding="lg"
                role="button"
                tabIndex={0}
                onClick={() => setViewConsult(c)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setViewConsult(c);
                  }
                }}
                className="space-y-3 cursor-pointer transition-all hover:border-ink-950/30 hover:shadow-md"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-ink-950">{c.diagnosis}</h3>
                    <p className="text-xs text-text-secondary">{formatDate(c.date)} · {c.chiefComplaint}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="mint">{c.signed ? 'Signed EMR' : 'Draft'}</Badge>
                    <span className="inline-flex items-center gap-1 text-caption font-semibold text-mint-700">
                      <Eye className="h-3.5 w-3.5" /> View Report
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 rounded-2xl bg-bg-primary p-3 text-xs">
                  <div><span className="text-text-muted">BP:</span> <strong>{c.vitals.bloodPressure ?? '—'}</strong></div>
                  <div><span className="text-text-muted">HR:</span> <strong>{c.vitals.heartRate !== undefined ? `${c.vitals.heartRate} bpm` : '—'}</strong></div>
                  <div><span className="text-text-muted">Temp:</span> <strong>{c.vitals.temperatureF !== undefined ? `${c.vitals.temperatureF}°F` : '—'}</strong></div>
                  <div><span className="text-text-muted">SpO2:</span> <strong>{c.vitals.spO2 !== undefined ? `${c.vitals.spO2}%` : '—'}</strong></div>
                  <div><span className="text-text-muted">Weight:</span> <strong>{c.vitals.weightKg !== undefined ? `${c.vitals.weightKg} kg` : '—'}</strong></div>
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
              <Card
                key={rx.id}
                padding="lg"
                role="button"
                tabIndex={0}
                onClick={() => setViewRx(rx)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setViewRx(rx);
                  }
                }}
                className="space-y-3 cursor-pointer transition-all hover:border-ink-950/30 hover:shadow-md"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-ink-950">{rx.rxNumber}</span>
                      <Badge tone="dark">v{rx.version}</Badge>
                      <Badge tone={rx.status === 'Dispensed' ? 'success' : 'mint'}>{rx.status}</Badge>
                    </div>
                    <p className="text-xs text-text-secondary mt-1">{rx.diagnosisSummary} · {formatDate(rx.issuedAt)}</p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-caption font-semibold text-mint-700">
                    <Printer className="h-3.5 w-3.5" /> View / Print Rx
                  </span>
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
              <Card
                key={inv.id}
                padding="md"
                role="button"
                tabIndex={0}
                onClick={() => setViewInvoice(inv)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setViewInvoice(inv);
                  }
                }}
                className="flex items-center justify-between cursor-pointer transition-all hover:border-ink-950/30 hover:shadow-md"
              >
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
                  <div className="mt-1 inline-flex items-center gap-1 text-caption font-semibold text-mint-700">
                    <Printer className="h-3 w-3" /> View Receipt
                  </div>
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
              <Card
                key={doc.id}
                padding="md"
                role="button"
                tabIndex={0}
                onClick={() => setViewDoc(doc)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setViewDoc(doc);
                  }
                }}
                className="space-y-2 cursor-pointer transition-all hover:border-ink-950/30 hover:shadow-md"
              >
                <div className="flex items-center justify-between">
                  <Badge tone="neutral">{doc.category}</Badge>
                  <span className="text-caption text-text-muted">{doc.fileSize}</span>
                </div>
                <div className="font-semibold text-sm text-ink-950">{doc.title}</div>
                {doc.notes && <p className="text-xs text-text-secondary">{doc.notes}</p>}
                <div className="flex items-center justify-between pt-2 text-caption text-text-muted border-t border-border-subtle">
                  <span>{formatDate(doc.uploadedAt)} · By {doc.uploadedBy}</span>
                  <span className="inline-flex items-center gap-1 font-semibold text-mint-700">
                    <Eye className="h-3 w-3" /> See Report
                  </span>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {tab === 'privacy' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Consent Records */}
            <Card padding="lg" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-mint-700" />
                  <h2 className="font-display text-base font-bold text-ink-950">Consent Records</h2>
                </div>
                {can('patients:write:clinic') && (
                  <Button size="sm" variant="mint" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={() => setConsentModal(true)}>
                    Record Consent
                  </Button>
                )}
              </div>

              {patConsents.length === 0 ? (
                <p className="text-xs text-text-muted">No consent records yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {patConsents.map((c) => (
                    <div key={c.id} className="rounded-xl border border-border-subtle bg-bg-primary/60 p-3.5 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-ink-950">{c.purpose}</span>
                        <Badge tone={c.status === 'Active' ? 'mint' : 'danger'} dot>{c.status}</Badge>
                      </div>
                      <div className="text-text-muted">
                        Notice {c.noticeVersion} · {formatDateTime(c.grantedAt)} · By {c.grantedBy}
                      </div>
                      {c.guardianName && (
                        <div className="text-text-secondary">
                          Guardian (minor): <strong>{c.guardianName}</strong> ({c.guardianRelation})
                        </div>
                      )}
                      {c.status === 'Withdrawn' && (
                        <div className="text-status-danger">
                          Withdrawn {formatDateTime(c.withdrawnAt)} — {c.withdrawReason}
                        </div>
                      )}
                      {c.status === 'Active' && can('patients:write:clinic') && (
                        <div className="pt-1 flex justify-end">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setWithdrawTarget(c);
                              setWithdrawReason('');
                            }}
                          >
                            Withdraw Consent
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Patient Data Rights */}
            <Card padding="lg" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-ink-950">Data Export & Rights</h2>
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="outline" leftIcon={<Download className="h-3.5 w-3.5" />} onClick={handleExportPatientJson}>
                    Export JSON
                  </Button>
                  <Button size="sm" variant="primary" onClick={() => setRightsModal(true)}>
                    New Request
                  </Button>
                </div>
              </div>
              <p className="text-xs text-text-secondary">
                Deletion requests require admin review and respect clinical record retention rules — no silent hard deletes.
              </p>

              {patRights.length === 0 ? (
                <p className="text-xs text-text-muted">No correction or deletion requests logged.</p>
              ) : (
                <div className="space-y-2.5">
                  {patRights.map((r) => (
                    <div key={r.id} className="rounded-xl border border-border-subtle bg-bg-primary/60 p-3.5 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <Badge tone={r.type === 'Deletion' ? 'warning' : 'info'}>{r.type} Request</Badge>
                        <Badge tone={r.status === 'Approved' || r.status === 'Fulfilled' ? 'success' : r.status === 'Rejected' ? 'danger' : 'neutral'}>
                          {r.status}
                        </Badge>
                      </div>
                      <p className="text-ink-950">{r.details}</p>
                      <div className="text-text-muted">Requested {formatDateTime(r.requestedAt)}</div>
                      {r.reviewedBy && (
                        <div className="text-text-secondary">
                          Reviewed by {r.reviewedBy} ({formatDateTime(r.reviewedAt)}){r.reviewNote ? `: ${r.reviewNote}` : ''}
                        </div>
                      )}
                      {can('staff:write:clinic') && (r.status === 'Pending' || r.status === 'In Review') && (
                        <div className="pt-1 flex justify-end">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setReviewTarget(r);
                              setReviewStatus('In Review');
                              setReviewNote('');
                            }}
                          >
                            Admin Review
                          </Button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Card>
          </div>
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

      {/* Record Consent Modal */}
      <Modal
        open={consentModal}
        onClose={() => setConsentModal(false)}
        title="Record Patient Consent"
        description="Captures purpose, notice version, timestamp, and guardian details for minors."
        footer={
          <>
            <Button variant="ghost" onClick={() => setConsentModal(false)}>Cancel</Button>
            <Button type="submit" form="consent-form" variant="primary">Save Consent</Button>
          </>
        }
      >
        <form
          id="consent-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!consentForm.purpose.trim()) return;
            dispatch(
              recordConsent({
                actor,
                consent: {
                  id: generateId('CNS').toLowerCase(),
                  patientId: patient.id,
                  purpose: consentForm.purpose.trim(),
                  noticeVersion: consentForm.noticeVersion.trim() || 'v1.0',
                  grantedAt: new Date().toISOString(),
                  grantedBy: consentForm.isMinor && consentForm.guardianName.trim()
                    ? consentForm.guardianName.trim()
                    : patient.fullName,
                  guardianName: consentForm.isMinor ? consentForm.guardianName.trim() || undefined : undefined,
                  guardianRelation: consentForm.isMinor ? consentForm.guardianRelation.trim() || undefined : undefined,
                  status: 'Active',
                },
              })
            );
            setConsentModal(false);
          }}
          className="space-y-3.5"
        >
          <Input
            label="Purpose"
            value={consentForm.purpose}
            onChange={(e) => setConsentForm({ ...consentForm, purpose: e.target.value })}
          />
          <Input
            label="Notice Version"
            value={consentForm.noticeVersion}
            onChange={(e) => setConsentForm({ ...consentForm, noticeVersion: e.target.value })}
          />
          <label className="flex items-center gap-2 text-xs font-medium text-ink-950 cursor-pointer">
            <input
              type="checkbox"
              checked={consentForm.isMinor}
              onChange={(e) => setConsentForm({ ...consentForm, isMinor: e.target.checked })}
            />
            Patient is a minor (record guardian consent)
          </label>
          {consentForm.isMinor && (
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Guardian Name"
                value={consentForm.guardianName}
                onChange={(e) => setConsentForm({ ...consentForm, guardianName: e.target.value })}
              />
              <Input
                label="Relationship"
                value={consentForm.guardianRelation}
                onChange={(e) => setConsentForm({ ...consentForm, guardianRelation: e.target.value })}
              />
            </div>
          )}
        </form>
      </Modal>

      {/* Withdraw Consent Modal */}
      <Modal
        open={Boolean(withdrawTarget)}
        onClose={() => setWithdrawTarget(null)}
        title="Withdraw Consent"
        footer={
          <>
            <Button variant="ghost" onClick={() => setWithdrawTarget(null)}>Cancel</Button>
            <Button type="submit" form="withdraw-consent-form" variant="danger">Confirm Withdrawal</Button>
          </>
        }
      >
        <form
          id="withdraw-consent-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!withdrawTarget || !withdrawReason.trim()) return;
            dispatch(withdrawConsent({ id: withdrawTarget.id, reason: withdrawReason.trim(), actor }));
            setWithdrawTarget(null);
          }}
          className="space-y-3"
        >
          <Input
            label="Reason for Withdrawal (required)"
            placeholder="e.g. Patient opted out of follow-up communications"
            value={withdrawReason}
            onChange={(e) => setWithdrawReason(e.target.value)}
          />
        </form>
      </Modal>

      {/* Data Rights Request Modal */}
      <Modal
        open={rightsModal}
        onClose={() => setRightsModal(false)}
        title="Submit Data Rights Request"
        description="Logs a patient correction or deletion request for admin review (no silent hard delete)."
        footer={
          <>
            <Button variant="ghost" onClick={() => setRightsModal(false)}>Cancel</Button>
            <Button type="submit" form="rights-form" variant="primary">Submit Request</Button>
          </>
        }
      >
        <form
          id="rights-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!rightsForm.details.trim()) return;
            dispatch(
              submitDataRightsRequest({
                actor,
                request: {
                  id: generateId('DRR').toLowerCase(),
                  patientId: patient.id,
                  type: rightsForm.type,
                  status: 'Pending',
                  details: rightsForm.details.trim(),
                  requestedAt: new Date().toISOString(),
                },
              })
            );
            setRightsForm({ type: 'Correction', details: '' });
            setRightsModal(false);
          }}
          className="space-y-3.5"
        >
          <Select
            label="Request Type"
            value={rightsForm.type}
            options={['Correction', 'Deletion', 'Export'].map((t) => ({ value: t, label: t }))}
            onChange={(e) => setRightsForm({ ...rightsForm, type: e.target.value as DataRightsRequest['type'] })}
          />
          <Input
            label="Details"
            placeholder="Describe what should be corrected, exported, or reviewed for deletion"
            value={rightsForm.details}
            onChange={(e) => setRightsForm({ ...rightsForm, details: e.target.value })}
          />
        </form>
      </Modal>

      {/* Admin Review Data Rights Modal */}
      <Modal
        open={Boolean(reviewTarget)}
        onClose={() => setReviewTarget(null)}
        title="Review Data Rights Request"
        description="Clinical records follow statutory retention — no silent hard delete is performed."
        footer={
          <>
            <Button variant="ghost" onClick={() => setReviewTarget(null)}>Cancel</Button>
            <Button type="submit" form="review-rights-form" variant="primary">Save Decision</Button>
          </>
        }
      >
        <form
          id="review-rights-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!reviewTarget) return;
            dispatch(
              reviewDataRightsRequest({
                id: reviewTarget.id,
                status: reviewStatus,
                reviewNote,
                actor,
              })
            );
            setReviewTarget(null);
          }}
          className="space-y-3.5"
        >
          <Select
            label="Decision Status"
            value={reviewStatus}
            options={['In Review', 'Approved', 'Rejected', 'Fulfilled'].map((s) => ({ value: s, label: s }))}
            onChange={(e) => setReviewStatus(e.target.value as DataRightsRequest['status'])}
          />
          <Input
            label="Admin Review Note"
            placeholder="e.g. Verified identity; clinical notes retained per retention policy"
            value={reviewNote}
            onChange={(e) => setReviewNote(e.target.value)}
          />
        </form>
      </Modal>

      {/* View Document / Report Preview Modal */}
      <Modal
        open={Boolean(viewDoc)}
        onClose={() => setViewDoc(null)}
        title={viewDoc?.title ?? 'Document Report'}
        description="Demo preview — real file storage & signed URLs are deferred to backend integration."
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setViewDoc(null)}>Close</Button>
            <Button variant="primary" leftIcon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
              Print / Save PDF
            </Button>
          </>
        }
      >
        {viewDoc && (
          <div className="rounded-2xl border border-border-strong bg-white p-6 space-y-5 print-card">
            <div className="flex items-start justify-between border-b border-ink-200 pb-4">
              <div>
                <h3 className="font-display text-lg font-bold text-ink-950">{settings.clinicName}</h3>
                <p className="text-xs text-text-secondary">{settings.address}</p>
                <p className="text-xs text-text-muted">{settings.phone} · Reg: {settings.registrationNumber}</p>
              </div>
              <div className="text-right space-y-1">
                <Badge tone="neutral">{viewDoc.category}</Badge>
                <div className="text-xs text-text-muted">{viewDoc.fileSize}</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-bg-primary rounded-xl p-3.5">
              <div><strong>Patient:</strong> {patient.fullName} ({patient.patientCode})</div>
              <div><strong>Uploaded:</strong> {formatDate(viewDoc.uploadedAt)}</div>
              <div className="col-span-2"><strong>Uploaded By:</strong> {viewDoc.uploadedBy}</div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-text-muted">Report Summary</div>
              <div className="rounded-2xl border border-dashed border-border-strong bg-bg-primary/60 p-6 space-y-2 text-center">
                <FileText className="mx-auto h-8 w-8 text-mint-700" />
                <div className="font-display text-base font-bold text-ink-950">{viewDoc.title}</div>
                <p className="text-xs text-text-secondary max-w-md mx-auto">
                  {viewDoc.notes || 'No additional clinical remarks recorded for this attachment.'}
                </p>
                <div className="pt-2">
                  <Badge tone="mint">Simulated preview · no binary file attached in demo mode</Badge>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* View Full EMR Consultation Report Modal */}
      <Modal
        open={Boolean(viewConsult)}
        onClose={() => setViewConsult(null)}
        title="Consultation EMR Report"
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setViewConsult(null)}>Close</Button>
            <Button variant="primary" leftIcon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
              Print / Save PDF
            </Button>
          </>
        }
      >
        {viewConsult && (() => {
          const doc = staff.find((s) => s.id === viewConsult.doctorId);
          return (
            <div className="rounded-2xl border border-border-strong bg-white p-6 space-y-4 print-card">
              <div className="flex items-start justify-between border-b border-ink-200 pb-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-ink-950">{settings.clinicName}</h3>
                  <p className="text-xs text-text-secondary">{settings.address}</p>
                </div>
                <div className="text-right">
                  <Badge tone="mint">{viewConsult.signed ? 'Signed EMR' : 'Draft'}</Badge>
                  <div className="mt-1 text-xs text-text-muted">{formatDate(viewConsult.date)}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs bg-bg-primary rounded-xl p-3.5">
                <div><strong>Patient:</strong> {patient.fullName} ({patient.patientCode})</div>
                <div><strong>Doctor:</strong> {doc?.name ?? 'Clinician'}</div>
                <div className="col-span-2"><strong>Chief Complaint:</strong> {viewConsult.chiefComplaint}</div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 rounded-xl bg-bg-primary p-3 text-xs">
                <div><span className="text-text-muted">BP:</span> <strong>{viewConsult.vitals.bloodPressure ?? 'Not recorded'}</strong></div>
                <div><span className="text-text-muted">HR:</span> <strong>{viewConsult.vitals.heartRate !== undefined ? `${viewConsult.vitals.heartRate} bpm` : 'Not recorded'}</strong></div>
                <div><span className="text-text-muted">Temp:</span> <strong>{viewConsult.vitals.temperatureF !== undefined ? `${viewConsult.vitals.temperatureF} °F` : 'Not recorded'}</strong></div>
                <div><span className="text-text-muted">SpO2:</span> <strong>{viewConsult.vitals.spO2 !== undefined ? `${viewConsult.vitals.spO2}%` : 'Not recorded'}</strong></div>
                <div><span className="text-text-muted">Weight:</span> <strong>{viewConsult.vitals.weightKg !== undefined ? `${viewConsult.vitals.weightKg} kg` : 'Not recorded'}</strong></div>
              </div>

              <div className="space-y-2 text-xs">
                <div>
                  <div className="font-semibold text-ink-950">Diagnosis</div>
                  <p className="text-sm font-medium text-ink-950 mt-0.5">{viewConsult.diagnosis}</p>
                </div>
                <div>
                  <div className="font-semibold text-ink-950">Examination Notes</div>
                  <p className="text-text-secondary mt-0.5 leading-relaxed">{viewConsult.examinationNotes}</p>
                </div>
                <div className="rounded-xl bg-mint-50 border border-mint-200/70 p-3">
                  <strong className="text-ink-950">Treatment Plan:</strong> {viewConsult.treatmentPlan}
                </div>
                {viewConsult.investigations.length > 0 && (
                  <div>
                    <div className="font-semibold text-ink-950">Investigations Advised</div>
                    <p className="text-text-secondary mt-0.5">{viewConsult.investigations.join(', ')}</p>
                  </div>
                )}
              </div>

              <div className="flex justify-between border-t border-ink-100 pt-3 text-caption text-text-muted">
                <span>Follow-up: {viewConsult.followUpDate ? formatDate(viewConsult.followUpDate) : 'As needed'}</span>
                <span className="font-semibold text-ink-950">{doc?.name ?? 'Clinician'}</span>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* View Printable Prescription Modal */}
      <Modal
        open={Boolean(viewRx)}
        onClose={() => setViewRx(null)}
        title={`Prescription · ${viewRx?.rxNumber ?? ''}`}
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setViewRx(null)}>Close</Button>
            <Button variant="primary" leftIcon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
              Print / Save PDF
            </Button>
          </>
        }
      >
        {viewRx && (() => {
          const doc = staff.find((s) => s.id === viewRx.doctorId);
          return (
            <div className="rounded-2xl border border-border-strong bg-white p-6 space-y-5 print-card">
              <div className="flex items-start justify-between border-b border-ink-200 pb-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-ink-950">{settings.clinicName}</h3>
                  <p className="text-xs text-text-secondary">{settings.address}</p>
                  <p className="text-xs text-text-muted">{settings.phone} · Reg: {settings.registrationNumber}</p>
                </div>
                <div className="text-right">
                  <div className="font-mono text-sm font-bold text-ink-950">{viewRx.rxNumber}</div>
                  <div className="text-xs text-text-muted">v{viewRx.version} · {formatDate(viewRx.issuedAt)}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs bg-bg-primary rounded-xl p-3.5">
                <div><strong>Patient:</strong> {patient.fullName} ({patient.patientCode})</div>
                <div><strong>Doctor:</strong> {doc?.name ?? 'Clinician'}</div>
                <div className="col-span-2"><strong>Diagnosis:</strong> {viewRx.diagnosisSummary}</div>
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
                  {viewRx.items.map((it) => (
                    <tr key={it.id}>
                      <td className="py-2.5">
                        <div className="font-semibold text-ink-950">{it.brandName} ({it.strength})</div>
                        <div className="text-text-muted">{it.genericName} · {it.route}</div>
                        {it.instructions && <div className="text-caption text-mint-700">{it.instructions}</div>}
                      </td>
                      <td className="py-2.5">{it.pattern}</td>
                      <td className="py-2.5">{it.mealInstruction}</td>
                      <td className="py-2.5">{it.durationDays}</td>
                      <td className="py-2.5 text-right font-semibold">{it.totalQuantity}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {viewRx.specialInstructions && (
                <div className="text-xs text-ink-900 border-t border-ink-200 pt-3">
                  <strong>Instructions:</strong> {viewRx.specialInstructions}
                </div>
              )}

              <div className="flex justify-between pt-4 text-xs text-text-muted border-t border-ink-100">
                <span>Follow-up: {viewRx.followUpDate ? formatDate(viewRx.followUpDate) : 'As needed'}</span>
                <span className="font-semibold text-ink-950">{doc?.name ?? 'Clinician'}</span>
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* View Printable Invoice / Receipt Modal */}
      <Modal
        open={Boolean(viewInvoice)}
        onClose={() => setViewInvoice(null)}
        title={`Invoice & Receipt · ${viewInvoice?.invoiceNumber ?? ''}`}
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setViewInvoice(null)}>Close</Button>
            <Button variant="primary" leftIcon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
              Print / Save PDF
            </Button>
          </>
        }
      >
        {viewInvoice && (() => {
          const ledger = getInvoiceLedgerSummary(viewInvoice);
          const totals = calculateInvoiceTotals(
            viewInvoice.items,
            viewInvoice.discount,
            viewInvoice.taxPercent
          );
          return (
            <div className="rounded-2xl border border-border-strong bg-white p-6 space-y-5 print-card">
              <div className="flex items-start justify-between border-b border-ink-200 pb-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-ink-950">{settings.clinicName}</h3>
                  <p className="text-xs text-text-secondary">{settings.address}</p>
                  {settings.gstNumber && <p className="text-xs text-text-muted">GSTIN: {settings.gstNumber}</p>}
                </div>
                <div className="text-right">
                  <div className="text-caption font-semibold uppercase tracking-wider text-mint-700">
                    {ledger.balanceDue === 0 ? 'Payment Receipt' : 'Tax Invoice'}
                  </div>
                  <div className="font-mono text-sm font-bold text-ink-950">{viewInvoice.invoiceNumber}</div>
                  <div className="text-xs text-text-muted">{formatDateTime(viewInvoice.issuedAt)}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs bg-bg-primary rounded-xl p-3.5">
                <div><strong>Patient:</strong> {patient.fullName} ({patient.patientCode})</div>
                <div><strong>Status:</strong> {viewInvoice.status}</div>
              </div>

              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-ink-200 text-text-muted">
                    <th className="py-2">Description</th>
                    <th className="py-2 text-right">Qty</th>
                    <th className="py-2 text-right">Rate</th>
                    <th className="py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {viewInvoice.items.map((it) => (
                    <tr key={it.id}>
                      <td className="py-2.5 font-medium text-ink-950">{it.description}</td>
                      <td className="py-2.5 text-right">{it.quantity}</td>
                      <td className="py-2.5 text-right">{formatCurrency(it.unitPrice)}</td>
                      <td className="py-2.5 text-right font-semibold">{formatCurrency(it.quantity * it.unitPrice)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex justify-end border-t border-ink-200 pt-3">
                <div className="w-60 space-y-1.5 text-xs">
                  <div className="flex justify-between"><span className="text-text-muted">Subtotal</span><span>{formatCurrency(totals.subtotal)}</span></div>
                  {totals.discount > 0 && <div className="flex justify-between"><span className="text-text-muted">Discount</span><span>− {formatCurrency(totals.discount)}</span></div>}
                  <div className="flex justify-between"><span className="text-text-muted">GST / Tax ({viewInvoice.taxPercent}%)</span><span>{formatCurrency(totals.taxAmount)}</span></div>
                  <div className="flex justify-between border-t border-ink-200 pt-1.5 text-sm font-bold text-ink-950"><span>Total</span><span>{formatCurrency(totals.totalAmount)}</span></div>
                  <div className="flex justify-between text-status-success"><span>Net Collected</span><span>{formatCurrency(ledger.netCollected)}</span></div>
                  <div className="flex justify-between font-semibold text-ink-950"><span>Balance Due</span><span>{formatCurrency(ledger.balanceDue)}</span></div>
                </div>
              </div>

              {viewInvoice.payments.length > 0 && (
                <div className="space-y-1.5 border-t border-ink-100 pt-3 text-xs">
                  <div className="font-semibold text-ink-950">Payment Ledger</div>
                  {viewInvoice.payments.map((p) => (
                    <div key={p.id} className="flex justify-between text-text-secondary">
                      <span>{p.method} · {p.reference} · {formatDateTime(p.paidAt)}</span>
                      <span className="font-semibold text-ink-950">{formatCurrency(p.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })()}
      </Modal>
    </div>
  );
};
