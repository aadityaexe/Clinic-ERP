import React, { useState } from 'react';
import { format, addDays } from 'date-fns';
import { CalendarDays, CheckCircle2, Plus } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { addFollowUp, updateFollowUpStatus } from '@/features/clinic/clinicSlice';
import { usePermission } from '@/permissions/usePermission';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, Input, Modal, Select } from '@/components/common';
import { getDerivedFollowUpStatus } from '@/features/clinic/selectors';
import { formatDate, generateId } from '@/utils/formatters';
import type { FollowUp } from '@/types/domain';

export const FollowUpsPage: React.FC = () => {
  const { followUps, patients, staff } = useAppSelector((s) => s.clinic);
  const { actor, can } = usePermission();
  const dispatch = useAppDispatch();

  const doctors = staff.filter((u) => u.role === 'doctor');
  const [modalOpen, setModalOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState({
    patientId: patients[0]?.id ?? 'pat-101',
    doctorId: doctors[0]?.id ?? 'usr-doc-1',
    dueDate: format(addDays(new Date(), 7), 'yyyy-MM-dd'),
    reason: '',
    channel: 'In-Clinic' as FollowUp['channel'],
  });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.reason.trim()) {
      setFormError('Please enter a reason for the follow-up.');
      return;
    }
    setFormError(null);
    dispatch(
      addFollowUp({
        actor,
        followUp: {
          id: generateId('fu').toLowerCase(),
          patientId: form.patientId,
          doctorId: form.doctorId,
          dueDate: form.dueDate,
          reason: form.reason.trim(),
          channel: form.channel,
          status: 'Upcoming',
        },
      })
    );
    setModalOpen(false);
    setForm({ ...form, reason: '' });
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Continuity of Care"
        title="Follow-ups"
        description="Track upcoming, due today, and overdue follow-up reviews across physicians."
        actions={
          can('followups:write:clinic') && (
            <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setModalOpen(true)}>
              Schedule Follow-up
            </Button>
          )
        }
      />

      <div className="space-y-3">
        {followUps.map((fu) => {
          const pat = patients.find((p) => p.id === fu.patientId);
          const doc = staff.find((s) => s.id === fu.doctorId);
          const displayStatus = getDerivedFollowUpStatus(fu);
          return (
            <Card key={fu.id} padding="md" className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-ink-100 text-ink-800">
                  <CalendarDays className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-ink-950">{pat?.fullName}</span>
                    <Badge
                      tone={
                        displayStatus === 'Completed'
                          ? 'success'
                          : displayStatus === 'Overdue' || displayStatus === 'Declined'
                            ? 'danger'
                            : displayStatus === 'Due Today'
                              ? 'warning'
                              : displayStatus === 'Requested'
                                ? 'info'
                                : 'mint'
                      }
                      dot
                    >
                      {displayStatus}
                    </Badge>
                    <Badge tone="neutral">{fu.channel}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-text-secondary">
                    Due {formatDate(fu.dueDate)} · {doc?.name} · {fu.reason}
                  </p>
                </div>
              </div>
              {can('followups:write:clinic') && displayStatus !== 'Completed' && displayStatus !== 'Declined' && (
                <div className="flex flex-wrap items-center gap-2">
                  {displayStatus === 'Requested' && (
                    <>
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() =>
                          dispatch(updateFollowUpStatus({ id: fu.id, status: 'Accepted', actor }))
                        }
                      >
                        Accept & Schedule
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() =>
                          dispatch(updateFollowUpStatus({ id: fu.id, status: 'Declined', actor }))
                        }
                      >
                        Decline
                      </Button>
                    </>
                  )}
                  <Button
                    size="sm"
                    variant="mint"
                    leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                    onClick={() =>
                      dispatch(updateFollowUpStatus({ id: fu.id, status: 'Completed', actor }))
                    }
                  >
                    Complete
                  </Button>
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Schedule Follow-up"
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button type="submit" form="followup-form" variant="primary">Save</Button>
          </>
        }
      >
        <form id="followup-form" onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div role="alert" className="rounded-xl bg-status-danger-bg px-3 py-2 text-xs font-medium text-status-danger">
              {formError}
            </div>
          )}
          <Select
            label="Patient"
            value={form.patientId}
            options={patients.map((p) => ({ value: p.id, label: p.fullName }))}
            onChange={(e) => setForm({ ...form, patientId: e.target.value })}
          />
          <Select
            label="Doctor"
            value={form.doctorId}
            options={doctors.map((d) => ({ value: d.id, label: d.name }))}
            onChange={(e) => setForm({ ...form, doctorId: e.target.value })}
          />
          <Input label="Due Date" type="date" value={form.dueDate} onChange={(e) => setForm({ ...form, dueDate: e.target.value })} />
          <Select
            label="Channel"
            value={form.channel}
            options={['In-Clinic', 'Phone Review', 'Patient Request'].map((c) => ({ value: c, label: c }))}
            onChange={(e) => setForm({ ...form, channel: e.target.value as FollowUp['channel'] })}
          />
          <Input label="Reason" placeholder="Review labs or symptoms" value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} />
        </form>
      </Modal>
    </div>
  );
};
