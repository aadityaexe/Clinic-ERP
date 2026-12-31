import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  FolderOpen,
  Megaphone,
  Pill,
  Play,
  RotateCcw,
  Stethoscope,
  UserPlus,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import {
  addPatient,
  addWalkInToQueue,
  callNextPatient,
  checkInAppointment,
  updateQueueStatus,
} from '@/features/clinic/clinicSlice';
import { usePermission } from '@/permissions/usePermission';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, EmptyState, Input, MetricCard, Modal, SearchableSelect, Select, Tabs } from '@/components/common';
import { calculateAge, formatDate, formatDateTime, generateId } from '@/utils/formatters';
import {
  ACTIVE_QUEUE_STATUSES,
  compareQueueEntries,
  formatElapsedSince,
  selectNextWaitingEntry,
} from '@/utils/queueStateMachine';
import type { QueueEntry, QueuePriority, QueueStatus } from '@/types/domain';

function statusBadgeTone(status: QueueStatus): 'mint' | 'info' | 'success' | 'warning' | 'danger' | 'neutral' {
  switch (status) {
    case 'In Consultation':
      return 'mint';
    case 'Called':
      return 'info';
    case 'Completed':
      return 'success';
    case 'Skipped':
      return 'warning';
    case 'No Show':
    case 'Cancelled':
      return 'danger';
    default:
      return 'neutral';
  }
}

export const QueuePage: React.FC = () => {
  const {
    queue,
    appointments,
    patients,
    consultations,
    prescriptions,
    medicationSchedules,
    followUps,
    staff,
  } = useAppSelector((s) => s.clinic);
  const { actor, user, can } = usePermission();
  const dispatch = useAppDispatch();

  const todayYmd = format(new Date(), 'yyyy-MM-dd');
  const doctors = staff.filter((s) => s.role === 'doctor' && s.active);
  const isDoctor = user?.role === 'doctor';

  // Filters
  const [dateFilter, setDateFilter] = useState(todayYmd);
  const [doctorFilter, setDoctorFilter] = useState<string>(isDoctor && user ? user.id : 'all');
  const [statusFilter, setStatusFilter] = useState<string>('active');
  const [visitTypeFilter, setVisitTypeFilter] = useState<'all' | 'Appointment' | 'Walk-in'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Full-page Consultation Desk synced with URL query params for proper browser Back/Forward history
  const [searchParams, setSearchParams] = useSearchParams();
  const deskQueueId = searchParams.get('desk');
  const deskOpen = Boolean(deskQueueId);
  const deskTab = searchParams.get('tab') || 'overview';
  const [selectedQueueId, setSelectedQueueId] = useState<string | null>(deskQueueId);

  const setDeskTab = (nextTab: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('tab', nextTab);
    setSearchParams(next, { replace: true });
  };

  const closeConsultationDesk = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('desk');
    next.delete('tab');
    setSearchParams(next);
  };

  // Action Modals
  const [checkInOpen, setCheckInOpen] = useState(false);
  const [checkInAptId, setCheckInAptId] = useState('');
  const [checkInPriority, setCheckInPriority] = useState<QueuePriority>('Normal');

  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkInMode, setWalkInMode] = useState<'existing' | 'new'>('existing');
  const [walkInPatientId, setWalkInPatientId] = useState(patients[0]?.id ?? '');
  const [walkInDoctorId, setWalkInDoctorId] = useState(
    isDoctor && user ? user.id : doctors[0]?.id ?? ''
  );
  const [walkInReason, setWalkInReason] = useState('');
  const [walkInPriority, setWalkInPriority] = useState<QueuePriority>('Normal');
  const [newPatientForm, setNewPatientForm] = useState({
    fullName: '',
    phone: '',
    dob: '1990-01-01',
    gender: 'Male' as 'Male' | 'Female' | 'Other',
  });

  // Reason-required confirmation modal (Skip / No Show / Cancel)
  const [reasonModal, setReasonModal] = useState<{
    entry: QueueEntry;
    targetStatus: 'Skipped' | 'No Show' | 'Cancelled';
  } | null>(null);
  const [actionReason, setActionReason] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };

  // Queue scoped by date & doctor
  const sessionQueue = useMemo(() => {
    return queue
      .filter((q) => (q.sessionDate ?? todayYmd) === dateFilter)
      .filter((q) => doctorFilter === 'all' || q.doctorId === doctorFilter)
      .sort(compareQueueEntries);
  }, [queue, dateFilter, doctorFilter, todayYmd]);

  const waitingCount = sessionQueue.filter((q) => q.status === 'Waiting').length;
  const calledCount = sessionQueue.filter((q) => q.status === 'Called').length;
  const inConsultEntries = sessionQueue.filter((q) => q.status === 'In Consultation');
  const completedCount = sessionQueue.filter((q) => q.status === 'Completed').length;

  const filteredQueue = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessionQueue.filter((entry) => {
      if (statusFilter === 'active' && !ACTIVE_QUEUE_STATUSES.has(entry.status)) return false;
      if (statusFilter !== 'all' && statusFilter !== 'active' && entry.status !== statusFilter) {
        return false;
      }
      const entryType = entry.visitType ?? (entry.appointmentId ? 'Appointment' : 'Walk-in');
      if (visitTypeFilter !== 'all' && entryType !== visitTypeFilter) return false;
      if (!q) return true;
      const pat = patients.find((p) => p.id === entry.patientId);
      return (
        String(entry.tokenNumber).includes(q) ||
        `#${entry.tokenNumber}`.includes(q) ||
        (pat?.fullName.toLowerCase().includes(q) ?? false) ||
        (pat?.patientCode.toLowerCase().includes(q) ?? false)
      );
    });
  }, [sessionQueue, statusFilter, visitTypeFilter, searchQuery, patients]);

  // Eligible appointments to check in (not cancelled/no-show/completed/already queued)
  const checkInCandidates = useMemo(() => {
    return appointments.filter(
      (a) =>
        a.date === dateFilter &&
        a.status !== 'Cancelled' &&
        a.status !== 'No Show' &&
        a.status !== 'Completed' &&
        !queue.some((q) => q.appointmentId === a.id)
    );
  }, [appointments, queue, dateFilter]);

  const targetDoctorForCallNext =
    doctorFilter !== 'all' ? doctorFilter : isDoctor && user ? user.id : doctors[0]?.id ?? '';
  const nextWaiting = targetDoctorForCallNext
    ? selectNextWaitingEntry(queue, targetDoctorForCallNext, dateFilter)
    : undefined;

  const focusedEntry =
    inConsultEntries.find((q) => q.id === (deskQueueId ?? selectedQueueId)) ??
    inConsultEntries[0] ??
    null;
  const focusedPatient = focusedEntry
    ? patients.find((p) => p.id === focusedEntry.patientId)
    : undefined;
  const focusedDoctor = focusedEntry
    ? staff.find((s) => s.id === focusedEntry.doctorId)
    : undefined;
  const focusedAppointment = focusedEntry?.appointmentId
    ? appointments.find((a) => a.id === focusedEntry.appointmentId)
    : undefined;
  const focusedConsults = focusedPatient
    ? consultations.filter((c) => c.patientId === focusedPatient.id)
    : [];
  const focusedRx = focusedPatient
    ? prescriptions.filter((r) => r.patientId === focusedPatient.id)
    : [];
  const focusedMeds = focusedPatient
    ? medicationSchedules.filter((m) => m.patientId === focusedPatient.id)
    : [];
  const focusedFollowUps = focusedPatient
    ? followUps.filter((f) => f.patientId === focusedPatient.id)
    : [];
  const focusedDocs = focusedPatient?.documents ?? [];
  const latestConsult = focusedConsults[0];

  const openConsultationDesk = (entry: QueueEntry) => {
    setSelectedQueueId(entry.id);
    const next = new URLSearchParams(searchParams);
    next.set('desk', entry.id);
    next.set('tab', 'overview');
    setSearchParams(next);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleCheckInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!checkInAptId) {
      setModalError('Select an appointment to check in.');
      return;
    }
    setModalError(null);
    dispatch(checkInAppointment({ appointmentId: checkInAptId, priority: checkInPriority, actor }));
    setCheckInOpen(false);
    setCheckInAptId('');
    showFeedback('Patient checked in and token assigned.');
  };

  const handleWalkInSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!walkInDoctorId) {
      setModalError('Select an active doctor.');
      return;
    }
    let resolvedPatientId = walkInPatientId;
    if (walkInMode === 'new') {
      if (!newPatientForm.fullName.trim() || !newPatientForm.phone.trim()) {
        setModalError('Patient name and phone are required.');
        return;
      }
      const newId = generateId('pat').toLowerCase();
      dispatch(
        addPatient({
          actor,
          patient: {
            id: newId,
            patientCode: `NXM-2026-0${patients.length + 101}`,
            fullName: newPatientForm.fullName.trim(),
            dob: newPatientForm.dob,
            gender: newPatientForm.gender,
            bloodGroup: 'Unknown',
            phone: newPatientForm.phone.trim(),
            email: '',
            address: 'Walk-in registration',
            emergencyContact: 'Not provided',
            allergies: [],
            chronicConditions: [],
            registeredAt: todayYmd,
            assignedDoctorId: walkInDoctorId,
            documents: [],
            status: 'Active',
          },
        })
      );
      resolvedPatientId = newId;
    } else if (!resolvedPatientId) {
      setModalError('Select an existing patient.');
      return;
    }

    setModalError(null);
    dispatch(
      addWalkInToQueue({
        patientId: resolvedPatientId,
        doctorId: walkInDoctorId,
        visitReason: walkInReason.trim() || undefined,
        priority: walkInPriority,
        sessionDate: dateFilter,
        actor,
      })
    );
    setWalkInOpen(false);
    setWalkInReason('');
    setNewPatientForm({ fullName: '', phone: '', dob: '1990-01-01', gender: 'Male' });
    showFeedback('Walk-in patient added to waiting queue.');
  };

  const handleReasonConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reasonModal) return;
    if (!actionReason.trim()) {
      setModalError('Please enter a brief reason.');
      return;
    }
    setModalError(null);
    dispatch(
      updateQueueStatus({
        id: reasonModal.entry.id,
        status: reasonModal.targetStatus,
        reason: actionReason.trim(),
        actor,
      })
    );
    showFeedback(`Token #${reasonModal.entry.tokenNumber} marked as ${reasonModal.targetStatus}.`);
    setReasonModal(null);
    setActionReason('');
  };

  // ── FULL-PAGE ACTIVE CONSULTATION DESK ──
  if (deskOpen && focusedEntry && focusedPatient) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={closeConsultationDesk}
            className="group inline-flex items-center gap-2 rounded-full border border-border-subtle bg-white px-4 py-2 text-xs font-semibold text-ink-900 shadow-2xs transition-all duration-150 hover:border-ink-950/25 hover:bg-ink-50 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5 text-text-secondary transition-transform duration-150 group-hover:-translate-x-0.5 group-hover:text-ink-950" />
            Back to Queue & Token Board
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="dark">Token #{focusedEntry.tokenNumber}</Badge>
            <Badge tone="mint" dot>In Consultation</Badge>
            <Badge tone="neutral">
              <Clock className="h-3 w-3 mr-1" />
              In room {formatElapsedSince(focusedEntry.consultationStartedAt ?? focusedEntry.checkInTime)}
            </Badge>
            {isDoctor && can('queue:write:clinic') && (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
                onClick={() => {
                  dispatch(updateQueueStatus({ id: focusedEntry.id, status: 'Completed', actor }));
                  closeConsultationDesk();
                  setSelectedQueueId(null);
                  showFeedback(`Consultation completed for Token #${focusedEntry.tokenNumber}.`);
                }}
              >
                Mark Complete
              </Button>
            )}
          </div>
        </div>

        <Card variant="dark" padding="lg" className="relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-mint-300/15 blur-3xl"
          />
          <div className="relative z-10 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2">
              <div className="font-mono text-caption uppercase tracking-[0.16em] text-mint-300">
                {focusedPatient.patientCode} · {focusedDoctor?.name ?? 'Physician'} · Check-in {focusedEntry.checkInTime}
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-white leading-tight">
                {focusedPatient.fullName}
              </h1>
              <p className="text-xs sm:text-sm text-white/75">
                {calculateAge(focusedPatient.dob)} yrs · {focusedPatient.gender} · Blood Group{' '}
                <strong className="text-white">{focusedPatient.bloodGroup}</strong> · {focusedPatient.phone}
              </p>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {focusedPatient.allergies.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-red-500/20 border border-red-400/35 px-2.5 py-0.5 text-caption font-semibold text-red-100">
                    <AlertTriangle className="h-3 w-3" />
                    Allergy Alert: {focusedPatient.allergies.join(', ')}
                  </span>
                )}
                {focusedPatient.chronicConditions.map((c) => (
                  <span key={c} className="rounded-full bg-white/10 px-2.5 py-0.5 text-caption text-white/85">
                    {c}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {can('prescriptions:write:clinic') && (
                <Link to={`/prescriptions?patientId=${focusedPatient.id}`}>
                  <Button variant="mint" size="sm" leftIcon={<FileText className="h-4 w-4" />}>
                    Write Prescription
                  </Button>
                </Link>
              )}
              {can('consultations:write:clinic') && (
                <Link to={`/consultations?patientId=${focusedPatient.id}`}>
                  <Button
                    variant="outline"
                    size="sm"
                    className="border-white/25 bg-white/10 text-white hover:bg-white/20"
                    leftIcon={<Stethoscope className="h-4 w-4" />}
                  >
                    New EMR Note
                  </Button>
                </Link>
              )}
              <Link to={`/patients/${focusedPatient.id}`}>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-white/25 bg-white/10 text-white hover:bg-white/20"
                  leftIcon={<ArrowUpRight className="h-4 w-4" />}
                >
                  Open Full Chart
                </Button>
              </Link>
            </div>
          </div>
          {!isDoctor && (
            <div className="relative z-10 mt-3 pt-3 border-t border-white/10 text-caption text-white/65">
              Read-only clinical view — only the assigned doctor can write EMR/Rx or complete the consultation.
            </div>
          )}
        </Card>

        <Tabs
          activeTab={deskTab}
          onChange={setDeskTab}
          tabs={[
            { id: 'overview', label: 'Overview' },
            ...(can('consultations:read:clinic')
              ? [{ id: 'history', label: 'EMR History', count: focusedConsults.length }]
              : []),
            ...(can('prescriptions:read:clinic')
              ? [{ id: 'rx', label: 'Old Rx & Meds', count: focusedRx.length }]
              : []),
            { id: 'reports', label: 'Old Reports', count: focusedDocs.length },
            { id: 'followups', label: 'Follow-ups', count: focusedFollowUps.length },
            { id: 'audit', label: 'Token History', count: focusedEntry.statusHistory?.length ?? 0 },
          ]}
        />

        {deskTab === 'overview' && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
              {can('consultations:read:clinic') && (
                <button
                  type="button"
                  onClick={() => setDeskTab('history')}
                  className="rounded-2xl border border-border-subtle bg-white p-4 text-left shadow-[var(--shadow-card)] hover:border-ink-950/30 transition-colors cursor-pointer"
                >
                  <div className="text-caption font-semibold uppercase tracking-wider text-text-muted">EMR Notes</div>
                  <div className="font-display text-2xl font-bold text-ink-950 mt-1">{focusedConsults.length}</div>
                  <div className="text-caption font-semibold text-mint-700 mt-0.5">Open history →</div>
                </button>
              )}
              {can('prescriptions:read:clinic') && (
                <button
                  type="button"
                  onClick={() => setDeskTab('rx')}
                  className="rounded-2xl border border-border-subtle bg-white p-4 text-left shadow-[var(--shadow-card)] hover:border-ink-950/30 transition-colors cursor-pointer"
                >
                  <div className="text-caption font-semibold uppercase tracking-wider text-text-muted">Old Rx</div>
                  <div className="font-display text-2xl font-bold text-ink-950 mt-1">{focusedRx.length}</div>
                  <div className="text-caption font-semibold text-mint-700 mt-0.5">View meds →</div>
                </button>
              )}
              <button
                type="button"
                onClick={() => setDeskTab('reports')}
                className="rounded-2xl border border-border-subtle bg-white p-4 text-left shadow-[var(--shadow-card)] hover:border-ink-950/30 transition-colors cursor-pointer"
              >
                <div className="text-caption font-semibold uppercase tracking-wider text-text-muted">Old Reports</div>
                <div className="font-display text-2xl font-bold text-ink-950 mt-1">{focusedDocs.length}</div>
                <div className="text-caption font-semibold text-mint-700 mt-0.5">See reports →</div>
              </button>
              <button
                type="button"
                onClick={() => setDeskTab('followups')}
                className="rounded-2xl border border-border-subtle bg-white p-4 text-left shadow-[var(--shadow-card)] hover:border-ink-950/30 transition-colors cursor-pointer"
              >
                <div className="text-caption font-semibold uppercase tracking-wider text-text-muted">Follow-ups</div>
                <div className="font-display text-2xl font-bold text-ink-950 mt-1">{focusedFollowUps.length}</div>
                <div className="text-caption font-semibold text-mint-700 mt-0.5">Review plan →</div>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <Card padding="lg" className="space-y-3">
                <h2 className="font-display text-base font-bold text-ink-950">Visit & Patient Details</h2>
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
                  <div>
                    <dt className="text-text-muted">Visit Reason</dt>
                    <dd className="mt-0.5 font-semibold text-ink-950">
                      {focusedEntry.visitReason ?? focusedAppointment?.reason ?? 'General consultation'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-text-muted">Emergency Contact</dt>
                    <dd className="mt-0.5 font-semibold text-ink-950">{focusedPatient.emergencyContact}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-text-muted">Address</dt>
                    <dd className="mt-0.5 font-medium text-ink-950">{focusedPatient.address}</dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-text-muted">Chronic Conditions</dt>
                    <dd className="mt-0.5 font-semibold text-ink-950">
                      {focusedPatient.chronicConditions.length > 0
                        ? focusedPatient.chronicConditions.join(', ')
                        : 'None recorded'}
                    </dd>
                  </div>
                </dl>
              </Card>

              {can('consultations:read:clinic') && (
                <Card padding="lg" className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-base font-bold text-ink-950">Latest Recorded Vitals</h2>
                    <span className="text-caption text-text-muted">
                      {latestConsult ? formatDate(latestConsult.date) : 'No record'}
                    </span>
                  </div>
                  {latestConsult ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                      <div className="rounded-xl bg-bg-primary p-3">
                        <div className="text-text-muted">Blood Pressure</div>
                        <div className="font-display text-base font-bold text-ink-950">{latestConsult.vitals.bloodPressure ?? 'Not recorded'}</div>
                      </div>
                      <div className="rounded-xl bg-bg-primary p-3">
                        <div className="text-text-muted">Heart Rate</div>
                        <div className="font-display text-base font-bold text-ink-950">{latestConsult.vitals.heartRate !== undefined ? `${latestConsult.vitals.heartRate} bpm` : 'Not recorded'}</div>
                      </div>
                      <div className="rounded-xl bg-bg-primary p-3">
                        <div className="text-text-muted">Temperature</div>
                        <div className="font-display text-base font-bold text-ink-950">{latestConsult.vitals.temperatureF !== undefined ? `${latestConsult.vitals.temperatureF} °F` : 'Not recorded'}</div>
                      </div>
                      <div className="rounded-xl bg-bg-primary p-3">
                        <div className="text-text-muted">SpO2</div>
                        <div className="font-display text-base font-bold text-ink-950">{latestConsult.vitals.spO2 !== undefined ? `${latestConsult.vitals.spO2}%` : 'Not recorded'}</div>
                      </div>
                      <div className="rounded-xl bg-bg-primary p-3">
                        <div className="text-text-muted">Weight</div>
                        <div className="font-display text-base font-bold text-ink-950">{latestConsult.vitals.weightKg !== undefined ? `${latestConsult.vitals.weightKg} kg` : 'Not recorded'}</div>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-text-muted">No vitals recorded yet.</p>
                  )}
                </Card>
              )}
            </div>
          </div>
        )}

        {deskTab === 'history' && can('consultations:read:clinic') && (
          <div className="space-y-3">
            {focusedConsults.length === 0 ? (
              <Card padding="lg" className="text-center text-xs text-text-muted">No prior consultations recorded.</Card>
            ) : (
              focusedConsults.map((c) => (
                <Card key={c.id} padding="lg" className="space-y-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-bold text-ink-950">{c.diagnosis}</h3>
                      <p className="text-xs text-text-secondary">{formatDate(c.date)} · {c.chiefComplaint}</p>
                    </div>
                    <Badge tone="mint">{c.signed ? 'Signed EMR' : 'Draft'}</Badge>
                  </div>
                  <p className="text-text-secondary leading-relaxed">{c.examinationNotes}</p>
                  <div className="rounded-xl bg-mint-50 border border-mint-200/70 px-3.5 py-2.5 text-xs text-ink-950">
                    <strong>Plan:</strong> {c.treatmentPlan}
                  </div>
                </Card>
              ))
            )}
          </div>
        )}

        {deskTab === 'rx' && can('prescriptions:read:clinic') && (
          <div className="space-y-4">
            {focusedMeds.length > 0 && (
              <Card padding="lg" className="space-y-3">
                <div className="text-xs font-semibold uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                  <Pill className="h-3.5 w-3.5 text-mint-700" /> Active Medication Schedules
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {focusedMeds.map((m) => (
                    <div key={m.id} className="flex items-center justify-between rounded-xl border border-border-subtle bg-bg-primary/60 px-3.5 py-3 text-xs">
                      <div>
                        <div className="font-semibold text-sm text-ink-950">{m.medicineName} ({m.strength})</div>
                        <div className="text-text-muted">{m.pattern} · {m.mealInstruction} · {m.durationDays}d</div>
                      </div>
                      <Badge tone="mint">
                        {m.actualRemainingUnits !== null ? `${m.actualRemainingUnits} left` : 'Unconfirmed'}
                      </Badge>
                    </div>
                  ))}
                </div>
              </Card>
            )}
            <div className="space-y-3">
              {focusedRx.length === 0 ? (
                <Card padding="lg" className="text-center text-xs text-text-muted">No prior prescriptions.</Card>
              ) : (
                focusedRx.map((rx) => (
                  <Card key={rx.id} padding="lg" className="space-y-3 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-ink-950">{rx.rxNumber}</span>
                        <Badge tone="dark">v{rx.version}</Badge>
                        <span className="text-xs text-text-muted">{formatDate(rx.issuedAt)}</span>
                      </div>
                      <Badge tone="mint">{rx.status}</Badge>
                    </div>
                    <p className="text-xs text-text-secondary">{rx.diagnosisSummary}</p>
                    <div className="divide-y divide-border-subtle">
                      {rx.items.map((it) => (
                        <div key={it.id} className="flex flex-wrap justify-between py-2 gap-2 text-xs">
                          <span><strong className="text-ink-950">{it.brandName}</strong> ({it.genericName} · {it.strength})</span>
                          <span className="text-text-muted">{it.pattern} · {it.mealInstruction} · {it.durationDays}d · Qty {it.totalQuantity}</span>
                        </div>
                      ))}
                    </div>
                  </Card>
                ))
              )}
            </div>
          </div>
        )}

        {deskTab === 'reports' && (
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
            {focusedDocs.length === 0 ? (
              <Card padding="lg" className="md:col-span-2 text-center text-xs text-text-muted">
                No lab reports or imaging documents uploaded yet.
              </Card>
            ) : (
              focusedDocs.map((doc) => (
                <Card key={doc.id} padding="lg" className="flex flex-col justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-mint-50 text-mint-700">
                      <FolderOpen className="h-5 w-5" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-sm text-ink-950">{doc.title}</span>
                        <Badge tone="neutral">{doc.category}</Badge>
                      </div>
                      <p className="text-xs text-text-secondary">{doc.notes || 'No remarks recorded.'}</p>
                      <div className="text-caption text-text-muted">{formatDate(doc.uploadedAt)} · {doc.fileSize} · By {doc.uploadedBy}</div>
                    </div>
                  </div>
                  <div className="flex justify-end border-t border-border-subtle pt-3">
                    <Link to={`/patients/${focusedPatient.id}`}>
                      <Button size="sm" variant="outline" leftIcon={<Eye className="h-3.5 w-3.5" />}>
                        Open in Full Chart
                      </Button>
                    </Link>
                  </div>
                </Card>
              ))
            )}
          </div>
        )}

        {deskTab === 'followups' && (
          <div className="space-y-3">
            {focusedFollowUps.length === 0 ? (
              <Card padding="lg" className="text-center text-xs text-text-muted">No follow-ups scheduled.</Card>
            ) : (
              focusedFollowUps.map((fu) => (
                <Card key={fu.id} padding="md" className="flex items-center justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <CalendarDays className="h-4 w-4 text-mint-700 mt-0.5 shrink-0" />
                    <div>
                      <div className="font-semibold text-sm text-ink-950">{fu.reason}</div>
                      <div className="text-xs text-text-muted mt-0.5">Due {formatDate(fu.dueDate)} · {fu.channel}</div>
                    </div>
                  </div>
                  <Badge tone={fu.status === 'Overdue' ? 'danger' : 'mint'}>{fu.status}</Badge>
                </Card>
              ))
            )}
          </div>
        )}

        {deskTab === 'audit' && (
          <Card padding="lg" className="space-y-2.5">
            <h2 className="font-display text-base font-bold text-ink-950">Token Lifecycle History</h2>
            {(focusedEntry.statusHistory ?? []).length === 0 ? (
              <p className="text-xs text-text-muted">No transition history recorded.</p>
            ) : (
              <div className="divide-y divide-border-subtle">
                {focusedEntry.statusHistory?.map((h, i) => (
                  <div key={`${h.at}-${i}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={statusBadgeTone(h.to)}>{h.from ? `${h.from} → ${h.to}` : h.to}</Badge>
                      <span className="font-medium text-ink-950">{h.by}</span>
                      {h.reason && <span className="text-text-muted">· {h.reason}</span>}
                    </div>
                    <span className="text-caption text-text-muted">{formatDateTime(h.at)}</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}
      </div>
    );
  }

  // ── MAIN QUEUE & TOKENS PAGE ──
  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Live Flow"
        title="Queue & Token Board"
        description="Predictable, validated outpatient check-in, calling, and consultation tracking across reception and doctors."
        actions={
          can('queue:write:clinic') && (
            <>
              <Button
                variant="outline"
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
                onClick={() => {
                  setCheckInAptId(checkInCandidates[0]?.id ?? '');
                  setModalError(null);
                  setCheckInOpen(true);
                }}
              >
                Check In Appointment
              </Button>
              <Button
                variant="secondary"
                leftIcon={<UserPlus className="h-4 w-4" />}
                onClick={() => {
                  setWalkInMode('existing');
                  setWalkInPatientId(patients[0]?.id ?? '');
                  setModalError(null);
                  setWalkInOpen(true);
                }}
              >
                Add Walk-in
              </Button>
              <Button
                variant="primary"
                disabled={!nextWaiting}
                leftIcon={<Megaphone className="h-4 w-4" />}
                onClick={() => {
                  if (!targetDoctorForCallNext || !nextWaiting) return;
                  dispatch(
                    callNextPatient({
                      doctorId: targetDoctorForCallNext,
                      sessionDate: dateFilter,
                      actor,
                    })
                  );
                  showFeedback(`Token #${nextWaiting.tokenNumber} called.`);
                }}
              >
                Call Next Patient
              </Button>
            </>
          )
        }
      />

      {feedback && (
        <div role="status" className="rounded-xl border border-mint-200 bg-mint-50 px-3.5 py-2 text-xs font-medium text-mint-700">
          ✓ {feedback}
        </div>
      )}

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <MetricCard
          variant="mint"
          label="Waiting Patients"
          value={waitingCount}
          sublabel="In priority + token order"
          icon={<Clock className="h-4 w-4" />}
        />
        <MetricCard
          label="Currently Called"
          value={calledCount}
          sublabel="Ready to enter room"
          icon={<Megaphone className="h-4 w-4" />}
        />
        <MetricCard
          variant="dark"
          label="In Consultation"
          value={inConsultEntries.length}
          sublabel={focusedPatient ? `Active: ${focusedPatient.fullName}` : 'No active consult'}
          icon={<Stethoscope className="h-4 w-4" />}
        />
        <MetricCard
          label="Completed Today"
          value={completedCount}
          sublabel={`Date: ${dateFilter}`}
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
      </div>

      {/* Active Consultation Spotlight */}
      {focusedEntry && focusedPatient && (
        <Card
          variant="dark"
          padding="md"
          className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="mint" dot>In Consultation</Badge>
              <span className="font-mono text-xs text-mint-300">Token #{focusedEntry.tokenNumber}</span>
              <span className="text-xs text-white/65">
                · In room {formatElapsedSince(focusedEntry.consultationStartedAt ?? focusedEntry.checkInTime)}
              </span>
            </div>
            <div className="font-display text-xl font-bold text-white">{focusedPatient.fullName}</div>
            <div className="text-xs text-white/75">
              {focusedDoctor?.name} · {focusedEntry.visitReason ?? focusedAppointment?.reason ?? 'Outpatient consultation'}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="mint"
              size="sm"
              leftIcon={<Eye className="h-4 w-4" />}
              onClick={() => openConsultationDesk(focusedEntry)}
            >
              Open Full Patient Desk
            </Button>
            {isDoctor && can('queue:write:clinic') && (
              <Button
                variant="outline"
                size="sm"
                className="border-white/25 bg-white/10 text-white hover:bg-white/20"
                leftIcon={<CheckCircle2 className="h-4 w-4" />}
                onClick={() => {
                  dispatch(updateQueueStatus({ id: focusedEntry.id, status: 'Completed', actor }));
                  showFeedback(`Consultation completed for Token #${focusedEntry.tokenNumber}.`);
                }}
              >
                Complete
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* Search & Filters */}
      <Card padding="md" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <Input
            label="Search Patient or Token"
            placeholder="Search by name, ID, or #token"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <Select
          label="Status"
          value={statusFilter}
          options={[
            { value: 'active', label: 'Active Queue' },
            { value: 'all', label: 'All (Incl. History)' },
            { value: 'Waiting', label: 'Waiting' },
            { value: 'Called', label: 'Called' },
            { value: 'In Consultation', label: 'In Consultation' },
            { value: 'Skipped', label: 'Skipped' },
            { value: 'No Show', label: 'No Show' },
            { value: 'Completed', label: 'Completed' },
            { value: 'Cancelled', label: 'Cancelled' },
          ]}
          onChange={(e) => setStatusFilter(e.target.value)}
        />
        <Select
          label="Visit Type"
          value={visitTypeFilter}
          options={[
            { value: 'all', label: 'All Types' },
            { value: 'Appointment', label: 'Appointment' },
            { value: 'Walk-in', label: 'Walk-in' },
          ]}
          onChange={(e) => setVisitTypeFilter(e.target.value as 'all' | 'Appointment' | 'Walk-in')}
        />
        <Input
          label="Service Date"
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
        />
      </Card>

      {/* Doctor Filter Pills */}
      {!isDoctor && doctors.length > 1 && (
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDoctorFilter('all')}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
              doctorFilter === 'all'
                ? 'bg-ink-950 text-white'
                : 'bg-white border border-border-subtle text-text-secondary hover:text-ink-950'
            }`}
          >
            All Doctors
          </button>
          {doctors.map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => setDoctorFilter(d.id)}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold cursor-pointer ${
                doctorFilter === d.id
                  ? 'bg-ink-950 text-white'
                  : 'bg-white border border-border-subtle text-text-secondary hover:text-ink-950'
              }`}
            >
              {d.name}
            </button>
          ))}
        </div>
      )}

      {/* Main Queue: Empty State */}
      {filteredQueue.length === 0 ? (
        <EmptyState
          title="No queue entries match your filters"
          description="Check in an appointment, add a walk-in patient, or switch the status/date filter to view historical tokens."
        />
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="grid grid-cols-1 gap-3 md:hidden">
            {filteredQueue.map((entry) => {
              const pat = patients.find((p) => p.id === entry.patientId);
              const entryType = entry.visitType ?? (entry.appointmentId ? 'Appointment' : 'Walk-in');
              const isInConsult = entry.status === 'In Consultation';
              return (
                <Card
                  key={entry.id}
                  padding="md"
                  className={`space-y-2.5 ${isInConsult ? 'border-mint-400 ring-1 ring-mint-200' : ''}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className={`flex h-10 w-10 items-center justify-center rounded-xl font-display text-sm font-bold ${isInConsult ? 'bg-mint-300 text-ink-950' : 'bg-ink-950 text-mint-300'}`}>
                        #{entry.tokenNumber}
                      </div>
                      <div>
                        <div className="font-semibold text-sm text-ink-950">{pat?.fullName ?? 'Patient'}</div>
                        <div className="text-caption text-text-muted">{entryType} · {entry.checkInTime}</div>
                      </div>
                    </div>
                    <Badge tone={statusBadgeTone(entry.status)} dot>{entry.status}</Badge>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
                    <span>Wait: {entry.status === 'Completed' ? 'Done' : formatElapsedSince(entry.checkedInAt ?? entry.checkInTime)}</span>
                    {entry.priority !== 'Normal' && <Badge tone="warning">{entry.priority}</Badge>}
                  </div>
                  {entry.statusReason && (
                    <div className="text-caption text-text-muted">Note: {entry.statusReason}</div>
                  )}
                  <div className="flex flex-wrap gap-1.5 pt-2 border-t border-border-subtle">
                    {isInConsult && (
                      <Button size="sm" variant="mint" onClick={() => openConsultationDesk(entry)}>
                        Open Desk
                      </Button>
                    )}
                    {can('queue:write:clinic') && entry.status === 'Waiting' && (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          dispatch(updateQueueStatus({ id: entry.id, status: 'Called', actor }));
                          showFeedback(`Token #${entry.tokenNumber} called.`);
                        }}
                      >
                        Call
                      </Button>
                    )}
                    {isDoctor && can('queue:write:clinic') && entry.status === 'Called' && (
                      <Button
                        size="sm"
                        variant="mint"
                        onClick={() => {
                          dispatch(updateQueueStatus({ id: entry.id, status: 'In Consultation', actor }));
                          showFeedback(`Consultation started for Token #${entry.tokenNumber}.`);
                        }}
                      >
                        Start
                      </Button>
                    )}
                    {isDoctor && can('queue:write:clinic') && isInConsult && (
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          dispatch(updateQueueStatus({ id: entry.id, status: 'Completed', actor }));
                          showFeedback(`Consultation completed for Token #${entry.tokenNumber}.`);
                        }}
                      >
                        Complete
                      </Button>
                    )}
                    {can('queue:write:clinic') && (entry.status === 'Skipped' || entry.status === 'No Show') && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          dispatch(updateQueueStatus({ id: entry.id, status: 'Waiting', actor }));
                          showFeedback(`Token #${entry.tokenNumber} returned to waiting queue.`);
                        }}
                      >
                        Reactivate
                      </Button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>

          {/* Desktop Queue Table */}
          <Card padding="none" className="hidden md:block overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead className="border-b border-border-subtle bg-bg-primary/70 text-caption font-semibold uppercase tracking-wider text-text-muted">
                  <tr>
                    <th className="px-5 py-3.5">Token</th>
                    <th className="px-4 py-3.5">Patient</th>
                    <th className="px-4 py-3.5">Visit Type</th>
                    <th className="px-4 py-3.5">Check-in</th>
                    <th className="px-4 py-3.5">Wait Time</th>
                    <th className="px-4 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {filteredQueue.map((entry) => {
                    const pat = patients.find((p) => p.id === entry.patientId);
                    const entryType = entry.visitType ?? (entry.appointmentId ? 'Appointment' : 'Walk-in');
                    const isInConsult = entry.status === 'In Consultation';
                    return (
                      <tr
                        key={entry.id}
                        className={`transition-colors ${isInConsult ? 'bg-mint-50/45 hover:bg-mint-50/80' : 'hover:bg-bg-primary/40'}`}
                      >
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-2">
                            <span className={`inline-flex h-8 w-8 items-center justify-center rounded-xl font-display text-xs font-bold ${isInConsult ? 'bg-mint-300 text-ink-950' : 'bg-ink-950 text-mint-300'}`}>
                              #{entry.tokenNumber}
                            </span>
                            {entry.priority !== 'Normal' && (
                              <Badge tone={entry.priority === 'Emergency' ? 'danger' : 'warning'}>
                                {entry.priority}
                              </Badge>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-sm text-ink-950">{pat?.fullName ?? 'Patient'}</div>
                          <div className="text-caption text-text-muted">{pat?.patientCode}</div>
                          {entry.statusReason && (
                            <div className="text-caption text-status-warning mt-0.5">Reason: {entry.statusReason}</div>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge tone={entryType === 'Walk-in' ? 'info' : 'neutral'}>{entryType}</Badge>
                        </td>
                        <td className="px-4 py-3.5 font-medium text-ink-950">{entry.checkInTime}</td>
                        <td className="px-4 py-3.5 text-text-secondary">
                          {entry.status === 'Completed' || entry.status === 'Cancelled'
                            ? '—'
                            : formatElapsedSince(entry.checkedInAt ?? entry.checkInTime)}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge tone={statusBadgeTone(entry.status)} dot>{entry.status}</Badge>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex flex-wrap justify-end items-center gap-1.5">
                            {isInConsult && (
                              <Button
                                size="sm"
                                variant="mint"
                                leftIcon={<Eye className="h-3.5 w-3.5" />}
                                onClick={() => openConsultationDesk(entry)}
                              >
                                Open Desk
                              </Button>
                            )}
                            {can('queue:write:clinic') && entry.status === 'Waiting' && (
                              <Button
                                size="sm"
                                variant="primary"
                                leftIcon={<Play className="h-3 w-3" />}
                                onClick={() => {
                                  dispatch(updateQueueStatus({ id: entry.id, status: 'Called', actor }));
                                  showFeedback(`Token #${entry.tokenNumber} called.`);
                                }}
                              >
                                Call
                              </Button>
                            )}
                            {isDoctor && can('queue:write:clinic') && entry.status === 'Called' && (
                              <Button
                                size="sm"
                                variant="mint"
                                onClick={() => {
                                  dispatch(updateQueueStatus({ id: entry.id, status: 'In Consultation', actor }));
                                  setSelectedQueueId(entry.id);
                                  showFeedback(`Consultation started for Token #${entry.tokenNumber}.`);
                                }}
                              >
                                Start Consult
                              </Button>
                            )}
                            {isDoctor && can('queue:write:clinic') && isInConsult && (
                              <Button
                                size="sm"
                                variant="primary"
                                leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                                onClick={() => {
                                  dispatch(updateQueueStatus({ id: entry.id, status: 'Completed', actor }));
                                  showFeedback(`Consultation completed for Token #${entry.tokenNumber}.`);
                                }}
                              >
                                Complete
                              </Button>
                            )}
                            {can('queue:write:clinic') && (entry.status === 'Skipped' || entry.status === 'No Show') && (
                              <Button
                                size="sm"
                                variant="outline"
                                leftIcon={<RotateCcw className="h-3 w-3" />}
                                onClick={() => {
                                  dispatch(updateQueueStatus({ id: entry.id, status: 'Waiting', actor }));
                                  showFeedback(`Token #${entry.tokenNumber} reactivated.`);
                                }}
                              >
                                Reactivate
                              </Button>
                            )}
                            {can('queue:write:clinic') && (entry.status === 'Waiting' || entry.status === 'Called') && (
                              <>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setActionReason('');
                                    setModalError(null);
                                    setReasonModal({ entry, targetStatus: 'Skipped' });
                                  }}
                                >
                                  Skip
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setActionReason('');
                                    setModalError(null);
                                    setReasonModal({ entry, targetStatus: 'No Show' });
                                  }}
                                >
                                  No Show
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setActionReason('');
                                    setModalError(null);
                                    setReasonModal({ entry, targetStatus: 'Cancelled' });
                                  }}
                                >
                                  Cancel
                                </Button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {/* Check In Appointment Modal */}
      <Modal
        open={checkInOpen}
        onClose={() => setCheckInOpen(false)}
        title="Check In Appointment"
        description="Assigns the next unique token for the selected doctor and service date."
        footer={
          <>
            <Button variant="ghost" onClick={() => setCheckInOpen(false)}>Cancel</Button>
            <Button type="submit" form="checkin-form" variant="primary" disabled={checkInCandidates.length === 0}>
              Check In & Assign Token
            </Button>
          </>
        }
      >
        <form id="checkin-form" onSubmit={handleCheckInSubmit} className="space-y-4">
          {modalError && (
            <div role="alert" className="rounded-xl bg-status-danger-bg px-3 py-2 text-xs font-medium text-status-danger">
              {modalError}
            </div>
          )}
          {checkInCandidates.length === 0 ? (
            <p className="text-xs text-text-muted">No pending appointments available to check in on {dateFilter}.</p>
          ) : (
            <>
              <SearchableSelect
                label="Appointment"
                value={checkInAptId}
                searchPlaceholder="Search patient name, time, or reason…"
                emptyText="No matching appointments found."
                options={checkInCandidates.map((a) => {
                  const pat = patients.find((p) => p.id === a.patientId);
                  return {
                    value: a.id,
                    label: pat?.fullName ?? 'Patient',
                    sublabel: `${a.timeSlot} · ${a.reason}`,
                    badge: pat?.patientCode,
                    keywords: `${pat?.phone ?? ''} ${pat?.patientCode ?? ''} ${a.timeSlot} ${a.reason}`,
                  };
                })}
                onChange={setCheckInAptId}
              />
              <Select
                label="Priority"
                value={checkInPriority}
                options={['Normal', 'Urgent', 'Emergency', 'Senior'].map((p) => ({
                  value: p,
                  label: p,
                }))}
                onChange={(e) => setCheckInPriority(e.target.value as QueuePriority)}
              />
            </>
          )}
        </form>
      </Modal>

      {/* Add Walk-in Modal */}
      <Modal
        open={walkInOpen}
        onClose={() => setWalkInOpen(false)}
        title="Add Walk-in Patient"
        description="Creates a queue token directly — does NOT create a fake appointment record."
        footer={
          <>
            <Button variant="ghost" onClick={() => setWalkInOpen(false)}>Cancel</Button>
            <Button type="submit" form="walkin-form" variant="primary">Add to Queue</Button>
          </>
        }
      >
        <form id="walkin-form" onSubmit={handleWalkInSubmit} className="space-y-3.5">
          {modalError && (
            <div role="alert" className="rounded-xl bg-status-danger-bg px-3 py-2 text-xs font-medium text-status-danger">
              {modalError}
            </div>
          )}
          <div className="inline-flex rounded-full border border-border-subtle bg-bg-subtle p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setWalkInMode('existing')}
              className={`rounded-full px-3 py-1 font-semibold cursor-pointer ${walkInMode === 'existing' ? 'bg-ink-950 text-white' : 'text-text-secondary'}`}
            >
              Existing Patient
            </button>
            <button
              type="button"
              onClick={() => setWalkInMode('new')}
              className={`rounded-full px-3 py-1 font-semibold cursor-pointer ${walkInMode === 'new' ? 'bg-ink-950 text-white' : 'text-text-secondary'}`}
            >
              Register New
            </button>
          </div>

          {walkInMode === 'existing' ? (
            <SearchableSelect
              label="Patient"
              value={walkInPatientId}
              searchPlaceholder="Search by patient name, ID, or phone…"
              emptyText="No matching patients. Switch to Register New."
              options={patients.map((p) => ({
                value: p.id,
                label: p.fullName,
                sublabel: p.phone,
                badge: p.patientCode,
                keywords: `${p.phone} ${p.patientCode} ${p.email}`,
              }))}
              onChange={setWalkInPatientId}
            />
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input label="Full Name" value={newPatientForm.fullName} onChange={(e) => setNewPatientForm({ ...newPatientForm, fullName: e.target.value })} />
              <Input label="Phone" value={newPatientForm.phone} onChange={(e) => setNewPatientForm({ ...newPatientForm, phone: e.target.value })} />
              <Input label="Date of Birth" type="date" value={newPatientForm.dob} onChange={(e) => setNewPatientForm({ ...newPatientForm, dob: e.target.value })} />
              <Select
                label="Gender"
                value={newPatientForm.gender}
                options={['Male', 'Female', 'Other'].map((g) => ({ value: g, label: g }))}
                onChange={(e) => setNewPatientForm({ ...newPatientForm, gender: e.target.value as 'Male' | 'Female' | 'Other' })}
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Doctor"
              value={walkInDoctorId}
              options={doctors.map((d) => ({ value: d.id, label: d.name }))}
              onChange={(e) => setWalkInDoctorId(e.target.value)}
            />
            <Select
              label="Priority"
              value={walkInPriority}
              options={['Normal', 'Urgent', 'Emergency', 'Senior'].map((p) => ({ value: p, label: p }))}
              onChange={(e) => setWalkInPriority(e.target.value as QueuePriority)}
            />
          </div>
          <Input
            label="Visit Reason (optional)"
            placeholder="e.g. Fever since morning"
            value={walkInReason}
            onChange={(e) => setWalkInReason(e.target.value)}
          />
        </form>
      </Modal>

      {/* Reason Confirmation Modal (Skip / No Show / Cancel) */}
      <Modal
        open={Boolean(reasonModal)}
        onClose={() => setReasonModal(null)}
        title={`Mark Token #${reasonModal?.entry.tokenNumber ?? ''} as ${reasonModal?.targetStatus ?? ''}`}
        description="A reason is required and recorded in the token lifecycle history and audit log."
        footer={
          <>
            <Button variant="ghost" onClick={() => setReasonModal(null)}>Back</Button>
            <Button type="submit" form="queue-reason-form" variant="danger">
              Confirm {reasonModal?.targetStatus}
            </Button>
          </>
        }
      >
        <form id="queue-reason-form" onSubmit={handleReasonConfirm} className="space-y-3">
          {modalError && (
            <div role="alert" className="rounded-xl bg-status-danger-bg px-3 py-2 text-xs font-medium text-status-danger">
              {modalError}
            </div>
          )}
          <Input
            label="Reason (required)"
            placeholder="e.g. Patient stepped out / did not respond when called"
            value={actionReason}
            onChange={(e) => setActionReason(e.target.value)}
          />
        </form>
      </Modal>
    </div>
  );
};
