import { describe, expect, it } from 'vitest';
import clinicReducer, {
  addStaffMember,
  cancelAppointmentWithReason,
  createPrescription,
  deletePrescriptionTemplate,
  recordConsent,
  rescheduleAppointment,
  resetStaffPassword,
  reviewDataRightsRequest,
  savePrescriptionTemplate,
  submitDataRightsRequest,
  updateStaffMember,
  withdrawConsent,
} from '@/features/clinic/clinicSlice';
import { buildDailyCollectionSeries } from '@/features/clinic/selectors';
import { findAllergyMatches } from '@/utils/allergyMatch';

const ADMIN = { id: 'usr-admin-1', name: 'Ananya Kulkarni', role: 'admin' as const };
const DOCTOR = { id: 'usr-doc-1', name: 'Dr. Arjun Mehta', role: 'doctor' as const };
const PATIENT = { id: 'usr-pat-1', name: 'Rahul Sharma', role: 'patient' as const, patientId: 'pat-101' };

describe('Appointments: Reschedule & Cancel with Reason', () => {
  it('requires a reason to reschedule and checks slot conflicts', () => {
    const initial = clinicReducer(undefined, { type: '@@INIT' });
    const target = initial.appointments.find((a) => a.id === 'apt-206')!;
    const conflictTarget = initial.appointments.find((a) => a.id === 'apt-201')!;

    // Missing reason rejected
    const noReason = clinicReducer(
      initial,
      rescheduleAppointment({
        id: target.id,
        date: '2099-05-01',
        timeSlot: '10:00',
        reason: '   ',
        actor: ADMIN,
      })
    );
    expect(noReason.lastError).toContain('reason is required');

    // Valid reschedule stores previous slot & audits
    const rescheduled = clinicReducer(
      initial,
      rescheduleAppointment({
        id: target.id,
        date: '2099-05-01',
        timeSlot: '11:30',
        reason: 'Patient requested later slot',
        actor: ADMIN,
      })
    );
    const updated = rescheduled.appointments.find((a) => a.id === target.id)!;
    expect(updated.date).toBe('2099-05-01');
    expect(updated.timeSlot).toBe('11:30');
    expect(updated.rescheduledFrom).toEqual({ date: target.date, timeSlot: target.timeSlot });
    expect(rescheduled.auditLogs[0]?.action).toBe('APPOINTMENT_RESCHEDULED');

    // Conflict with same doctor/date/time rejected
    const conflict = clinicReducer(
      initial,
      rescheduleAppointment({
        id: 'apt-203',
        date: conflictTarget.date,
        timeSlot: conflictTarget.timeSlot,
        reason: 'Move earlier',
        actor: ADMIN,
      })
    );
    expect(conflict.lastError).toContain('Slot conflict');
  });

  it('cancels an appointment with a required reason and cancels linked queue entry', () => {
    const initial = clinicReducer(undefined, { type: '@@INIT' });
    const missing = clinicReducer(
      initial,
      cancelAppointmentWithReason({ id: 'apt-201', reason: '', actor: ADMIN })
    );
    expect(missing.lastError).toContain('reason is required');

    const cancelled = clinicReducer(
      initial,
      cancelAppointmentWithReason({
        id: 'apt-201',
        reason: 'Patient unable to attend',
        actor: ADMIN,
      })
    );
    expect(cancelled.appointments.find((a) => a.id === 'apt-201')?.status).toBe('Cancelled');
    expect(cancelled.appointments.find((a) => a.id === 'apt-201')?.cancelReason).toBe(
      'Patient unable to attend'
    );
    expect(cancelled.queue.find((q) => q.appointmentId === 'apt-201')?.status).toBe('Cancelled');
  });
});

describe('Staff Management & Simulated Password Reset', () => {
  it('adds, edits, blocks duplicate email, and records simulated password reset', () => {
    let state = clinicReducer(undefined, { type: '@@INIT' });
    state = clinicReducer(
      state,
      addStaffMember({
        actor: ADMIN,
        member: {
          id: 'usr-new-1',
          name: 'Neha Joshi',
          email: 'neha@nexmool.demo',
          role: 'admin',
          title: 'Front Desk Coordinator',
          phone: '+91 90000 00001',
          avatarColor: 'bg-ink-950 text-mint-300',
          active: true,
          lastLoginAt: new Date().toISOString(),
        },
      })
    );
    expect(state.staff.some((s) => s.email === 'neha@nexmool.demo')).toBe(true);

    // Duplicate email rejected
    const dup = clinicReducer(
      state,
      addStaffMember({
        actor: ADMIN,
        member: { ...state.staff[state.staff.length - 1], id: 'usr-new-2' },
      })
    );
    expect(dup.lastError).toContain('already exists');

    // Edit profile
    state = clinicReducer(
      state,
      updateStaffMember({
        id: 'usr-new-1',
        actor: ADMIN,
        patch: { title: 'Lead Receptionist' },
      })
    );
    expect(state.staff.find((s) => s.id === 'usr-new-1')?.title).toBe('Lead Receptionist');

    // Simulated password reset
    state = clinicReducer(state, resetStaffPassword({ id: 'usr-new-1', actor: ADMIN }));
    expect(state.staff.find((s) => s.id === 'usr-new-1')?.passwordResetAt).toBeTruthy();
    expect(state.auditLogs[0]?.action).toBe('STAFF_PASSWORD_RESET_SIMULATED');
  });
});

describe('Daily Collection Aggregation', () => {
  it('aggregates real payments and nets out refunds by calendar day', () => {
    const series = buildDailyCollectionSeries([
      {
        id: 'i1',
        invoiceNumber: 'INV-1',
        patientId: 'pat-101',
        issuedAt: '2026-12-30T10:00:00Z',
        items: [],
        discount: 0,
        taxPercent: 0,
        totalAmount: 1000,
        paidAmount: 1000,
        refundedAmount: 200,
        status: 'Paid',
        payments: [
          {
            id: 'p1',
            amount: 600,
            method: 'UPI',
            paidAt: '2026-12-30T10:05:00Z',
            reference: 'U1',
            receivedBy: 'Admin',
          },
          {
            id: 'p2',
            amount: 400,
            method: 'Cash',
            paidAt: '2026-12-30T11:00:00Z',
            reference: 'C1',
            receivedBy: 'Admin',
          },
        ],
        refunds: [
          {
            id: 'r1',
            invoiceId: 'i1',
            amount: 200,
            reason: 'Adjustment',
            reference: 'R1',
            refundedBy: 'Admin',
            refundedAt: '2026-12-30T12:00:00Z',
          },
        ],
      },
    ]);
    expect(series).toHaveLength(1);
    expect(series[0].grossCollected).toBe(1000);
    expect(series[0].refunded).toBe(200);
    expect(series[0].netCollected).toBe(800);
    expect(series[0].upi).toBe(600);
    expect(series[0].cash).toBe(400);
  });
});

describe('Allergy Basic Text Match & Prescription Templates', () => {
  it('matches recorded allergy text against brand and generic names', () => {
    const matches = findAllergyMatches(
      ['Penicillin'],
      [
        { brandName: 'Augmentin 625', genericName: 'Amoxicillin (Penicillin class) + Clavulanate' },
        { brandName: 'Dolo 650', genericName: 'Paracetamol' },
      ]
    );
    expect(matches).toHaveLength(1);
    expect(matches[0].allergen).toBe('Penicillin');
    expect(matches[0].matchedField).toBe('generic');
  });

  it('logs ALLERGY_OVERRIDE audit when doctor signs Rx with override reason', () => {
    const initial = clinicReducer(undefined, { type: '@@INIT' });
    const next = clinicReducer(
      initial,
      createPrescription({
        actor: DOCTOR,
        prescription: {
          id: 'rx-ov-1',
          rxNumber: 'RX-OV-1',
          patientId: 'pat-101',
          doctorId: DOCTOR.id,
          issuedAt: new Date().toISOString(),
          diagnosisSummary: 'Test',
          items: [],
          allergyOverrides: [
            {
              allergen: 'Penicillin',
              medicineName: 'Sample Med',
              genericName: 'Penicillin-derived',
              reason: 'Confirmed tolerated previously',
              overriddenBy: DOCTOR.name,
              overriddenAt: new Date().toISOString(),
            },
          ],
          version: 1,
          revisions: [],
          status: 'Active',
        },
      })
    );
    expect(next.auditLogs.some((a) => a.action === 'ALLERGY_OVERRIDE')).toBe(true);
  });

  it('saves and deletes prescription templates', () => {
    let state = clinicReducer(undefined, { type: '@@INIT' });
    const startCount = state.prescriptionTemplates.length;
    state = clinicReducer(
      state,
      savePrescriptionTemplate({
        actor: DOCTOR,
        template: {
          id: 'tpl-test',
          name: 'Migraine Relief',
          diagnosisSummary: 'Migraine',
          createdBy: DOCTOR.name,
          createdAt: new Date().toISOString(),
          items: [],
        },
      })
    );
    expect(state.prescriptionTemplates.length).toBe(startCount + 1);
    state = clinicReducer(state, deletePrescriptionTemplate({ id: 'tpl-test', actor: DOCTOR }));
    expect(state.prescriptionTemplates.length).toBe(startCount);
  });
});

describe('Consent & Patient Data Rights', () => {
  it('records guardian consent for minors and withdraws consent with required reason', () => {
    let state = clinicReducer(undefined, { type: '@@INIT' });
    state = clinicReducer(
      state,
      recordConsent({
        actor: ADMIN,
        consent: {
          id: 'cns-minor',
          patientId: 'pat-103',
          purpose: 'Outpatient pediatric care',
          noticeVersion: 'v1.0',
          grantedAt: new Date().toISOString(),
          grantedBy: 'Parent Name',
          guardianName: 'Parent Name',
          guardianRelation: 'Mother',
          status: 'Active',
        },
      })
    );
    expect(state.consents.find((c) => c.id === 'cns-minor')?.guardianName).toBe('Parent Name');

    // Empty reason rejected
    const noReason = clinicReducer(
      state,
      withdrawConsent({ id: 'cns-minor', reason: ' ', actor: ADMIN })
    );
    expect(noReason.consents.find((c) => c.id === 'cns-minor')?.status).toBe('Active');

    state = clinicReducer(
      state,
      withdrawConsent({ id: 'cns-minor', reason: 'Guardian revoked', actor: ADMIN })
    );
    expect(state.consents.find((c) => c.id === 'cns-minor')?.status).toBe('Withdrawn');
  });

  it('submits and reviews patient deletion request without silent hard delete', () => {
    let state = clinicReducer(undefined, { type: '@@INIT' });
    state = clinicReducer(
      state,
      submitDataRightsRequest({
        actor: PATIENT,
        request: {
          id: 'drr-1',
          patientId: 'pat-101',
          type: 'Deletion',
          status: 'Pending',
          details: 'Request account review',
          requestedAt: new Date().toISOString(),
        },
      })
    );
    expect(state.dataRightsRequests.find((r) => r.id === 'drr-1')?.status).toBe('Pending');

    state = clinicReducer(
      state,
      reviewDataRightsRequest({
        id: 'drr-1',
        status: 'Approved',
        reviewNote: 'Retained per clinical retention rules',
        actor: ADMIN,
      })
    );
    expect(state.dataRightsRequests.find((r) => r.id === 'drr-1')?.status).toBe('Approved');
    // Patient record MUST still exist (no silent hard delete!)
    expect(state.patients.some((p) => p.id === 'pat-101')).toBe(true);
  });
});
