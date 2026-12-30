import React from 'react';
import { Clock, CheckCircle2, Play } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { updateQueueStatus } from '@/features/clinic/clinicSlice';
import { usePermission } from '@/permissions/usePermission';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card } from '@/components/common';
import type { QueueEntry } from '@/types/domain';

const COLUMNS: { status: QueueEntry['status']; title: string; tone: 'neutral' | 'mint' | 'success' }[] = [
  { status: 'Waiting', title: 'Waiting Room', tone: 'neutral' },
  { status: 'In Consultation', title: 'In Consultation', tone: 'mint' },
  { status: 'Completed', title: 'Completed', tone: 'success' },
];

export const QueuePage: React.FC = () => {
  const { queue, patients, staff } = useAppSelector((s) => s.clinic);
  const { actor, can } = usePermission();
  const dispatch = useAppDispatch();

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Live Flow"
        title="Queue & Token Board"
        description="Real-time token progression synchronized across reception, doctors, and appointment check-ins."
      />

      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3">
        {COLUMNS.map((col) => {
          const items = queue.filter((q) => q.status === col.status);
          return (
            <div key={col.status} className="space-y-3">
              <div className="flex items-center justify-between px-1">
                <h2 className="font-display text-base font-bold text-ink-950">{col.title}</h2>
                <Badge tone={col.tone}>{items.length}</Badge>
              </div>
              <div className="space-y-3">
                {items.length === 0 ? (
                  <Card variant="subtle" padding="md" className="text-center text-xs text-text-muted">
                    No tokens in {col.title.toLowerCase()}
                  </Card>
                ) : (
                  items.map((q) => {
                    const pat = patients.find((p) => p.id === q.patientId);
                    const doc = staff.find((s) => s.id === q.doctorId);
                    return (
                      <Card key={q.id} padding="md" className="space-y-3">
                        <div className="flex items-start justify-between">
                          <div className="flex items-center gap-3">
                            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-ink-950 font-display text-sm font-bold text-mint-300">
                              #{q.tokenNumber}
                            </div>
                            <div>
                              <div className="font-semibold text-sm text-ink-950">{pat?.fullName}</div>
                              <div className="text-xs text-text-secondary">{doc?.name}</div>
                            </div>
                          </div>
                          {q.priority !== 'Normal' && (
                            <Badge tone="warning">{q.priority}</Badge>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-xs text-text-muted border-t border-border-subtle pt-3">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" /> Check-in {q.checkInTime}
                          </span>
                          {can('queue:write:clinic') && q.status === 'Waiting' && (
                            <Button
                              size="sm"
                              variant="primary"
                              leftIcon={<Play className="h-3 w-3" />}
                              onClick={() =>
                                dispatch(
                                  updateQueueStatus({ id: q.id, status: 'In Consultation', actor })
                                )
                              }
                            >
                              Call
                            </Button>
                          )}
                          {can('queue:write:clinic') && q.status === 'In Consultation' && (
                            <Button
                              size="sm"
                              variant="mint"
                              leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                              onClick={() =>
                                dispatch(updateQueueStatus({ id: q.id, status: 'Completed', actor }))
                              }
                            >
                              Complete
                            </Button>
                          )}
                        </div>
                      </Card>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
