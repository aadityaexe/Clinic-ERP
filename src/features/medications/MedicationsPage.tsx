import React from 'react';
import { Check, Pill, RefreshCw, X } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { logDoseConfirmation, markRefillReviewed } from '@/features/clinic/clinicSlice';
import { usePermission } from '@/permissions/usePermission';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card } from '@/components/common';
import { calculateAdherenceRate, estimateRefill } from '@/utils/medicationMath';
import { formatDate } from '@/utils/formatters';

export const MedicationsPage: React.FC = () => {
  const { medicationSchedules, patients } = useAppSelector((s) => s.clinic);
  const { actor, can } = usePermission();
  const dispatch = useAppDispatch();

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Adherence & Supply"
        title="Medication Tracker"
        description="Separates prescribed course duration, expected supply depletion, actual remaining quantity, and patient-reported adherence. Never auto-renews prescriptions."
      />

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
        {medicationSchedules.map((sched) => {
          const pat = patients.find((p) => p.id === sched.patientId);
          const est = estimateRefill({
            pattern: sched.pattern,
            doseUnitsPerIntake: sched.doseUnitsPerIntake,
            actualRemainingUnits: sched.actualRemainingUnits,
            startDateIso: sched.startDate,
            durationDays: sched.durationDays,
          });
          const takenCount = sched.doseLogs.filter((l) => l.status === 'Taken').length;
          const missedCount = sched.doseLogs.filter((l) => l.status === 'Missed').length;
          const skippedCount = sched.doseLogs.filter((l) => l.status === 'Skipped').length;
          const adherence = calculateAdherenceRate(takenCount, missedCount, skippedCount);

          return (
            <Card key={sched.id} padding="lg" className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-mint-100 text-mint-700">
                    <Pill className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base font-bold text-ink-950">
                        {sched.medicineName}
                      </h3>
                      <Badge tone="neutral">{sched.strength}</Badge>
                    </div>
                    <p className="text-xs text-text-secondary mt-0.5">
                      Patient: <strong>{pat?.fullName}</strong> · {sched.pattern} · {sched.mealInstruction}
                    </p>
                  </div>
                </div>
                <Badge tone={est.status === 'completed' ? 'neutral' : est.needsRefillReview ? 'warning' : est.status === 'supply_unconfirmed' ? 'info' : 'mint'} dot>
                  {est.status === 'completed'
                    ? 'Completed'
                    : est.needsRefillReview
                      ? 'Follow-up Due'
                      : est.status === 'supply_unconfirmed'
                        ? 'Supply Unconfirmed'
                        : est.status === 'as_needed'
                          ? 'As Needed (SOS)'
                          : 'On Track'}
                </Badge>
              </div>

              {/* 4 Separate Concepts Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 rounded-2xl bg-bg-primary p-3.5 text-xs">
                <div>
                  <div className="text-text-muted">Course Left</div>
                  <div className="font-display text-base font-bold text-ink-950 mt-0.5">
                    {est.daysLeftInCourse}d
                  </div>
                  <div className="text-caption text-text-muted">Ends {formatDate(est.courseEndDateIso, 'dd MMM')}</div>
                </div>
                <div>
                  <div className="text-text-muted">Expected Supply</div>
                  <div className="font-display text-base font-bold text-ink-950 mt-0.5">
                    {est.expectedDepletionDays !== null ? `${est.expectedDepletionDays}d` : 'SOS'}
                  </div>
                  <div className="text-caption text-text-muted">At {sched.pattern} rate</div>
                </div>
                <div>
                  <div className="text-text-muted">Actual Left</div>
                  <div className="font-display text-base font-bold text-ink-950 mt-0.5">
                    {sched.actualRemainingUnits !== null ? sched.actualRemainingUnits : '—'}
                  </div>
                  <div className="text-caption text-text-muted">
                    {sched.actualRemainingUnits !== null
                      ? `of ${sched.prescribedTotalUnits} units (${sched.supplyStatus ?? 'confirmed'})`
                      : 'Unconfirmed'}
                  </div>
                </div>
                <div>
                  <div className="text-text-muted">Adherence</div>
                  <div className="font-display text-base font-bold text-mint-700 mt-0.5">
                    {adherence !== null ? `${adherence}%` : 'No reports'}
                  </div>
                  <div className="text-caption text-text-muted">{takenCount} taken · {missedCount} missed · {skippedCount} skip</div>
                </div>
              </div>

              {/* Dose Logs */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">
                    Simulated Dose Reminders
                  </span>
                  <span className="text-caption text-text-muted">Delivery ≠ Consumption</span>
                </div>
                <div className="space-y-2">
                  {sched.doseLogs.map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border-subtle bg-white px-3.5 py-2.5 text-xs"
                    >
                      <div>
                        <span className="font-semibold text-ink-950">
                          {formatDate(log.scheduledDate, 'dd MMM')} · {log.scheduledTime}
                        </span>
                        <span className="ml-2 text-text-muted">{log.note ?? 'Awaiting confirmation'}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Badge
                          tone={
                            log.status === 'Taken'
                              ? 'success'
                              : log.status === 'Missed'
                                ? 'danger'
                                : 'neutral'
                          }
                        >
                          {log.status}
                        </Badge>
                        {log.status !== 'Taken' && (
                          <button
                            type="button"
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
                            className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-mint-100 text-mint-700 hover:bg-mint-200 cursor-pointer"
                            title="Confirm Taken"
                          >
                            <Check className="h-3.5 w-3.5" />
                          </button>
                        )}
                        {log.status === 'Pending' && (
                          <button
                            type="button"
                            onClick={() =>
                              dispatch(
                                logDoseConfirmation({
                                  scheduleId: sched.id,
                                  logId: log.id,
                                  status: 'Missed',
                                  actor,
                                })
                              )
                            }
                            className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-status-danger-bg text-status-danger hover:opacity-80 cursor-pointer"
                            title="Mark Missed"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {est.needsRefillReview && can('medications:review:clinic') && (
                <div className="flex items-center justify-between rounded-xl bg-status-warning-bg px-4 py-2.5">
                  <span className="text-xs font-medium text-status-warning">
                    {sched.refillReviewed
                      ? 'Medication follow-up reviewed by clinician (no auto-renewal).'
                      : 'Low supply detected — clinician review required.'}
                  </span>
                  {!sched.refillReviewed && (
                    <Button
                      size="sm"
                      variant="primary"
                      leftIcon={<RefreshCw className="h-3 w-3" />}
                      onClick={() => dispatch(markRefillReviewed({ scheduleId: sched.id, actor }))}
                    >
                      Mark Reviewed
                    </Button>
                  )}
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
};
