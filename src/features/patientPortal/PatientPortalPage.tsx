import React, { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { addDays, format } from 'date-fns';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  Clock,
  Download,
  Edit3,
  Eye,
  FileText,
  FolderOpen,
  HeartPulse,
  Pill,
  Plus,
  Printer,
  Receipt,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import {
  addFollowUp,
  logDoseConfirmation,
  recordPayment,
  sendPatientReminderPreview,
  submitDataRightsRequest,
  updatePatient,
  withdrawConsent,
} from '@/features/clinic/clinicSlice';
import { usePermission } from '@/permissions/usePermission';
import { PageHeader } from '@/components/layout/PageHeader';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  MetricCard,
  Modal,
  Select,
} from '@/components/common';
import { calculateAge, formatCurrency, formatDate, generateId } from '@/utils/formatters';
import { calculateAdherenceRate, estimateRefill, isFutureDoseDate } from '@/utils/medicationMath';
import type { Invoice, MedicationSchedule, PatientDocument, Prescription } from '@/types/domain';

type PortalSection = 'overview' | 'medications' | 'visits' | 'prescriptions' | 'reports' | 'billing';

export const PatientPortalPage: React.FC = () => {
  const { section } = useParams<{ section?: string }>();
  const activeSection: PortalSection =
    section === 'medications' ||
    section === 'visits' ||
    section === 'prescriptions' ||
    section === 'reports' ||
    section === 'billing'
      ? section
      : 'overview';

  const { user, actor } = usePermission();
  const {
    patients,
    appointments,
    prescriptions,
    medicationSchedules,
    invoices,
    followUps,
    consents,
    dataRightsRequests,
    staff,
    settings,
  } = useAppSelector((s) => s.clinic);
  const dispatch = useAppDispatch();

  // F06: Fail closed when patient linkage is missing — never fall back to pat-101.
  const ownPatientId = user?.patientId;
  const patient = ownPatientId ? patients.find((p) => p.id === ownPatientId) : undefined;
  const ownAppointments = ownPatientId ? appointments.filter((a) => a.patientId === ownPatientId) : [];
  const ownRx = ownPatientId ? prescriptions.filter((r) => r.patientId === ownPatientId) : [];
  const ownMeds = ownPatientId ? medicationSchedules.filter((m) => m.patientId === ownPatientId) : [];
  const ownInvoices = ownPatientId ? invoices.filter((i) => i.patientId === ownPatientId) : [];
  const ownFollowUps = ownPatientId ? followUps.filter((f) => f.patientId === ownPatientId) : [];
  const ownConsents = ownPatientId ? consents.filter((c) => c.patientId === ownPatientId) : [];
  const ownRights = ownPatientId ? dataRightsRequests.filter((r) => r.patientId === ownPatientId) : [];
  const doctors = staff.filter((u) => u.role === 'doctor');

  const [requestOpen, setRequestOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [rightsType, setRightsType] = useState<'Correction' | 'Deletion'>('Correction');
  const [rightsDetails, setRightsDetails] = useState('');
  const [withdrawReason, setWithdrawReason] = useState('');
  const [detailDoc, setDetailDoc] = useState<PatientDocument | null>(null);
  const [detailMed, setDetailMed] = useState<MedicationSchedule | null>(null);
  const [printRx, setPrintRx] = useState<Prescription | null>(null);
  const [receiptInv, setReceiptInv] = useState<Invoice | null>(null);
  const [payInv, setPayInv] = useState<Invoice | null>(null);
  const [refillRequestedIds, setRefillRequestedIds] = useState<string[]>([]);
  const [doseFilter, setDoseFilter] = useState<'all' | 'today' | 'upcoming' | 'taken' | 'skipped'>('all');
  const todayYmd = format(new Date(), 'yyyy-MM-dd');

  const handleRequestRefill = (sched: MedicationSchedule) => {
    if (!ownPatientId || refillRequestedIds.includes(sched.id)) return;
    dispatch(
      addFollowUp({
        actor,
        followUp: {
          id: generateId('fu').toLowerCase(),
          patientId: ownPatientId,
          doctorId: sched.doctorId,
          dueDate: format(addDays(new Date(), 1), 'yyyy-MM-dd'),
          reason: `Medication follow-up request for ${sched.medicineName} (${sched.strength}) — ${
            sched.actualRemainingUnits !== null ? `${sched.actualRemainingUnits} left` : 'supply unconfirmed'
          }`,
          status: 'Requested',
          channel: 'Patient Request',
        },
      })
    );
    setRefillRequestedIds((prev) => [...prev, sched.id]);
  };

  const [requestForm, setRequestForm] = useState({
    doctorId: patient?.assignedDoctorId ?? doctors[0]?.id ?? 'usr-doc-1',
    dueDate: format(addDays(new Date(), 3), 'yyyy-MM-dd'),
    reason: '',
  });

  const [profileForm, setProfileForm] = useState({
    phone: patient?.phone ?? '',
    email: patient?.email ?? '',
    address: patient?.address ?? '',
    emergencyContact: patient?.emergencyContact ?? '',
  });

  const allLogs = ownMeds.flatMap((m) => m.doseLogs);
  const takenTotal = allLogs.filter((l) => l.status === 'Taken').length;
  const missedTotal = allLogs.filter((l) => l.status === 'Missed').length;
  const skippedTotal = allLogs.filter((l) => l.status === 'Skipped').length;
  const overallAdherence = calculateAdherenceRate(takenTotal, missedTotal, skippedTotal);
  const adherenceLabel = overallAdherence !== null ? `${overallAdherence}%` : 'No reports';
  const pendingBalance = ownInvoices.reduce(
    (s, i) => s + Math.max(0, i.totalAmount - i.paidAmount - i.refundedAmount),
    0
  );

  const headerMeta: Record<PortalSection, { eyebrow: string; title: string; description: string }> = {
    overview: {
      eyebrow: 'Patient Self-Service',
      title: `Hello, ${patient?.fullName ?? 'Patient'}.`,
      description:
        'Your private care space: active medications, health profile, upcoming visits, prescriptions, reports, and bills.',
    },
    medications: {
      eyebrow: 'Daily Schedule',
      title: 'My Medications',
      description:
        'Confirm doses only when actually taken. View detailed refill estimates and adherence history.',
    },
    visits: {
      eyebrow: 'Appointments',
      title: 'Visits & Requests',
      description:
        'Review upcoming clinic appointments, queue tokens, and submit follow-up requests anytime.',
    },
    prescriptions: {
      eyebrow: 'Signed Orders',
      title: 'My Prescriptions',
      description:
        'Inspect full medication instructions, revision versions, and printable prescription copies.',
    },
    reports: {
      eyebrow: 'Medical Records',
      title: 'Reports & Documents',
      description:
        'Lab reports, imaging summaries, and clinical documents shared securely by your clinic.',
    },
    billing: {
      eyebrow: 'Invoices',
      title: 'Bills & Receipts',
      description:
        'View itemized charges, printable payment receipts, and settle demo balances.',
    },
  };

  const handleRequestFollowUp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestForm.reason.trim() || !ownPatientId) return;
    dispatch(
      addFollowUp({
        actor,
        followUp: {
          id: generateId('fu').toLowerCase(),
          patientId: ownPatientId,
          doctorId: requestForm.doctorId,
          dueDate: requestForm.dueDate,
          reason: requestForm.reason.trim(),
          status: 'Requested',
          channel: 'Patient Request',
        },
      })
    );
    setRequestForm({ ...requestForm, reason: '' });
    setRequestOpen(false);
  };

  const handleUpdateProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!patient) return;
    dispatch(
      updatePatient({
        id: patient.id,
        actor,
        patch: {
          phone: profileForm.phone.trim(),
          email: profileForm.email.trim(),
          address: profileForm.address.trim(),
          emergencyContact: profileForm.emergencyContact.trim(),
        },
      })
    );
    setProfileOpen(false);
  };

  const handleSimulatedPay = (method: 'UPI' | 'Card') => {
    if (!payInv) return;
    const balance = Math.max(0, payInv.totalAmount - payInv.paidAmount - payInv.refundedAmount);
    if (balance <= 0) return;
    dispatch(
      recordPayment({
        invoiceId: payInv.id,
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
    setPayInv(null);
  };

  const renderMedicationsGrid = () => (
    <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2">
      {ownMeds.map((sched) => {
        const est = estimateRefill({
          pattern: sched.pattern,
          doseUnitsPerIntake: sched.doseUnitsPerIntake,
          actualRemainingUnits: sched.actualRemainingUnits,
          startDateIso: sched.startDate,
          durationDays: sched.durationDays,
        });
        return (
          <Card key={sched.id} padding="md" className="space-y-3 bg-bg-primary/60">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-semibold text-sm text-ink-950">
                  {sched.medicineName}{' '}
                  <span className="text-xs font-normal text-text-muted">{sched.strength}</span>
                </div>
                <div className="text-xs text-text-secondary mt-0.5">
                  {sched.pattern} · {sched.mealInstruction} ·{' '}
                  {sched.actualRemainingUnits !== null
                    ? `${sched.actualRemainingUnits} unit(s) left`
                    : 'Supply unconfirmed'}
                </div>
              </div>
              <Badge tone={est.needsRefillReview ? 'warning' : 'mint'}>
                {est.daysLeftInCourse}d course left
              </Badge>
            </div>
            <div className="space-y-2">
              {sched.doseLogs
                .filter((log) => {
                  if (doseFilter === 'today') return log.scheduledDate === todayYmd;
                  if (doseFilter === 'upcoming') return isFutureDoseDate(log.scheduledDate, todayYmd);
                  if (doseFilter === 'taken') return log.status === 'Taken';
                  if (doseFilter === 'skipped') return log.status === 'Skipped' || log.status === 'Missed';
                  return true;
                })
                .map((log) => {
                  const isFuture = isFutureDoseDate(log.scheduledDate, todayYmd);
                  return (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white border border-border-subtle px-3 py-2 text-xs"
                    >
                      <span>
                        <strong>{log.scheduledTime}</strong> · {formatDate(log.scheduledDate, 'dd MMM')}
                      </span>
                      {log.status === 'Taken' ? (
                        <Badge tone="success" dot>
                          Taken
                        </Badge>
                      ) : log.status === 'Skipped' ? (
                        <Badge tone="neutral">Skipped</Badge>
                      ) : log.status === 'Missed' ? (
                        <Badge tone="danger" dot>Missed</Badge>
                      ) : isFuture ? (
                        <Badge tone="info">Upcoming</Badge>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="mint"
                            leftIcon={<Check className="h-3 w-3" />}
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
                          <button
                            type="button"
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
                            className="inline-flex h-7 w-7 items-center justify-center rounded-full border border-border-subtle text-text-muted hover:bg-bg-subtle hover:text-ink-950 cursor-pointer"
                            title="Skip dose"
                            aria-label="Skip dose"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
            <div className="pt-1 flex justify-end">
              <Link to={`/portal/medications/${sched.id}`}>
                <Button
                  size="sm"
                  variant="ghost"
                  leftIcon={<Eye className="h-3.5 w-3.5" />}
                >
                  View Details
                </Button>
              </Link>
            </div>
          </Card>
        );
      })}
    </div>
  );

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={headerMeta[activeSection].eyebrow}
        title={headerMeta[activeSection].title}
        description={headerMeta[activeSection].description}
        actions={
          <>
            <Button
              variant="ghost"
              leftIcon={<ShieldCheck className="h-4 w-4" />}
              onClick={() => setPrivacyOpen(true)}
            >
              Privacy & Data
            </Button>
            <Button
              variant="outline"
              leftIcon={<Edit3 className="h-4 w-4" />}
              onClick={() => {
                setProfileForm({
                  phone: patient?.phone ?? '',
                  email: patient?.email ?? '',
                  address: patient?.address ?? '',
                  emergencyContact: patient?.emergencyContact ?? '',
                });
                setProfileOpen(true);
              }}
            >
              Update Contact
            </Button>
            <Button
              variant="primary"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setRequestOpen(true)}
            >
              Request Follow-up
            </Button>
          </>
        }
      />

      {/* OVERVIEW */}
      {activeSection === 'overview' && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Link to="/portal/medications" className="block transition-transform hover:-translate-y-0.5">
              <MetricCard
                variant="dark"
                label="Active Medications"
                value={ownMeds.length}
                trend={`${adherenceLabel}`}
                sublabel="Open full schedule →"
                icon={<Pill className="h-4 w-4" />}
              />
            </Link>
            <Link to="/portal/prescriptions" className="block transition-transform hover:-translate-y-0.5">
              <MetricCard
                variant="mint"
                label="Prescriptions"
                value={ownRx.length}
                sublabel="View & print copies →"
                icon={<FileText className="h-4 w-4" />}
              />
            </Link>
            <Link to="/portal/visits" className="block transition-transform hover:-translate-y-0.5">
              <MetricCard
                label="Upcoming Visits"
                value={ownAppointments.filter((a) => a.status !== 'Completed').length}
                sublabel={`${ownFollowUps.length} follow-up request(s) →`}
                icon={<CalendarDays className="h-4 w-4" />}
              />
            </Link>
            <Link to="/portal/billing" className="block transition-transform hover:-translate-y-0.5">
              <MetricCard
                label="Pending Balance"
                value={formatCurrency(pendingBalance)}
                sublabel={`${ownInvoices.length} invoice(s) & receipts →`}
                icon={<Receipt className="h-4 w-4" />}
              />
            </Link>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Card padding="lg" className="lg:col-span-8 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-ink-950">Today’s Medication Schedule</h2>
                  <p className="text-xs text-text-secondary">
                    Confirm each dose only when actually taken. Reminders are simulated in this demo.
                  </p>
                </div>
                <Link
                  to="/portal/medications"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-mint-700 hover:underline"
                >
                  Full tracker <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              {renderMedicationsGrid()}
            </Card>

            <Card variant="dark" padding="lg" className="lg:col-span-4 space-y-5 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-[0.14em] text-mint-300">
                    Health Profile
                  </span>
                  <HeartPulse className="h-4 w-4 text-mint-300" />
                </div>

                {patient && (
                  <div className="space-y-3 text-sm">
                    <div>
                      <div className="font-mono text-xs text-white/50">{patient.patientCode}</div>
                      <div className="font-display text-xl font-bold text-white mt-0.5">
                        {patient.fullName}
                      </div>
                      <div className="text-xs text-white/65">
                        {calculateAge(patient.dob)} yrs · {patient.gender} · Blood {patient.bloodGroup}
                      </div>
                    </div>

                    {patient.allergies.length > 0 && (
                      <div className="flex items-center gap-2 rounded-xl bg-red-500/20 border border-red-400/30 px-3 py-2 text-xs text-red-100">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        Allergies: <strong>{patient.allergies.join(', ')}</strong>
                      </div>
                    )}

                    <div className="rounded-2xl bg-white/5 border border-white/10 p-3.5 space-y-2 text-xs">
                      <div className="flex justify-between gap-2">
                        <span className="text-white/55">Phone</span>
                        <span className="text-white font-medium">{patient.phone}</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-white/55">Email</span>
                        <span className="text-white font-medium truncate">{patient.email}</span>
                      </div>
                      <div className="pt-2 border-t border-white/10">
                        <div className="text-white/55 mb-0.5">Emergency Contact</div>
                        <div className="text-white font-medium">{patient.emergencyContact}</div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <Button variant="mint" size="sm" className="w-full" onClick={() => setProfileOpen(true)}>
                Edit Contact Details
              </Button>
            </Card>
          </div>

          {/* Medication Follow-ups — shows estimated run-out dates so patient can request a clinical follow-up */}
          <Card padding="lg" className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-bold text-ink-950">Medication Follow-ups</h2>
                <p className="text-xs text-text-secondary">
                  Track remaining units and estimated run-out dates. Follow-up requests require clinician review (no auto-renewal).
                </p>
              </div>
              <Badge tone="mint">Clinical Review</Badge>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {ownMeds.map((sched) => {
                const est = estimateRefill({
                  pattern: sched.pattern,
                  doseUnitsPerIntake: sched.doseUnitsPerIntake,
                  actualRemainingUnits: sched.actualRemainingUnits,
                  startDateIso: sched.startDate,
                  durationDays: sched.durationDays,
                });
                const remaining = sched.actualRemainingUnits;
                const pct =
                  remaining !== null && sched.prescribedTotalUnits > 0
                    ? Math.min(100, Math.round((remaining / sched.prescribedTotalUnits) * 100))
                    : 0;
                const requested = refillRequestedIds.includes(sched.id);

                return (
                  <div
                    key={sched.id}
                    className={`rounded-2xl border p-3.5 space-y-2.5 ${
                      est.needsRefillReview
                        ? 'border-status-warning/30 bg-status-warning-bg/35'
                        : 'border-border-subtle bg-bg-primary/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-ink-950">
                          {sched.medicineName}{' '}
                          <span className="text-xs font-normal text-text-muted">{sched.strength}</span>
                        </div>
                        <div className="text-xs text-text-secondary mt-0.5">
                          {est.estimatedRunOutDateIso
                            ? `Est. ends ${formatDate(est.estimatedRunOutDateIso, 'dd MMM yyyy')} (~${est.expectedDepletionDays}d left)`
                            : est.status === 'supply_unconfirmed'
                              ? 'Supply not yet confirmed'
                              : `Course ends ${formatDate(est.courseEndDateIso, 'dd MMM yyyy')}`}
                        </div>
                      </div>
                      <Badge
                        tone={
                          est.needsRefillReview
                            ? 'warning'
                            : remaining === null
                              ? 'info'
                              : 'mint'
                        }
                        dot
                      >
                        {remaining !== null ? `${remaining} left` : 'Unconfirmed'}
                      </Badge>
                    </div>

                    {remaining !== null && (
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white border border-border-subtle">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            est.needsRefillReview ? 'bg-amber-600' : 'bg-mint-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                      <Link
                        to={`/portal/medications/${sched.id}`}
                        className="text-caption font-semibold text-text-secondary hover:text-ink-950"
                      >
                        View schedule →
                      </Link>
                      <div className="flex items-center gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          leftIcon={<Bell className="h-3 w-3" />}
                          onClick={() =>
                            dispatch(
                              sendPatientReminderPreview({
                                scheduleId: sched.id,
                                kind: 'refill',
                                actor,
                              })
                            )
                          }
                        >
                          Remind
                        </Button>
                        <Button
                          size="sm"
                          variant={requested ? 'secondary' : est.needsRefillReview ? 'primary' : 'outline'}
                          disabled={requested}
                          onClick={() => handleRequestRefill(sched)}
                        >
                          {requested ? 'Follow-up Requested ✓' : 'Request Follow-up'}
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        </>
      )}

      {/* MEDICATIONS */}
      {activeSection === 'medications' && (() => {
        const nextDue = ownMeds
          .flatMap((sched) =>
            sched.doseLogs
              .filter((l) => l.status === 'Pending' && l.scheduledDate === todayYmd)
              .map((log) => ({ sched, log }))
          )
          .sort((a, b) => a.log.scheduledTime.localeCompare(b.log.scheduledTime))[0];
        const dueTodayCount = ownMeds.reduce(
          (s, m) => s + m.doseLogs.filter((l) => l.status === 'Pending' && l.scheduledDate === todayYmd).length,
          0
        );
        return (
          <div className="space-y-4">
            {/* Next Due Dose Spotlight */}
            {nextDue ? (
              <Card variant="dark" padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mint-300 text-ink-950">
                    <Bell className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="text-caption font-semibold uppercase tracking-[0.14em] text-mint-300">
                      Next Reminder Today · {dueTodayCount} due
                    </div>
                    <div className="font-display text-base font-bold text-white mt-0.5">
                      {nextDue.sched.medicineName}{' '}
                      <span className="font-normal text-white/65">{nextDue.sched.strength}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs text-white/70 mt-0.5">
                      <Clock className="h-3 w-3 text-mint-300" />
                      <span>{nextDue.log.scheduledTime} · {nextDue.sched.mealInstruction}</span>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className="border-white/20 bg-white/10 text-white hover:bg-white/20"
                    leftIcon={<Bell className="h-3.5 w-3.5" />}
                    onClick={() =>
                      dispatch(
                        sendPatientReminderPreview({
                          scheduleId: nextDue.sched.id,
                          kind: 'dose',
                          actor,
                        })
                      )
                    }
                  >
                    Notify Me
                  </Button>
                  <Button
                    variant="mint"
                    size="sm"
                    leftIcon={<Check className="h-3.5 w-3.5" />}
                    onClick={() =>
                      dispatch(
                        logDoseConfirmation({
                          scheduleId: nextDue.sched.id,
                          logId: nextDue.log.id,
                          status: 'Taken',
                          actor,
                        })
                      )
                    }
                  >
                    Mark Taken
                  </Button>
                </div>
              </Card>
            ) : (
              <Card variant="mint" padding="sm" className="flex items-center gap-2.5 text-xs font-semibold text-ink-950">
                <Check className="h-4 w-4 text-mint-700" />
                All doses due today are accounted for. Future doses unlock automatically on their scheduled date.
              </Card>
            )}

            <Card padding="lg" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-ink-950">Active Medication Schedules</h2>
                  <p className="text-xs text-text-secondary">
                    Overall adherence: <strong className="text-mint-700">{adherenceLabel}</strong> ({takenTotal} taken · {missedTotal} missed · {skippedTotal} skipped)
                  </p>
                </div>
                <div className="h-2.5 w-40 overflow-hidden rounded-full bg-bg-subtle">
                  <div
                    className="h-full rounded-full bg-mint-500 transition-all duration-300"
                    style={{ width: `${overallAdherence ?? 0}%` }}
                  />
                </div>
              </div>

              {/* Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'all', label: 'All Logs' },
                    { id: 'today', label: 'Due Today' },
                    { id: 'upcoming', label: 'Upcoming' },
                    { id: 'taken', label: 'Taken' },
                    { id: 'skipped', label: 'Missed / Skipped' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setDoseFilter(f.id)}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                      doseFilter === f.id
                        ? 'bg-ink-950 text-white'
                        : 'bg-bg-subtle text-text-secondary hover:text-ink-950'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {renderMedicationsGrid()}
            </Card>
          </div>
        );
      })()}

      {/* VISITS & REQUESTS */}
      {activeSection === 'visits' && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card padding="lg" className="space-y-3">
            <h2 className="font-display text-lg font-bold text-ink-950">My Appointments</h2>
            {ownAppointments.length === 0 ? (
              <EmptyState title="No appointments" description="Scheduled visits will appear here." />
            ) : (
              ownAppointments.map((apt) => {
                const doc = staff.find((s) => s.id === apt.doctorId);
                return (
                  <div
                    key={apt.id}
                    className="rounded-2xl border border-border-subtle bg-bg-primary/60 p-4 flex items-center justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm text-ink-950">
                          {formatDate(apt.date)} · {apt.timeSlot}
                        </span>
                        <Badge tone="mint">{apt.status}</Badge>
                      </div>
                      <div className="text-xs text-text-secondary mt-1">
                        {doc?.name} · {apt.reason}
                      </div>
                    </div>
                    {apt.tokenNumber && <Badge tone="dark">#{apt.tokenNumber}</Badge>}
                  </div>
                );
              })
            )}
          </Card>

          <Card padding="lg" className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-ink-950">Follow-up Requests</h2>
              <Button size="sm" variant="secondary" onClick={() => setRequestOpen(true)}>
                + New Request
              </Button>
            </div>
            {ownFollowUps.length === 0 ? (
              <EmptyState title="No follow-ups" description="Request a review anytime." />
            ) : (
              ownFollowUps.map((fu) => (
                <div
                  key={fu.id}
                  className="rounded-2xl border border-border-subtle bg-bg-primary/60 p-4 space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sm text-ink-950">{formatDate(fu.dueDate)}</span>
                    <Badge tone={fu.status === 'Requested' ? 'info' : 'mint'}>{fu.status}</Badge>
                  </div>
                  <div className="text-xs text-text-secondary">{fu.reason}</div>
                  <div className="text-caption text-text-muted">{fu.channel}</div>
                </div>
              ))
            )}
          </Card>
        </div>
      )}

      {/* PRESCRIPTIONS */}
      {activeSection === 'prescriptions' && (
        <div className="space-y-4">
          {ownRx.map((rx) => (
            <Card key={rx.id} padding="lg" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-ink-950">{rx.rxNumber}</span>
                    <Badge tone="dark">v{rx.version}</Badge>
                    <Badge tone="mint">{rx.status}</Badge>
                  </div>
                  <div className="text-sm font-medium text-ink-900 mt-1">{rx.diagnosisSummary}</div>
                  <div className="text-xs text-text-muted">Issued {formatDate(rx.issuedAt)}</div>
                </div>
                <Link to={`/portal/prescriptions/${rx.id}`}>
                  <Button
                    size="sm"
                    variant="outline"
                    leftIcon={<Eye className="h-3.5 w-3.5" />}
                  >
                    View & Print Rx
                  </Button>
                </Link>
              </div>
              <div className="divide-y divide-border-subtle rounded-2xl bg-bg-primary/60 border border-border-subtle px-4">
                {rx.items.map((it) => (
                  <div
                    key={it.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                  >
                    <div>
                      <span className="font-semibold text-ink-950">{it.brandName}</span>{' '}
                      <span className="text-xs text-text-muted">({it.strength})</span>
                    </div>
                    <div className="text-xs text-text-secondary">
                      {it.pattern} · {it.mealInstruction} · {it.durationDays} days
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* REPORTS */}
      {activeSection === 'reports' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {!patient || patient.documents.length === 0 ? (
            <div className="sm:col-span-2 lg:col-span-3">
              <EmptyState
                icon={<FolderOpen className="h-5 w-5" />}
                title="No reports uploaded yet"
                description="Lab reports and imaging summaries shared by your clinic will appear here."
              />
            </div>
          ) : (
            patient.documents.map((doc) => (
              <Card key={doc.id} padding="md" className="flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Badge tone="neutral">{doc.category}</Badge>
                    <span className="text-caption text-text-muted">{doc.fileSize}</span>
                  </div>
                  <div className="font-semibold text-sm text-ink-950">{doc.title}</div>
                  {doc.notes && <p className="text-xs text-text-secondary">{doc.notes}</p>}
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-border-subtle text-caption text-text-muted">
                  <span>{formatDate(doc.uploadedAt)}</span>
                  <Link to={`/portal/reports/${doc.id}`}>
                    <Button
                      size="sm"
                      variant="secondary"
                      leftIcon={<Eye className="h-3.5 w-3.5" />}
                    >
                      View Details
                    </Button>
                  </Link>
                </div>
              </Card>
            ))
          )}
        </div>
      )}

      {/* BILLING */}
      {activeSection === 'billing' && (
        <div className="space-y-4">
          {ownInvoices.map((inv) => {
            const bal = Math.max(0, inv.totalAmount - inv.paidAmount - inv.refundedAmount);
            return (
              <Card key={inv.id} padding="lg" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-ink-950">
                        {inv.invoiceNumber}
                      </span>
                      <Badge
                        tone={inv.status === 'Paid' ? 'success' : inv.status === 'Partial' ? 'warning' : 'danger'}
                        dot
                      >
                        {inv.status}
                      </Badge>
                    </div>
                    <div className="text-xs text-text-muted mt-0.5">{formatDate(inv.issuedAt)}</div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <div className="text-right mr-2">
                      <div className="font-display text-lg font-bold text-ink-950">
                        {formatCurrency(inv.totalAmount)}
                      </div>
                      <div className="text-caption text-text-secondary">
                        Paid {formatCurrency(inv.paidAmount)}
                        {bal > 0 ? ` · Due ${formatCurrency(bal)}` : ''}
                      </div>
                    </div>
                    <Link to={`/portal/billing/${inv.id}`}>
                      <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<Eye className="h-3.5 w-3.5" />}
                      >
                        View Receipt
                      </Button>
                    </Link>
                    {bal > 0 && (
                      <Button size="sm" variant="mint" onClick={() => setPayInv(inv)}>
                        Pay Balance
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Medication Detail Modal */}
      <Modal
        open={Boolean(detailMed)}
        onClose={() => setDetailMed(null)}
        title={detailMed ? `${detailMed.medicineName} (${detailMed.strength})` : 'Medication Details'}
        description="Course duration, expected supply depletion, and actual remaining units are tracked separately."
        footer={<Button onClick={() => setDetailMed(null)}>Close</Button>}
      >
        {detailMed && (() => {
          const est = estimateRefill({
            pattern: detailMed.pattern,
            doseUnitsPerIntake: detailMed.doseUnitsPerIntake,
            actualRemainingUnits: detailMed.actualRemainingUnits,
            startDateIso: detailMed.startDate,
            durationDays: detailMed.durationDays,
          });
          return (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-2xl bg-bg-primary p-4 text-xs">
                <div><div className="text-text-muted">Pattern</div><div className="font-bold text-ink-950 mt-0.5">{detailMed.pattern}</div></div>
                <div><div className="text-text-muted">Meal</div><div className="font-bold text-ink-950 mt-0.5">{detailMed.mealInstruction}</div></div>
                <div><div className="text-text-muted">Actual Left</div><div className="font-bold text-ink-950 mt-0.5">{detailMed.actualRemainingUnits} units</div></div>
                <div><div className="text-text-muted">Course Left</div><div className="font-bold text-mint-700 mt-0.5">{est.daysLeftInCourse} days</div></div>
              </div>
              <div className="text-xs text-text-secondary">
                Started: <strong>{formatDate(detailMed.startDate)}</strong> · Course ends:{' '}
                <strong>{formatDate(est.courseEndDateIso)}</strong>
              </div>
              <div className="rounded-xl bg-mint-50 border border-mint-200/70 p-3 text-xs text-ink-900">
                Reminders are simulated inside this demo build. Prescriptions are never auto-renewed.
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Document Detail Modal */}
      <Modal
        open={Boolean(detailDoc)}
        onClose={() => setDetailDoc(null)}
        title={detailDoc?.title ?? 'Document Details'}
        footer={<Button onClick={() => setDetailDoc(null)}>Close</Button>}
      >
        {detailDoc && (
          <div className="space-y-3 text-sm">
            <div className="flex items-center gap-2">
              <Badge tone="mint">{detailDoc.category}</Badge>
              <span className="text-xs text-text-muted">{detailDoc.fileSize}</span>
            </div>
            <p className="text-text-secondary">{detailDoc.notes ?? 'No additional clinical note attached.'}</p>
            <div className="rounded-xl bg-bg-primary p-3 text-xs text-text-muted">
              Uploaded on <strong>{formatDate(detailDoc.uploadedAt)}</strong> by <strong>{detailDoc.uploadedBy}</strong>.
            </div>
          </div>
        )}
      </Modal>

      {/* Invoice Receipt Modal */}
      <Modal
        open={Boolean(receiptInv)}
        onClose={() => setReceiptInv(null)}
        title={`Receipt · ${receiptInv?.invoiceNumber ?? ''}`}
        size="md"
        footer={
          <>
            <Button variant="ghost" onClick={() => setReceiptInv(null)}>Close</Button>
            <Button variant="primary" leftIcon={<Printer className="h-4 w-4" />} onClick={() => window.print()}>
              Print Receipt
            </Button>
          </>
        }
      >
        {receiptInv && (
          <div className="space-y-4 print-card">
            <div className="flex justify-between border-b border-ink-200 pb-3 text-xs">
              <div>
                <div className="font-display text-base font-bold text-ink-950">{settings.clinicName}</div>
                <div className="text-text-secondary">{settings.address}</div>
              </div>
              <div className="text-right font-mono">
                <div className="font-bold">{receiptInv.invoiceNumber}</div>
                <div className="text-text-muted">{formatDate(receiptInv.issuedAt)}</div>
              </div>
            </div>
            <div className="divide-y divide-ink-100 text-xs">
              {receiptInv.items.map((it) => (
                <div key={it.id} className="flex justify-between py-2">
                  <span>{it.description} × {it.quantity}</span>
                  <span className="font-semibold">{formatCurrency(it.quantity * it.unitPrice)}</span>
                </div>
              ))}
            </div>
            <div className="flex justify-between border-t border-ink-200 pt-3 text-sm font-bold text-ink-950">
              <span>Total</span>
              <span>{formatCurrency(receiptInv.totalAmount)}</span>
            </div>
            <div className="flex justify-between text-xs text-text-secondary">
              <span>Paid</span>
              <span className="text-status-success font-semibold">{formatCurrency(receiptInv.paidAmount)}</span>
            </div>
          </div>
        )}
      </Modal>

      {/* Request Follow-up Modal */}
      <Modal
        open={requestOpen}
        onClose={() => setRequestOpen(false)}
        title="Request a Follow-up Visit"
        description="Sends a request directly to the clinic follow-up queue."
        footer={
          <>
            <Button variant="ghost" onClick={() => setRequestOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleRequestFollowUp}>Submit Request</Button>
          </>
        }
      >
        <form onSubmit={handleRequestFollowUp} className="space-y-4">
          <Select
            label="Preferred Doctor"
            value={requestForm.doctorId}
            options={doctors.map((d) => ({ value: d.id, label: d.name }))}
            onChange={(e) => setRequestForm({ ...requestForm, doctorId: e.target.value })}
          />
          <Input
            label="Preferred Date"
            type="date"
            value={requestForm.dueDate}
            onChange={(e) => setRequestForm({ ...requestForm, dueDate: e.target.value })}
          />
          <Input
            label="Reason / Symptoms"
            placeholder="e.g. Review cough recovery or lab results"
            value={requestForm.reason}
            onChange={(e) => setRequestForm({ ...requestForm, reason: e.target.value })}
          />
        </form>
      </Modal>

      {/* Edit Own Contact Modal */}
      <Modal
        open={profileOpen}
        onClose={() => setProfileOpen(false)}
        title="Update Contact Details"
        description="Keep your phone, email, and emergency contact up to date."
        footer={
          <>
            <Button variant="ghost" onClick={() => setProfileOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleUpdateProfile}>Save Changes</Button>
          </>
        }
      >
        <form onSubmit={handleUpdateProfile} className="space-y-4">
          <Input label="Phone Number" value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} />
          <Input label="Email" type="email" value={profileForm.email} onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })} />
          <Input label="Address" value={profileForm.address} onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })} />
          <Input label="Emergency Contact" value={profileForm.emergencyContact} onChange={(e) => setProfileForm({ ...profileForm, emergencyContact: e.target.value })} />
        </form>
      </Modal>

      {/* Printable Rx Modal */}
      <Modal
        open={Boolean(printRx)}
        onClose={() => setPrintRx(null)}
        title="Prescription Copy"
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
        {printRx && (
          <div className="rounded-2xl border border-border-strong bg-white p-6 space-y-4 print-card">
            <div className="flex justify-between border-b border-ink-200 pb-3">
              <div>
                <div className="font-display text-lg font-bold text-ink-950">{settings.clinicName}</div>
                <div className="text-xs text-text-secondary">{settings.address}</div>
              </div>
              <div className="text-right font-mono text-xs">
                <div className="font-bold text-ink-950">{printRx.rxNumber}</div>
                <div className="text-text-muted">{formatDate(printRx.issuedAt)}</div>
              </div>
            </div>
            <div className="text-xs"><strong>Diagnosis:</strong> {printRx.diagnosisSummary}</div>
            <div className="divide-y divide-ink-100 text-xs">
              {printRx.items.map((it) => (
                <div key={it.id} className="flex justify-between py-2">
                  <span><strong>{it.brandName}</strong> ({it.strength}) — {it.pattern}, {it.mealInstruction}</span>
                  <span>{it.durationDays} days · Qty {it.totalQuantity}</span>
                </div>
              ))}
            </div>
            {printRx.specialInstructions && (
              <div className="text-xs text-text-secondary border-t border-ink-200 pt-3">
                <strong>Instructions:</strong> {printRx.specialInstructions}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Simulated Payment Modal */}
      <Modal
        open={Boolean(payInv)}
        onClose={() => setPayInv(null)}
        title={`Pay Demo Balance · ${payInv?.invoiceNumber ?? ''}`}
        description="Simulated payment for demo purposes — no real transaction is processed."
        footer={<Button variant="ghost" onClick={() => setPayInv(null)}>Cancel</Button>}
      >
        {payInv && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-bg-primary p-4 text-center">
              <div className="text-xs text-text-muted">Amount Due</div>
              <div className="font-display text-3xl font-bold text-ink-950 mt-1">
                {formatCurrency(Math.max(0, payInv.totalAmount - payInv.paidAmount - payInv.refundedAmount))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Button variant="mint" onClick={() => handleSimulatedPay('UPI')}>Simulate UPI Pay</Button>
              <Button variant="primary" onClick={() => handleSimulatedPay('Card')}>Simulate Card Pay</Button>
            </div>
          </div>
        )}
      </Modal>
      {/* Privacy, Consent & Data Rights Modal */}
      <Modal
        open={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
        title="Privacy, Consent & My Data"
        description="Export your records, review or withdraw consent, or submit a correction/deletion request."
        size="lg"
        footer={<Button variant="ghost" onClick={() => setPrivacyOpen(false)}>Close</Button>}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-bg-primary p-3.5 border border-border-subtle">
            <div className="text-xs">
              <div className="font-semibold text-ink-950">Download My Data (JSON)</div>
              <div className="text-text-muted">Includes profile, visits, prescriptions, medications, invoices, and consent history.</div>
            </div>
            <Button
              size="sm"
              variant="outline"
              leftIcon={<Download className="h-3.5 w-3.5" />}
              onClick={() => {
                if (!patient) return;
                const payload = {
                  exportedAt: new Date().toISOString(),
                  patient,
                  appointments: ownAppointments,
                  prescriptions: ownRx,
                  medicationSchedules: ownMeds,
                  invoices: ownInvoices,
                  followUps: ownFollowUps,
                  consents: ownConsents,
                  dataRightsRequests: ownRights,
                };
                const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
                const url = URL.createObjectURL(blob);
                const link = document.createElement('a');
                link.href = url;
                link.download = `${patient.patientCode}-my-data.json`;
                link.click();
                URL.revokeObjectURL(url);
              }}
            >
              Export JSON
            </Button>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-text-muted">Consent History</div>
            {ownConsents.length === 0 ? (
              <p className="text-xs text-text-muted">No consent records found.</p>
            ) : (
              ownConsents.map((c) => (
                <div key={c.id} className="rounded-xl border border-border-subtle p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-ink-950">{c.purpose}</span>
                    <Badge tone={c.status === 'Active' ? 'mint' : 'danger'}>{c.status}</Badge>
                  </div>
                  <div className="text-text-muted">Notice {c.noticeVersion} · {formatDate(c.grantedAt)}</div>
                  {c.status === 'Active' && (
                    <div className="flex flex-wrap items-end gap-2">
                      <div className="flex-1 min-w-[180px]">
                        <Input
                          label="Reason to withdraw"
                          placeholder="Optional reason"
                          value={withdrawReason}
                          onChange={(e) => setWithdrawReason(e.target.value)}
                        />
                      </div>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => {
                          if (!withdrawReason.trim()) return;
                          dispatch(withdrawConsent({ id: c.id, reason: withdrawReason.trim(), actor }));
                          setWithdrawReason('');
                        }}
                      >
                        Withdraw
                      </Button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!ownPatientId || !rightsDetails.trim()) return;
              dispatch(
                submitDataRightsRequest({
                  actor,
                  request: {
                    id: generateId('DRR').toLowerCase(),
                    patientId: ownPatientId,
                    type: rightsType,
                    status: 'Pending',
                    details: rightsDetails.trim(),
                    requestedAt: new Date().toISOString(),
                  },
                })
              );
              setRightsDetails('');
            }}
            className="space-y-2.5 border-t border-border-subtle pt-3"
          >
            <div className="text-xs font-semibold uppercase tracking-wider text-text-muted">
              Correction / Deletion Request (admin reviewed)
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <Select
                label="Type"
                value={rightsType}
                options={[
                  { value: 'Correction', label: 'Correction' },
                  { value: 'Deletion', label: 'Deletion' },
                ]}
                onChange={(e) => setRightsType(e.target.value as 'Correction' | 'Deletion')}
              />
              <div className="sm:col-span-2">
                <Input
                  label="Details"
                  placeholder="Describe the change or deletion request"
                  value={rightsDetails}
                  onChange={(e) => setRightsDetails(e.target.value)}
                />
              </div>
            </div>
            <div className="flex justify-end">
              <Button type="submit" size="sm" variant="primary">Submit Request</Button>
            </div>
          </form>

          {ownRights.length > 0 && (
            <div className="space-y-1.5 text-xs">
              {ownRights.map((r) => (
                <div key={r.id} className="flex items-center justify-between rounded-lg bg-bg-primary px-3 py-2">
                  <span><strong>{r.type}:</strong> {r.details}</span>
                  <Badge tone="neutral">{r.status}</Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
};
