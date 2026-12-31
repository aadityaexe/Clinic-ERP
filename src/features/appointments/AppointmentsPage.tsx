import React, { useMemo, useState } from 'react';
import { CalendarDays, Plus, CheckCircle2, CalendarClock } from 'lucide-react';
import { format } from 'date-fns';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import {
  addAppointment,
  cancelAppointmentWithReason,
  rescheduleAppointment,
  updateAppointmentStatus,
} from '@/features/clinic/clinicSlice';
import { usePermission } from '@/permissions/usePermission';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, Input, Modal, SearchableSelect, Select, Tabs } from '@/components/common';
import { formatDate, generateId } from '@/utils/formatters';
import type { Appointment, AppointmentStatus } from '@/types/domain';

export const AppointmentsPage: React.FC = () => {
  const { appointments, patients, staff } = useAppSelector((s) => s.clinic);
  const { actor, can } = usePermission();
  const dispatch = useAppDispatch();

  const doctors = staff.filter((u) => u.role === 'doctor');
  const [view, setView] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [rescheduleTarget, setRescheduleTarget] = useState<Appointment | null>(null);
  const [rescheduleForm, setRescheduleForm] = useState({ date: '', timeSlot: '', reason: '' });
  const [rescheduleError, setRescheduleError] = useState<string | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelError, setCancelError] = useState<string | null>(null);

  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState({
    patientId: patients[0]?.id ?? 'pat-101',
    doctorId: doctors[0]?.id ?? 'usr-doc-1',
    date: format(new Date(), 'yyyy-MM-dd'),
    timeSlot: '11:30',
    type: 'Consultation' as Appointment['type'],
    reason: '',
  });

  const filtered = useMemo(() => {
    const today = format(new Date(), 'yyyy-MM-dd');
    if (view === 'today') return appointments.filter((a) => a.date === today);
    if (view === 'upcoming') return appointments.filter((a) => a.date > today);
    return appointments;
  }, [appointments, view]);

  const handleBook = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.date) {
      setFormError('Please select an appointment date.');
      return;
    }
    if (!form.reason.trim()) {
      setFormError('Please enter a brief reason for the visit.');
      return;
    }
    setFormError(null);
    dispatch(
      addAppointment({
        actor,
        appointment: {
          id: generateId('apt').toLowerCase(),
          patientId: form.patientId,
          doctorId: form.doctorId,
          date: form.date,
          timeSlot: form.timeSlot,
          type: form.type,
          reason: form.reason.trim(),
          status: 'Scheduled',
          createdAt: new Date().toISOString(),
        },
      })
    );
    setModalOpen(false);
    setForm({ ...form, reason: '' });
  };

  const statusTone = (status: AppointmentStatus) => {
    switch (status) {
      case 'Completed':
        return 'success';
      case 'In Consultation':
        return 'mint';
      case 'Checked In':
        return 'info';
      case 'Cancelled':
      case 'No Show':
        return 'danger';
      default:
        return 'neutral';
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Scheduling"
        title="Appointments"
        description="Manage scheduled visits, walk-ins, check-ins, and automatic waiting queue token generation."
        actions={
          can('appointments:write:clinic') && (
            <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />} onClick={() => setModalOpen(true)}>
              Book Appointment
            </Button>
          )
        }
      />

      <Tabs
        activeTab={view}
        onChange={setView}
        tabs={[
          { id: 'all', label: 'All Appointments', count: appointments.length },
          {
            id: 'today',
            label: 'Today',
            count: appointments.filter((a) => a.date === format(new Date(), 'yyyy-MM-dd')).length,
          },
          {
            id: 'upcoming',
            label: 'Upcoming',
            count: appointments.filter((a) => a.date > format(new Date(), 'yyyy-MM-dd')).length,
          },
        ]}
      />

      <div className="space-y-3">
        {filtered.map((apt) => {
          const pat = patients.find((p) => p.id === apt.patientId);
          const doc = staff.find((s) => s.id === apt.doctorId);
          return (
            <Card key={apt.id} padding="md" className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-4">
                <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-ink-950 text-white">
                  <span className="font-display text-xs font-bold text-mint-300">{apt.timeSlot}</span>
                  <CalendarDays className="mt-0.5 h-3.5 w-3.5 text-white/60" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm text-ink-950">{pat?.fullName ?? 'Patient'}</span>
                    <Badge tone={statusTone(apt.status)} dot>
                      {apt.status}
                    </Badge>
                    <Badge tone="neutral">{apt.type}</Badge>
                    {apt.tokenNumber && <Badge tone="dark">Token #{apt.tokenNumber}</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-text-secondary">
                    {formatDate(apt.date)} · {doc?.name ?? 'Doctor'} · {apt.reason}
                  </p>
                  {apt.rescheduledFrom && (
                    <p className="mt-0.5 text-caption text-text-muted">
                      Rescheduled from {formatDate(apt.rescheduledFrom.date)} {apt.rescheduledFrom.timeSlot}
                      {apt.rescheduleReason ? ` — ${apt.rescheduleReason}` : ''}
                    </p>
                  )}
                  {apt.cancelReason && (
                    <p className="mt-0.5 text-caption text-status-danger">
                      Cancel reason: {apt.cancelReason}
                    </p>
                  )}
                </div>
              </div>

              {can('appointments:write:clinic') && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {apt.status === 'Scheduled' && (
                    <>
                      <Button
                        size="sm"
                        variant="mint"
                        leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                        onClick={() =>
                          dispatch(updateAppointmentStatus({ id: apt.id, status: 'Checked In', actor }))
                        }
                      >
                        Check In
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        leftIcon={<CalendarClock className="h-3.5 w-3.5" />}
                        onClick={() => {
                          setRescheduleTarget(apt);
                          setRescheduleForm({ date: apt.date, timeSlot: apt.timeSlot, reason: '' });
                          setRescheduleError(null);
                        }}
                      >
                        Reschedule
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setCancelTarget(apt);
                          setCancelReason('');
                          setCancelError(null);
                        }}
                      >
                        Cancel
                      </Button>
                    </>
                  )}
                  {apt.status === 'Checked In' && (
                    <>
                      <Badge tone="info">Queued</Badge>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setCancelTarget(apt);
                          setCancelReason('');
                          setCancelError(null);
                        }}
                      >
                        Cancel
                      </Button>
                    </>
                  )}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Book Appointment / Walk-in"
        description="Assigns a slot and physician; checking in automatically creates a queue token."
        footer={
          <>
            <Button variant="ghost" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" form="appointment-form" variant="primary">
              Confirm Booking
            </Button>
          </>
        }
      >
        <form id="appointment-form" onSubmit={handleBook} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {formError && (
            <div role="alert" className="sm:col-span-2 rounded-xl bg-status-danger-bg px-3 py-2 text-xs font-medium text-status-danger">
              {formError}
            </div>
          )}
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
          <Select
            label="Doctor"
            value={form.doctorId}
            options={doctors.map((d) => ({ value: d.id, label: d.name }))}
            onChange={(e) => setForm({ ...form, doctorId: e.target.value })}
          />
          <Input
            label="Date"
            type="date"
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
          />
          <Input
            label="Time Slot"
            type="time"
            value={form.timeSlot}
            onChange={(e) => setForm({ ...form, timeSlot: e.target.value })}
          />
          <Select
            label="Visit Type"
            value={form.type}
            options={['Consultation', 'Follow-up', 'Walk-in', 'Procedure'].map((t) => ({
              value: t,
              label: t,
            }))}
            onChange={(e) => setForm({ ...form, type: e.target.value as Appointment['type'] })}
          />
          <Input
            label="Reason for Visit"
            placeholder="Brief complaint or purpose"
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
          />
        </form>
      </Modal>

      <Modal
        open={Boolean(rescheduleTarget)}
        onClose={() => setRescheduleTarget(null)}
        title="Reschedule Appointment"
        description="Checks for slot conflicts and records the reschedule reason in the audit log."
        footer={
          <>
            <Button variant="ghost" onClick={() => setRescheduleTarget(null)}>Cancel</Button>
            <Button type="submit" form="reschedule-form" variant="primary">Confirm Reschedule</Button>
          </>
        }
      >
        <form
          id="reschedule-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!rescheduleTarget) return;
            if (!rescheduleForm.date || !rescheduleForm.timeSlot) {
              setRescheduleError('Select a new date and time slot.');
              return;
            }
            if (!rescheduleForm.reason.trim()) {
              setRescheduleError('A reason is required to reschedule.');
              return;
            }
            setRescheduleError(null);
            dispatch(
              rescheduleAppointment({
                id: rescheduleTarget.id,
                date: rescheduleForm.date,
                timeSlot: rescheduleForm.timeSlot,
                reason: rescheduleForm.reason.trim(),
                actor,
              })
            );
            setRescheduleTarget(null);
          }}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2"
        >
          {rescheduleError && (
            <div role="alert" className="sm:col-span-2 rounded-xl bg-status-danger-bg px-3 py-2 text-xs font-medium text-status-danger">
              {rescheduleError}
            </div>
          )}
          <Input
            label="New Date"
            type="date"
            value={rescheduleForm.date}
            onChange={(e) => setRescheduleForm({ ...rescheduleForm, date: e.target.value })}
          />
          <Input
            label="New Time Slot"
            type="time"
            value={rescheduleForm.timeSlot}
            onChange={(e) => setRescheduleForm({ ...rescheduleForm, timeSlot: e.target.value })}
          />
          <div className="sm:col-span-2">
            <Input
              label="Reason for Reschedule (required)"
              placeholder="e.g. Patient requested afternoon slot"
              value={rescheduleForm.reason}
              onChange={(e) => setRescheduleForm({ ...rescheduleForm, reason: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel Appointment"
        description="Cancels the appointment (and any open queue token) and logs the reason."
        footer={
          <>
            <Button variant="ghost" onClick={() => setCancelTarget(null)}>Keep Appointment</Button>
            <Button type="submit" form="cancel-apt-form" variant="danger">Confirm Cancellation</Button>
          </>
        }
      >
        <form
          id="cancel-apt-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!cancelTarget) return;
            if (!cancelReason.trim()) {
              setCancelError('A cancellation reason is required.');
              return;
            }
            setCancelError(null);
            dispatch(
              cancelAppointmentWithReason({
                id: cancelTarget.id,
                reason: cancelReason.trim(),
                actor,
              })
            );
            setCancelTarget(null);
          }}
          className="space-y-4"
        >
          {cancelError && (
            <div role="alert" className="rounded-xl bg-status-danger-bg px-3 py-2 text-xs font-medium text-status-danger">
              {cancelError}
            </div>
          )}
          <Input
            label="Reason for Cancellation (required)"
            placeholder="e.g. Patient unable to travel today"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
          />
        </form>
      </Modal>
    </div>
  );
};
