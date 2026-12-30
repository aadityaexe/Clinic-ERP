import { describe, expect, it } from 'vitest';
import { hasPermission } from '@/permissions/permissions';
import {
  calculateAdherenceRate,
  calculatePrescribedQuantity,
  createReminderKey,
  estimateRefill,
  generateCourseOccurrenceDates,
  isFutureDoseDate,
} from '@/utils/medicationMath';
import { calculateInvoiceTotals, getInvoiceLedgerSummary } from '@/utils/invoiceMath';
import {
  isNotificationReadByUser,
  isNotificationVisibleToUser,
  selectUnreadNotificationCount,
} from '@/features/clinic/selectors';
import clinicReducer, {
  addAppointment,
  addStockPurchase,
  createPrescription,
  dispensePrescription,
  logDoseConfirmation,
  markAllNotificationsRead,
  recordPayment,
  refundInvoice,
  revisePrescription,
  updateFollowUpStatus,
  updatePatient,
  updateQueueStatus,
} from '@/features/clinic/clinicSlice';
import { SEED_USERS } from '@/data/seedData';

const DOCTOR = { id: 'usr-doc-1', name: 'Dr. Arjun Mehta', role: 'doctor' as const };
const COMPOUNDER = { id: 'usr-comp-1', name: 'Suresh Verma', role: 'compounder' as const };
const ADMIN = { id: 'usr-admin-1', name: 'Ananya Kulkarni', role: 'admin' as const };
const PATIENT_RAHUL = { id: 'usr-pat-1', name: 'Rahul Sharma', role: 'patient' as const, patientId: 'pat-101' };

describe('RBAC Permission Matrix (F03–F04)', () => {
  it('restricts /admin dashboard permission to admin and super_admin only', () => {
    expect(hasPermission('admin', 'dashboard:admin:clinic')).toBe(true);
    expect(hasPermission('super_admin', 'dashboard:admin:clinic')).toBe(true);
    expect(hasPermission('doctor', 'dashboard:admin:clinic')).toBe(false);
    expect(hasPermission('compounder', 'dashboard:admin:clinic')).toBe(false);
  });

  it('prevents compounder from accessing EMR consultations or modifying prescriptions', () => {
    expect(hasPermission('compounder', 'consultations:read:clinic')).toBe(false);
    expect(hasPermission('compounder', 'prescriptions:write:clinic')).toBe(false);
    expect(hasPermission('compounder', 'prescriptions:dispense:clinic')).toBe(true);
  });

  it('blocks patient from dispensing prescriptions or confirming another patient dose', () => {
    const initial = clinicReducer(undefined, { type: '@@INIT' });
    const afterDispense = clinicReducer(
      initial,
      dispensePrescription({ id: 'rx-401', actor: PATIENT_RAHUL })
    );
    expect(afterDispense.prescriptions.find((r) => r.id === 'rx-401')?.status).toBe('Active');
    expect(afterDispense.auditLogs[0]?.action).toBe('RBAC_DENIED');

    // Attempt Rahul confirming Fatima's schedule (ms-503 belongs to pat-104)
    const afterCrossDose = clinicReducer(
      initial,
      logDoseConfirmation({
        scheduleId: 'ms-503',
        logId: 'dl-4',
        status: 'Taken',
        actor: PATIENT_RAHUL,
      })
    );
    expect(afterCrossDose.auditLogs[0]?.action).toBe('RBAC_DENIED');
    expect(afterCrossDose.medicationSchedules.find((m) => m.id === 'ms-503')?.actualRemainingUnits).toBe(3);
  });
});

describe('Recipient-Scoped Notifications (F05)', () => {
  it('matches targeted notifications by exact user ID and keeps read state per recipient', () => {
    const initial = clinicReducer(undefined, { type: '@@INIT' });
    const docUser = SEED_USERS.find((u) => u.id === 'usr-doc-1')!;
    const patUser = SEED_USERS.find((u) => u.id === 'usr-pat-1')!;

    const targeted = initial.notifications.find((n) => n.recipientUserId === 'usr-pat-1')!;
    expect(isNotificationVisibleToUser(targeted, patUser)).toBe(true);
    expect(isNotificationVisibleToUser(targeted, docUser)).toBe(false);

    const afterPatientReadAll = clinicReducer(initial, markAllNotificationsRead(PATIENT_RAHUL));
    expect(selectUnreadNotificationCount(afterPatientReadAll.notifications, patUser)).toBe(0);
    // Doctor unread count MUST remain untouched!
    expect(selectUnreadNotificationCount(afterPatientReadAll.notifications, docUser)).toBeGreaterThan(0);
    expect(isNotificationReadByUser(afterPatientReadAll.notifications.find((n) => n.id === 'ntf-2')!, docUser.id)).toBe(false);
  });
});

describe('Medication Calculations & Full-Course Schedules (F11–F13)', () => {
  it('generates exact dated occurrences for OD, BD, QOD, WEEKLY, and empty for SOS', () => {
    expect(generateCourseOccurrenceDates('2026-12-01', 5, 'OD')).toHaveLength(5);
    expect(generateCourseOccurrenceDates('2026-12-01', 5, 'BD')).toHaveLength(10);
    expect(generateCourseOccurrenceDates('2026-12-01', 5, 'QOD')).toHaveLength(3);
    expect(generateCourseOccurrenceDates('2026-12-01', 14, 'WEEKLY')).toHaveLength(2);
    expect(generateCourseOccurrenceDates('2026-12-01', 5, 'SOS')).toHaveLength(0);
  });

  it('computes prescribed quantity matching discrete schedule events', () => {
    expect(calculatePrescribedQuantity({ pattern: 'OD', doseUnitsPerIntake: 1, durationDays: 5 })).toBe(5);
    expect(calculatePrescribedQuantity({ pattern: 'BD', doseUnitsPerIntake: 1, durationDays: 7 })).toBe(14);
    expect(calculatePrescribedQuantity({ pattern: 'QOD', doseUnitsPerIntake: 1, durationDays: 5 })).toBe(3);
    expect(calculatePrescribedQuantity({ pattern: 'SOS', doseUnitsPerIntake: 1, durationDays: 5, sosMaxUnits: 10 })).toBe(10);
  });

  it('returns null adherence when no reports exist and includes skipped in denominator', () => {
    expect(calculateAdherenceRate(0, 0, 0)).toBeNull();
    expect(calculateAdherenceRate(8, 1, 1)).toBe(80);
  });

  it('blocks confirming future doses early and leaves undispensed supply unconfirmed', () => {
    const initial = clinicReducer(undefined, { type: '@@INIT' });
    const created = clinicReducer(
      initial,
      createPrescription({
        actor: DOCTOR,
        prescription: {
          id: 'rx-test-1',
          rxNumber: 'RX-TEST-1',
          patientId: 'pat-101',
          doctorId: DOCTOR.id,
          issuedAt: '2026-12-30T10:00:00Z',
          diagnosisSummary: 'Test URI',
          version: 1,
          status: 'Active',
          revisions: [],
          items: [
            {
              id: 'rxi-test-1',
              medicineId: 'med-1',
              brandName: 'Azithral 500',
              genericName: 'Azithromycin',
              strength: '500 mg',
              route: 'Oral',
              dosage: '1 tablet',
              pattern: 'OD',
              doseUnitsPerIntake: 1,
              mealInstruction: 'After Meal',
              durationDays: 5,
              startDate: '2026-12-30',
              endDate: '2027-01-04',
              totalQuantity: 5,
            },
          ],
        },
      })
    );
    const sched = created.medicationSchedules.find((m) => m.prescriptionId === 'rx-test-1')!;
    expect(sched.actualRemainingUnits).toBeNull();
    expect(sched.supplyStatus).toBe('unconfirmed');
    expect(sched.doseLogs).toHaveLength(5);

    const futureLog = sched.doseLogs[2];
    expect(isFutureDoseDate(futureLog.scheduledDate, '2026-12-30')).toBe(true);
    const blocked = clinicReducer(
      created,
      logDoseConfirmation({
        scheduleId: sched.id,
        logId: futureLog.id,
        status: 'Taken',
        actor: PATIENT_RAHUL,
        referenceDateIso: '2026-12-30',
      })
    );
    expect(blocked.medicationSchedules.find((m) => m.id === sched.id)?.doseLogs[2].status).toBe('Pending');
  });

  it('flags refill review accurately when supply is <= 3 days and returns completed after course end', () => {
    const low = estimateRefill({
      pattern: 'OD',
      doseUnitsPerIntake: 1,
      actualRemainingUnits: 2,
      startDateIso: '2026-12-01',
      durationDays: 40,
      referenceDateIso: '2026-12-30',
    });
    expect(low.needsRefillReview).toBe(true);
    expect(low.status).toBe('low_supply');

    const done = estimateRefill({
      pattern: 'OD',
      doseUnitsPerIntake: 1,
      actualRemainingUnits: 0,
      startDateIso: '2026-12-01',
      durationDays: 5,
      referenceDateIso: '2026-12-30',
    });
    expect(done.status).toBe('completed');
    expect(done.needsRefillReview).toBe(false);
  });

  it('generates deterministic idempotency reminder keys', () => {
    expect(createReminderKey('ms-1', '2026-12-30', '09:00')).toBe('ms-1::2026-12-30::09:00');
  });
});

describe('FEFO Dispensing, Ledger & Duplicate Prevention (F07–F08, F10)', () => {
  it('blocks dispensing expired stock and prevents duplicate deduction after note revision', () => {
    const initial = clinicReducer(undefined, { type: '@@INIT' });

    // Force med-1 batch expired
    const withExpired = {
      ...initial,
      inventory: initial.inventory.map((it) =>
        it.id === 'med-1'
          ? { ...it, batches: it.batches.map((b) => ({ ...b, expiryDate: '2020-01-01' })) }
          : it
      ),
    };
    const blockedExpired = clinicReducer(
      withExpired,
      dispensePrescription({ id: 'rx-401', actor: COMPOUNDER })
    );
    expect(blockedExpired.prescriptions.find((r) => r.id === 'rx-401')?.status).toBe('Active');
    expect(blockedExpired.lastError).toContain('insufficient non-expired stock');

    // Valid dispense then note revision then second dispense must NOT deduct twice!
    const once = clinicReducer(initial, dispensePrescription({ id: 'rx-401', actor: COMPOUNDER }));
    const qtyAfterFirst = once.inventory.find((i) => i.id === 'med-1')!.batches[0].quantity;
    expect(qtyAfterFirst).toBe(59);

    const revised = clinicReducer(
      once,
      revisePrescription({
        id: 'rx-401',
        reason: 'Clarified bedtime note',
        specialInstructions: 'Updated note',
        actor: DOCTOR,
      })
    );
    const rxAfterRev = revised.prescriptions.find((r) => r.id === 'rx-401')!;
    expect(rxAfterRev.status).toBe('Dispensed'); // Still fulfilled!
    expect(rxAfterRev.revisions[rxAfterRev.revisions.length - 1]?.previousItems?.length).toBeGreaterThan(0);

    const twice = clinicReducer(revised, dispensePrescription({ id: 'rx-401', actor: COMPOUNDER }));
    expect(twice.inventory.find((i) => i.id === 'med-1')!.batches[0].quantity).toBe(59);
  });
});

describe('Queue Concurrency & Appointment Validation (F16–F17)', () => {
  it('prevents two patients from being In Consultation simultaneously for the same doctor', () => {
    const initial = clinicReducer(undefined, { type: '@@INIT' });
    // que-1 is already In Consultation for usr-doc-1
    const next = clinicReducer(
      initial,
      updateQueueStatus({ id: 'que-2', status: 'In Consultation', actor: DOCTOR })
    );
    expect(next.queue.find((q) => q.id === 'que-2')?.status).toBe('Waiting');
    expect(next.lastError).toContain('already in consultation');
  });

  it('rejects duplicate active appointment slot for the same doctor/date/time', () => {
    const initial = clinicReducer(undefined, { type: '@@INIT' });
    const existing = initial.appointments[0];
    const next = clinicReducer(
      initial,
      addAppointment({
        actor: COMPOUNDER,
        appointment: {
          id: 'apt-dup',
          patientId: 'pat-102',
          doctorId: existing.doctorId,
          date: existing.date,
          timeSlot: existing.timeSlot,
          type: 'Consultation',
          reason: 'Conflicting booking',
          status: 'Scheduled',
          createdAt: new Date().toISOString(),
        },
      })
    );
    expect(next.appointments.some((a) => a.id === 'apt-dup')).toBe(false);
    expect(next.lastError).toContain('Slot conflict');
  });
});

describe('Billing Ledger, Overpayment & Refunds (F18–F20)', () => {
  it('calculates subtotal, discount, tax, and total accurately', () => {
    const totals = calculateInvoiceTotals([{ quantity: 2, unitPrice: 500 }], 100, 18);
    expect(totals.subtotal).toBe(1000);
    expect(totals.discount).toBe(100);
    expect(totals.taxableAmount).toBe(900);
    expect(totals.taxAmount).toBe(162);
    expect(totals.totalAmount).toBe(1062);
  });

  it('rejects overpayment and reconciles refunds strictly via ledger', () => {
    const initial = clinicReducer(undefined, { type: '@@INIT' });
    const overpaid = clinicReducer(
      initial,
      recordPayment({
        invoiceId: 'inv-604', // total 600
        actor: COMPOUNDER,
        payment: {
          id: 'pay-over',
          amount: 1000,
          method: 'UPI',
          paidAt: new Date().toISOString(),
          reference: 'UPI-OVER',
          receivedBy: COMPOUNDER.name,
        },
      })
    );
    expect(overpaid.invoices.find((i) => i.id === 'inv-604')?.paidAmount).toBe(0);
    expect(overpaid.lastError).toContain('exceeds balance due');

    const refunded = clinicReducer(
      initial,
      refundInvoice({ invoiceId: 'inv-601', amount: 600, reason: 'Cancelled pharmacy items', actor: ADMIN })
    );
    const inv = refunded.invoices.find((i) => i.id === 'inv-601')!;
    const summary = getInvoiceLedgerSummary(inv);
    expect(summary.netCollected).toBe(0);
    expect(summary.totalRefunded).toBe(600);
    expect(summary.derivedStatus).toBe('Refunded');
  });
});

describe('Inventory Purchase Validation & Follow-ups (F21, F23)', () => {
  it('rejects expired batch entries and duplicate batch numbers', () => {
    const initial = clinicReducer(undefined, { type: '@@INIT' });
    const expired = clinicReducer(
      initial,
      addStockPurchase({
        itemId: 'med-1',
        batchNumber: 'NEW-999',
        expiryDate: '2020-01-01',
        quantity: 20,
        purchasePrice: 10,
        supplierId: 'sup-1',
        actor: ADMIN,
      })
    );
    expect(expired.lastError).toContain('future date');

    const dup = clinicReducer(
      initial,
      addStockPurchase({
        itemId: 'med-1',
        batchNumber: 'AZT-2604A',
        expiryDate: '2028-01-01',
        quantity: 20,
        purchasePrice: 10,
        supplierId: 'sup-1',
        actor: ADMIN,
      })
    );
    expect(dup.lastError).toContain('already exists');
  });

  it('converts accepted follow-up request into a linked scheduled appointment', () => {
    const initial = clinicReducer(undefined, { type: '@@INIT' });
    const fu = initial.followUps[0];
    const next = clinicReducer(
      initial,
      updateFollowUpStatus({ id: fu.id, status: 'Accepted', actor: COMPOUNDER })
    );
    const updated = next.followUps.find((f) => f.id === fu.id)!;
    expect(updated.status).toBe('Scheduled');
    expect(updated.appointmentId).toBeTruthy();
  });
});

describe('Stage C Regression Tests (Patient Edit & Partial Refunds)', () => {
  it('logs changed fields on authorized patient update and blocks cross-patient edits', () => {
    const initial = clinicReducer(undefined, { type: '@@INIT' });
    const updated = clinicReducer(
      initial,
      updatePatient({
        id: 'pat-101',
        actor: ADMIN,
        patch: { phone: '+91 90000 11111', status: 'Follow-up Due' },
      })
    );
    expect(updated.patients.find((p) => p.id === 'pat-101')?.phone).toBe('+91 90000 11111');
    expect(updated.auditLogs[0]?.action).toBe('PATIENT_UPDATED');
    expect(updated.auditLogs[0]?.details).toContain('phone');

    const denied = clinicReducer(
      initial,
      updatePatient({
        id: 'pat-102',
        actor: PATIENT_RAHUL,
        patch: { phone: '+91 00000 00000' },
      })
    );
    expect(denied.patients.find((p) => p.id === 'pat-102')?.phone).not.toBe('+91 00000 00000');
    expect(denied.auditLogs[0]?.action).toBe('RBAC_DENIED');
  });

  it('supports multiple partial refunds and blocks excess, zero, and empty-reason refunds', () => {
    const initial = clinicReducer(undefined, { type: '@@INIT' });
    // inv-602 has paidAmount 1100
    const first = clinicReducer(
      initial,
      refundInvoice({ invoiceId: 'inv-602', amount: 300, reason: 'Billing correction', actor: ADMIN })
    );
    const afterFirst = getInvoiceLedgerSummary(first.invoices.find((i) => i.id === 'inv-602')!);
    expect(afterFirst.totalRefunded).toBe(300);
    expect(afterFirst.refundableAmount).toBe(800);

    const excess = clinicReducer(
      first,
      refundInvoice({ invoiceId: 'inv-602', amount: 900, reason: 'Excess test', actor: ADMIN })
    );
    expect(excess.lastError).toContain('exceeds refundable amount');

    const emptyReason = clinicReducer(
      first,
      refundInvoice({ invoiceId: 'inv-602', amount: 100, reason: '   ', actor: ADMIN })
    );
    expect(emptyReason.lastError).toContain('reason is required');

    const zero = clinicReducer(
      first,
      refundInvoice({ invoiceId: 'inv-602', amount: 0, reason: 'Zero test', actor: ADMIN })
    );
    expect(zero.lastError).toContain('positive number');

    const second = clinicReducer(
      first,
      refundInvoice({ invoiceId: 'inv-602', amount: 800, reason: 'Service cancellation', actor: ADMIN })
    );
    const afterSecond = getInvoiceLedgerSummary(second.invoices.find((i) => i.id === 'inv-602')!);
    expect(afterSecond.totalRefunded).toBe(1100);
    expect(afterSecond.derivedStatus).toBe('Refunded');
  });
});
