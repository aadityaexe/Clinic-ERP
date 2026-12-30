import React, { useMemo, useState } from 'react';
import { CalendarDays, Plus, CheckCircle2 } from 'lucide-react';
import { format } from 'date-fns';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { addAppointment, updateAppointmentStatus } from '@/features/clinic/clinicSlice';
import { usePermission } from '@/permissions/usePermission';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, Input, Modal, Select, Tabs } from '@/components/common';
import { formatDate, generateId } from '@/utils/formatters';
import type { Appointment, AppointmentStatus } from '@/types/domain';

export const AppointmentsPage: React.FC = () => {
  const { appointments, patients, staff } = useAppSelector((s) => s.clinic);
  const { actor, can } = usePermission();
  const dispatch = useAppDispatch();

  const doctors = staff.filter((u) => u.role === 'doctor');
  const [view, setView] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);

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
                        variant="ghost"
                        onClick={() =>
                          dispatch(updateAppointmentStatus({ id: apt.id, status: 'Cancelled', actor }))
                        }
                      >
                        Cancel
                      </Button>
                    </>
                  )}
                  {apt.status === 'Checked In' && (
                    <Badge tone="info">Queued</Badge>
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
          <Select
            label="Patient"
            value={form.patientId}
            options={patients.map((p) => ({ value: p.id, label: `${p.fullName} (${p.patientCode})` }))}
            onChange={(e) => setForm({ ...form, patientId: e.target.value })}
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
    </div>
  );
};
