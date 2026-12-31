import React from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  ClipboardList,
  Clock,
  FileText,
  Pill,
  Stethoscope,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { callNextPatient, updateQueueStatus } from '@/features/clinic/clinicSlice';
import { usePermission } from '@/permissions/usePermission';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, MetricCard } from '@/components/common';
import { selectRefillReviewSchedules } from '@/features/clinic/selectors';
import { compareQueueEntries, selectNextWaitingEntry } from '@/utils/queueStateMachine';
import { calculateAge } from '@/utils/formatters';
import { format } from 'date-fns';

export const DoctorDashboard: React.FC = () => {
  const { queue, patients, prescriptions, medicationSchedules, followUps } = useAppSelector(
    (s) => s.clinic
  );
  const { actor, user } = usePermission();
  const dispatch = useAppDispatch();

  const todayYmd = format(new Date(), 'yyyy-MM-dd');
  const myQueue = queue
    .filter((q) => (q.sessionDate ?? todayYmd) === todayYmd)
    .filter((q) => !user || user.role !== 'doctor' || q.doctorId === user.id)
    .sort(compareQueueEntries);

  const waitingQueue = myQueue.filter((q) => q.status === 'Waiting' || q.status === 'Called');
  const activeConsult = myQueue.find((q) => q.status === 'In Consultation');
  const calledEntry = myQueue.find((q) => q.status === 'Called');
  const activePatient = patients.find((p) => p.id === activeConsult?.patientId);
  const nextWaiting = user ? selectNextWaitingEntry(queue, user.id, todayYmd) : undefined;
  const refillDue = selectRefillReviewSchedules(medicationSchedules);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Clinical Workspace"
        title={`Good morning, ${user?.name ?? 'Doctor'}.`}
        description="Your waiting queue, active consultation, prescription shortcuts, and medication follow-ups."
        actions={
          <>
            <Link to="/consultations">
              <Button variant="outline" leftIcon={<ClipboardList className="h-4 w-4" />}>
                New Consultation
              </Button>
            </Link>
            <Link to="/prescriptions">
              <Button variant="mint" leftIcon={<FileText className="h-4 w-4" />}>
                Write Prescription
              </Button>
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          variant="dark"
          label="Waiting Queue"
          value={waitingQueue.length}
          trend="Live Tokens"
          sublabel={activeConsult ? `Now seeing Token #${activeConsult.tokenNumber}` : 'Ready for next'}
          icon={<Clock className="h-4 w-4" />}
        />
        <MetricCard
          variant="mint"
          label="Active Prescriptions"
          value={prescriptions.length}
          sublabel="With full revision history"
          icon={<FileText className="h-4 w-4" />}
        />
        <MetricCard
          label="Medication Follow-ups"
          value={refillDue.length}
          trendPositive={refillDue.length === 0}
          trend={refillDue.length > 0 ? 'Action needed' : 'All clear'}
          sublabel="No auto-renewal enabled"
          icon={<Pill className="h-4 w-4" />}
        />
        <MetricCard
          label="Follow-ups"
          value={followUps.filter((f) => f.status !== 'Completed').length}
          sublabel={`${followUps.filter((f) => f.status === 'Due Today').length} due today`}
          icon={<CalendarDays className="h-4 w-4" />}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Waiting Queue */}
        <Card className="lg:col-span-7" padding="lg">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-heading font-bold text-ink-950">Today’s Queue</h2>
              <p className="text-caption text-text-secondary">
                {calledEntry
                  ? `Token #${calledEntry.tokenNumber} is currently called`
                  : 'Call next patient or manage active consultation'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {user && nextWaiting && !calledEntry && (
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() =>
                    dispatch(callNextPatient({ doctorId: user.id, sessionDate: todayYmd, actor }))
                  }
                >
                  Call Next Patient
                </Button>
              )}
              <Link to="/queue" className="text-caption font-semibold text-mint-700 hover:underline">
                Full queue →
              </Link>
            </div>
          </div>

          <div className="space-y-4">
            {myQueue
              .filter((q) => q.status !== 'Completed' && q.status !== 'Cancelled')
              .map((entry) => {
                const pat = patients.find((p) => p.id === entry.patientId);
                return (
                  <div
                    key={entry.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-bg-secondary/70 p-4"
                  >
                    <div className="flex items-center gap-4">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-ink-950 font-display text-caption font-bold text-mint-200">
                        #{entry.tokenNumber}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/patients/${entry.patientId}`}
                            className="font-semibold text-body text-ink-950 hover:text-mint-700"
                          >
                            {pat?.fullName ?? 'Patient'}
                          </Link>
                          <Badge
                            tone={
                              entry.status === 'In Consultation'
                                ? 'mint'
                                : entry.priority === 'Senior'
                                  ? 'warning'
                                  : 'neutral'
                            }
                            dot
                          >
                            {entry.status}
                          </Badge>
                        </div>
                        <div className="mt-1 text-caption text-text-secondary">
                          {pat ? `${calculateAge(pat.dob)} yrs · ${pat.gender}` : ''} · Checked in at{' '}
                          {entry.checkInTime}
                        </div>
                        {pat && pat.allergies.length > 0 && (
                          <div className="mt-1 text-caption font-semibold text-status-danger">
                            Allergy: {pat.allergies.join(', ')}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {entry.status === 'Waiting' && (
                        <Button
                          size="sm"
                          variant="primary"
                          onClick={() =>
                            dispatch(updateQueueStatus({ id: entry.id, status: 'Called', actor }))
                          }
                        >
                          Call Patient
                        </Button>
                      )}
                      {entry.status === 'Called' && (
                        <Button
                          size="sm"
                          variant="mint"
                          onClick={() =>
                            dispatch(
                              updateQueueStatus({
                                id: entry.id,
                                status: 'In Consultation',
                                actor,
                              })
                            )
                          }
                        >
                          Start Consult
                        </Button>
                      )}
                      {entry.status === 'In Consultation' && (
                        <Button
                          size="sm"
                          variant="mint"
                          onClick={() =>
                            dispatch(
                              updateQueueStatus({
                                id: entry.id,
                                status: 'Completed',
                                actor,
                              })
                            )
                          }
                        >
                          Mark Done
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
          </div>
        </Card>

        {/* Active Patient Spotlight */}
        <Card variant="dark" className="lg:col-span-5 flex flex-col justify-between" padding="lg">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-caption font-semibold uppercase tracking-[0.14em] text-mint-200">
                Active Consultation
              </span>
              <Stethoscope className="h-4 w-4 text-mint-200" />
            </div>

            {activePatient ? (
              <div className="mt-6 space-y-4">
                <div>
                  <h3 className="text-heading font-bold text-white">
                    {activePatient.fullName}
                  </h3>
                  <p className="text-caption text-white/70 mt-1">
                    {activePatient.patientCode} · {calculateAge(activePatient.dob)} yrs · Blood{' '}
                    {activePatient.bloodGroup}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/5 border border-white/10 p-4 space-y-2 text-caption">
                  <div className="flex justify-between gap-2">
                    <span className="text-white/65">Allergies</span>
                    <span className="font-semibold text-mint-200">
                      {activePatient.allergies.join(', ') || 'None recorded'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-white/65">Conditions</span>
                    <span className="font-medium text-white text-right">
                      {activePatient.chronicConditions.join(', ') || 'None'}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Link to={`/patients/${activePatient.id}`}>
                    <Button variant="mint" size="sm" rightIcon={<ArrowRight className="h-4 w-4" />}>
                      Open Full Chart
                    </Button>
                  </Link>
                  <Link to={`/consultations?patientId=${activePatient.id}`}>
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-white/20 bg-white/10 text-white hover:bg-white/20"
                    >
                      Record EMR
                    </Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="mt-8 text-body text-white/65">
                No patient currently in consultation. Call the next token from the queue.
              </div>
            )}
          </div>

          <div className="mt-6 border-t border-white/10 pt-4 text-caption text-white/60">
            Signed notes & prescriptions preserve immutable version history.
          </div>
        </Card>
      </div>
    </div>
  );
};
