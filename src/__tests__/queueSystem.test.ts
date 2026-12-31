import { describe, expect, it } from 'vitest';
import { format } from 'date-fns';
import clinicReducer, {
  addWalkInToQueue,
  callNextPatient,
  checkInAppointment,
  createPrescription,
  updateQueueStatus,
} from '@/features/clinic/clinicSlice';
import {
  allocateNextToken,
  canTransitionQueueStatus,
  compareQueueEntries,
  selectNextWaitingEntry,
} from '@/utils/queueStateMachine';
import type { QueueEntry } from '@/types/domain';

const TODAY = format(new Date(), 'yyyy-MM-dd');
const ADMIN = { id: 'usr-admin-1', name: 'Ananya Kulkarni', role: 'admin' as const };
const DOCTOR_1 = { id: 'usr-doc-1', name: 'Dr. Arjun Mehta', role: 'doctor' as const };
const DOCTOR_2 = { id: 'usr-doc-2', name: 'Dr. Kavita Nair', role: 'doctor' as const };
const PATIENT = { id: 'usr-pat-1', name: 'Rahul Sharma', role: 'patient' as const, patientId: 'pat-101' };

describe('Queue Token Generation & Duplicate Prevention', () => {
  it('allocates sequential unique tokens scoped by doctor and service date', () => {
    const initial = clinicReducer(undefined, { type: '@@INIT' });
    // Seed has tokens 1, 2, 3, 5 for usr-doc-1 today
    expect(allocateNextToken(initial.queue, 'usr-doc-1', TODAY)).toBe(6);
    // Different doctor starts at 1
    expect(allocateNextToken(initial.queue, 'usr-doc-2', TODAY)).toBe(1);
    // Different date starts at 1
    expect(allocateNextToken(initial.queue, 'usr-doc-1', '2099-01-01')).toBe(1);
  });

  it('prevents duplicate check-in of the same appointment', () => {
    const initial = clinicReducer(undefined, { type: '@@INIT' });
    // apt-201 is already checked in (que-2)
    const next = clinicReducer(
      initial,
      checkInAppointment({ appointmentId: 'apt-201', actor: ADMIN })
    );
    expect(next.queue.length).toBe(initial.queue.length);
    expect(next.lastError).toContain('already checked in');
  });

  it('checks in an eligible scheduled appointment and syncs appointment status', () => {
    const initial = clinicReducer(undefined, { type: '@@INIT' });
    // apt-204 is Scheduled for usr-doc-2 today with no queue entry
    const next = clinicReducer(
      initial,
      checkInAppointment({ appointmentId: 'apt-204', priority: 'Urgent', actor: ADMIN })
    );
    const added = next.queue.find((q) => q.appointmentId === 'apt-204');
    expect(added).toBeDefined();
    expect(added?.tokenNumber).toBe(1);
    expect(added?.status).toBe('Waiting');
    expect(added?.visitType).toBe('Appointment');
    expect(added?.priority).toBe('Urgent');
    expect(next.appointments.find((a) => a.id === 'apt-204')?.status).toBe('Checked In');
  });

  it('adds a walk-in patient WITHOUT creating a fake appointment record', () => {
    const initial = clinicReducer(undefined, { type: '@@INIT' });
    const next = clinicReducer(
      initial,
      addWalkInToQueue({
        patientId: 'pat-106',
        doctorId: 'usr-doc-2',
        visitReason: 'Acute headache',
        priority: 'Normal',
        sessionDate: TODAY,
        actor: ADMIN,
      })
    );
    expect(next.appointments.length).toBe(initial.appointments.length);
    const added = next.queue.find((q) => q.patientId === 'pat-106');
    expect(added).toBeDefined();
    expect(added?.appointmentId).toBeUndefined();
    expect(added?.visitType).toBe('Walk-in');
    expect(added?.status).toBe('Waiting');
  });

  it('prevents duplicate active queue entry for the same patient on the same date/doctor', () => {
    const initial = clinicReducer(undefined, { type: '@@INIT' });
    // pat-101 already waiting (que-2) for usr-doc-1 today
    const next = clinicReducer(
      initial,
      addWalkInToQueue({
        patientId: 'pat-101',
        doctorId: 'usr-doc-1',
        sessionDate: TODAY,
        actor: ADMIN,
      })
    );
    expect(next.queue.length).toBe(initial.queue.length);
    expect(next.lastError).toContain('already has an active queue entry');
  });
});

describe('Queue State Machine Transitions', () => {
  it('allows valid full lifecycle: Waiting → Called → In Consultation → Completed', () => {
    let state = clinicReducer(undefined, { type: '@@INIT' });
    // Complete current active consult (que-1) first so doctor can start next
    state = clinicReducer(state, updateQueueStatus({ id: 'que-1', status: 'Completed', actor: DOCTOR_1 }));
    expect(state.queue.find((q) => q.id === 'que-1')?.status).toBe('Completed');

    state = clinicReducer(state, updateQueueStatus({ id: 'que-2', status: 'Called', actor: DOCTOR_1 }));
    expect(state.queue.find((q) => q.id === 'que-2')?.status).toBe('Called');
    expect(state.queue.find((q) => q.id === 'que-2')?.calledAt).toBeTruthy();

    state = clinicReducer(state, updateQueueStatus({ id: 'que-2', status: 'In Consultation', actor: DOCTOR_1 }));
    expect(state.queue.find((q) => q.id === 'que-2')?.status).toBe('In Consultation');
    expect(state.appointments.find((a) => a.id === 'apt-201')?.status).toBe('In Consultation');

    state = clinicReducer(state, updateQueueStatus({ id: 'que-2', status: 'Completed', actor: DOCTOR_1 }));
    expect(state.queue.find((q) => q.id === 'que-2')?.status).toBe('Completed');
    expect(state.queue.find((q) => q.id === 'que-2')?.completedAt).toBeTruthy();
    expect(state.appointments.find((a) => a.id === 'apt-201')?.status).toBe('Completed');
  });

  it('rejects invalid transitions (Completed → Waiting, Waiting → Completed, Cancelled → In Consultation)', () => {
    expect(canTransitionQueueStatus('Completed', 'Waiting')).toBe(false);
    expect(canTransitionQueueStatus('Waiting', 'Completed')).toBe(false);
    expect(canTransitionQueueStatus('Cancelled', 'In Consultation')).toBe(false);

    const initial = clinicReducer(undefined, { type: '@@INIT' });
    const reopenCompleted = clinicReducer(
      initial,
      updateQueueStatus({ id: 'que-4', status: 'Waiting', actor: ADMIN })
    );
    expect(reopenCompleted.queue.find((q) => q.id === 'que-4')?.status).toBe('Completed');
    expect(reopenCompleted.lastError).toContain('Invalid queue transition');
  });

  it('supports Skip → Waiting and No Show → Waiting reactivation with required reason', () => {
    let state = clinicReducer(undefined, { type: '@@INIT' });
    // Missing reason rejected
    state = clinicReducer(state, updateQueueStatus({ id: 'que-2', status: 'Skipped', actor: ADMIN }));
    expect(state.queue.find((q) => q.id === 'que-2')?.status).toBe('Waiting');
    expect(state.lastError).toContain('reason is required');

    // With reason succeeds
    state = clinicReducer(
      state,
      updateQueueStatus({ id: 'que-2', status: 'Skipped', reason: 'Stepped out', actor: ADMIN })
    );
    expect(state.queue.find((q) => q.id === 'que-2')?.status).toBe('Skipped');

    // Reactivate Skipped → Waiting
    state = clinicReducer(state, updateQueueStatus({ id: 'que-2', status: 'Waiting', actor: ADMIN }));
    expect(state.queue.find((q) => q.id === 'que-2')?.status).toBe('Waiting');

    // Mark No Show with reason & reactivate
    state = clinicReducer(
      state,
      updateQueueStatus({ id: 'que-2', status: 'No Show', reason: 'Did not answer', actor: ADMIN })
    );
    expect(state.queue.find((q) => q.id === 'que-2')?.status).toBe('No Show');
    state = clinicReducer(state, updateQueueStatus({ id: 'que-2', status: 'Waiting', actor: ADMIN }));
    expect(state.queue.find((q) => q.id === 'que-2')?.status).toBe('Waiting');
  });
});

describe('Queue Priority Ordering & Call Next Patient', () => {
  it('orders Emergency → Urgent → Senior → Normal, then FIFO token number', () => {
    const base: Omit<QueueEntry, 'id' | 'tokenNumber' | 'priority'> = {
      patientId: 'p',
      doctorId: 'd',
      status: 'Waiting',
      checkInTime: '09:00',
    };
    const sorted = [
      { ...base, id: 'a', tokenNumber: 1, priority: 'Normal' as const },
      { ...base, id: 'b', tokenNumber: 2, priority: 'Senior' as const },
      { ...base, id: 'c', tokenNumber: 3, priority: 'Urgent' as const },
      { ...base, id: 'd', tokenNumber: 4, priority: 'Emergency' as const },
    ].sort(compareQueueEntries);
    expect(sorted.map((q) => q.priority)).toEqual(['Emergency', 'Urgent', 'Senior', 'Normal']);
  });

  it('calls the next eligible waiting patient and prevents double-calling', () => {
    let state = clinicReducer(undefined, { type: '@@INIT' });
    const nextExpected = selectNextWaitingEntry(state.queue, 'usr-doc-1', TODAY);
    expect(nextExpected?.id).toBe('que-2');

    state = clinicReducer(state, callNextPatient({ doctorId: 'usr-doc-1', sessionDate: TODAY, actor: DOCTOR_1 }));
    expect(state.queue.find((q) => q.id === 'que-2')?.status).toBe('Called');

    // Second Call Next while que-2 is already Called must be rejected
    const second = clinicReducer(state, callNextPatient({ doctorId: 'usr-doc-1', sessionDate: TODAY, actor: DOCTOR_1 }));
    expect(second.lastError).toContain('already called');
  });
});

describe('Queue RBAC & Clinical Separation', () => {
  it('blocks admin from doctor-only clinical transitions (In Consultation / Completed)', () => {
    const initial = clinicReducer(undefined, { type: '@@INIT' });
    const blocked = clinicReducer(
      initial,
      updateQueueStatus({ id: 'que-1', status: 'Completed', actor: ADMIN })
    );
    expect(blocked.queue.find((q) => q.id === 'que-1')?.status).toBe('In Consultation');
    expect(blocked.auditLogs[0]?.action).toBe('RBAC_DENIED');
  });

  it('blocks patient from modifying queue status and blocks another doctor from claiming a patient', () => {
    let state = clinicReducer(undefined, { type: '@@INIT' });
    const patBlocked = clinicReducer(
      state,
      updateQueueStatus({ id: 'que-2', status: 'Called', actor: PATIENT })
    );
    expect(patBlocked.queue.find((q) => q.id === 'que-2')?.status).toBe('Waiting');
    expect(patBlocked.auditLogs[0]?.action).toBe('RBAC_DENIED');

    state = clinicReducer(state, updateQueueStatus({ id: 'que-1', status: 'Completed', actor: DOCTOR_1 }));
    state = clinicReducer(state, updateQueueStatus({ id: 'que-2', status: 'Called', actor: DOCTOR_1 }));
    const wrongDoc = clinicReducer(
      state,
      updateQueueStatus({ id: 'que-2', status: 'In Consultation', actor: DOCTOR_2 })
    );
    expect(wrongDoc.queue.find((q) => q.id === 'que-2')?.status).toBe('Called');
    expect(wrongDoc.auditLogs[0]?.action).toBe('RBAC_DENIED');
  });

  it('keeps prescription creation separate from queue completion', () => {
    const initial = clinicReducer(undefined, { type: '@@INIT' });
    const afterRx = clinicReducer(
      initial,
      createPrescription({
        actor: DOCTOR_1,
        prescription: {
          id: 'rx-sep',
          rxNumber: 'RX-SEP-1',
          patientId: 'pat-104',
          doctorId: DOCTOR_1.id,
          issuedAt: new Date().toISOString(),
          diagnosisSummary: 'Glycemic check',
          items: [],
          version: 1,
          revisions: [],
          status: 'Active',
        },
      })
    );
    // que-1 (pat-104) MUST remain In Consultation after saving Rx
    expect(afterRx.queue.find((q) => q.id === 'que-1')?.status).toBe('In Consultation');
  });
});
