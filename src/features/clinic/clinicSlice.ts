import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { format } from 'date-fns';
import type {
  Appointment,
  AppointmentStatus,
  AuditLog,
  ClinicSettings,
  Consultation,
  FollowUp,
  Invoice,
  MedicationSchedule,
  NotificationItem,
  Patient,
  PatientDocument,
  PaymentRecord,
  Prescription,
  QueueEntry,
  RefundRecord,
  UserAccount,
  UserRole,
} from '@/types/domain';
import {
  SEED_APPOINTMENTS,
  SEED_AUDIT_LOGS,
  SEED_CONSULTATIONS,
  SEED_FOLLOWUPS,
  SEED_INVOICES,
  SEED_MEDICATION_SCHEDULES,
  SEED_NOTIFICATIONS,
  SEED_PATIENTS,
  SEED_PRESCRIPTIONS,
  SEED_QUEUE,
  SEED_SETTINGS,
  SEED_USERS,
} from '@/data/seedData';
import { hasPermission, type Permission } from '@/permissions/permissions';
import {
  DOSING_TIMES_MAP,
  createReminderKey,
  generateCourseOccurrenceDates,
  isFutureDoseDate,
} from '@/utils/medicationMath';
import { getInvoiceLedgerSummary, roundMoney } from '@/utils/invoiceMath';
import { generateId } from '@/utils/formatters';
import { isNotificationVisibleToUser } from './selectors';

export interface ClinicState {
  settings: ClinicSettings;
  staff: UserAccount[];
  patients: Patient[];
  appointments: Appointment[];
  queue: QueueEntry[];
  consultations: Consultation[];
  prescriptions: Prescription[];
  medicationSchedules: MedicationSchedule[];
  invoices: Invoice[];
  followUps: FollowUp[];
  notifications: NotificationItem[];
  auditLogs: AuditLog[];
  lastError: string | null;
}

const initialState: ClinicState = {
  settings: SEED_SETTINGS,
  staff: SEED_USERS,
  patients: SEED_PATIENTS,
  appointments: SEED_APPOINTMENTS,
  queue: SEED_QUEUE,
  consultations: SEED_CONSULTATIONS,
  prescriptions: SEED_PRESCRIPTIONS,
  medicationSchedules: SEED_MEDICATION_SCHEDULES,
  invoices: SEED_INVOICES,
  followUps: SEED_FOLLOWUPS,
  notifications: SEED_NOTIFICATIONS,
  auditLogs: SEED_AUDIT_LOGS,
  lastError: null,
};

export interface ActorMeta {
  id: string;
  name: string;
  role: UserRole;
  patientId?: string;
}

function appendAudit(
  state: ClinicState,
  actor: ActorMeta,
  action: string,
  resource: string,
  resourceId: string,
  details: string,
  severity: AuditLog['severity'] = 'info'
) {
  state.auditLogs.unshift({
    id: generateId('AUD'),
    timestamp: new Date().toISOString(),
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action,
    resource,
    resourceId,
    details,
    severity,
  });
}

function resolveAuthoritativeActor(state: ClinicState, actor: ActorMeta): UserAccount | null {
  const account = state.staff.find((s) => s.id === actor.id);
  if (!account || !account.active) return null;
  return account;
}

function authorize(
  state: ClinicState,
  actor: ActorMeta,
  permission: Permission,
  resource: string,
  resourceId: string,
  reason: string
): UserAccount | null {
  const account = resolveAuthoritativeActor(state, actor);
  if (!account || !hasPermission(account.role, permission)) {
    state.lastError = reason;
    appendAudit(state, actor, 'RBAC_DENIED', resource, resourceId, reason, 'warning');
    return null;
  }
  state.lastError = null;
  return account;
}

export const clinicSlice = createSlice({
  name: 'clinic',
  initialState,
  reducers: {
    clearClinicError(state) {
      state.lastError = null;
    },

    // ── Patients ──
    addPatient(state, action: PayloadAction<{ patient: Patient; actor: ActorMeta }>) {
      const { patient, actor } = action.payload;
      const auth = authorize(
        state,
        actor,
        'patients:write:clinic',
        'Patient',
        patient.patientCode,
        'Blocked unauthorized attempt to register patient.'
      );
      if (!auth) return;
      state.patients.unshift(patient);
      appendAudit(
        state,
        auth,
        'PATIENT_CREATED',
        'Patient',
        patient.patientCode,
        `Registered new patient ${patient.fullName}.`
      );
    },

    updatePatient(
      state,
      action: PayloadAction<{ id: string; patch: Partial<Patient>; actor: ActorMeta }>
    ) {
      const { id, patch, actor } = action.payload;
      const account = resolveAuthoritativeActor(state, actor);
      if (!account) {
        appendAudit(state, actor, 'RBAC_DENIED', 'Patient', id, 'Inactive or unknown actor.', 'warning');
        return;
      }

      const idx = state.patients.findIndex((p) => p.id === id);
      if (idx === -1) return;

      const isClinicWriter = hasPermission(account.role, 'patients:write:clinic');
      const isOwnPatientUpdater =
        hasPermission(account.role, 'patients:update:own') && account.patientId === id;

      if (!isClinicWriter && !isOwnPatientUpdater) {
        state.lastError = 'Not authorized to update this patient record.';
        appendAudit(
          state,
          account,
          'RBAC_DENIED',
          'Patient',
          state.patients[idx].patientCode,
          'Blocked unauthorized attempt to modify patient record.',
          'warning'
        );
        return;
      }

      // F04: Allowlist editable fields for patient self-service.
      const sanitizedPatch: Partial<Patient> = isClinicWriter
        ? patch
        : {
            ...(patch.phone !== undefined ? { phone: patch.phone } : {}),
            ...(patch.email !== undefined ? { email: patch.email } : {}),
            ...(patch.address !== undefined ? { address: patch.address } : {}),
            ...(patch.emergencyContact !== undefined
              ? { emergencyContact: patch.emergencyContact }
              : {}),
          };

      const prevRecord = state.patients[idx];
      const changedFields = (Object.keys(sanitizedPatch) as (keyof Patient)[]).filter(
        (key) => JSON.stringify(prevRecord[key]) !== JSON.stringify(sanitizedPatch[key])
      );
      state.patients[idx] = { ...prevRecord, ...sanitizedPatch };
      state.lastError = null;
      if (account.role === 'patient') {
        state.notifications.unshift({
          id: generateId('NTF'),
          recipientRole: 'admin',
          title: `Contact Updated · ${state.patients[idx].fullName}`,
          message: `${state.patients[idx].fullName} updated their contact details via the Patient Portal.`,
          type: 'system',
          createdAt: new Date().toISOString(),
          read: false,
          readByUserIds: [],
          simulated: true,
        });
      }
      appendAudit(
        state,
        account,
        'PATIENT_UPDATED',
        'Patient',
        state.patients[idx].patientCode,
        `Updated ${state.patients[idx].fullName}${changedFields.length ? ` (fields: ${changedFields.join(', ')})` : ''}.`
      );
    },

    addPatientDocument(
      state,
      action: PayloadAction<{ patientId: string; document: PatientDocument; actor: ActorMeta }>
    ) {
      const { patientId, document, actor } = action.payload;
      const auth = authorize(
        state,
        actor,
        'patients:write:clinic',
        'PatientDocument',
        patientId,
        'Blocked unauthorized document metadata upload.'
      );
      if (!auth) return;
      const patient = state.patients.find((p) => p.id === patientId);
      if (!patient) return;
      patient.documents.unshift(document);
      appendAudit(
        state,
        auth,
        'DOCUMENT_METADATA_ADDED',
        'PatientDocument',
        patient.patientCode,
        `Added metadata record (${document.category}): ${document.title}.`
      );
    },

    // ── Appointments & Queue ──
    addAppointment(state, action: PayloadAction<{ appointment: Appointment; actor: ActorMeta }>) {
      const { appointment, actor } = action.payload;
      const auth = authorize(
        state,
        actor,
        'appointments:write:clinic',
        'Appointment',
        appointment.id,
        'Blocked unauthorized appointment booking.'
      );
      if (!auth) return;

      // F17: Prevent conflicting active slot for the same doctor/date/time.
      const conflict = state.appointments.some(
        (a) =>
          a.doctorId === appointment.doctorId &&
          a.date === appointment.date &&
          a.timeSlot === appointment.timeSlot &&
          a.status !== 'Cancelled' &&
          a.status !== 'No Show'
      );
      if (conflict) {
        state.lastError = `Slot conflict: doctor already has an appointment on ${appointment.date} at ${appointment.timeSlot}.`;
        return;
      }

      state.appointments.unshift(appointment);
      state.lastError = null;
      appendAudit(
        state,
        auth,
        'APPOINTMENT_BOOKED',
        'Appointment',
        appointment.id,
        `Booked ${appointment.type} on ${appointment.date} at ${appointment.timeSlot}.`
      );
    },

    updateAppointmentStatus(
      state,
      action: PayloadAction<{ id: string; status: AppointmentStatus; actor: ActorMeta }>
    ) {
      const { id, status, actor } = action.payload;
      const auth = authorize(
        state,
        actor,
        'appointments:write:clinic',
        'Appointment',
        id,
        'Blocked unauthorized appointment status update.'
      );
      if (!auth) return;

      const apt = state.appointments.find((a) => a.id === id);
      if (!apt) return;
      apt.status = status;

      if (status === 'Checked In') {
        const alreadyQueued = state.queue.some((q) => q.appointmentId === apt.id);
        if (!alreadyQueued) {
          const sessionDate = apt.date;
          const sameSession = state.queue.filter(
            (q) => (q.sessionDate ?? sessionDate) === sessionDate && q.doctorId === apt.doctorId
          );
          const maxToken = sameSession.reduce((max, q) => Math.max(max, q.tokenNumber), 0);
          const token = apt.tokenNumber ?? maxToken + 1;
          apt.tokenNumber = token;
          state.queue.push({
            id: generateId('QUE'),
            appointmentId: apt.id,
            patientId: apt.patientId,
            doctorId: apt.doctorId,
            sessionDate,
            tokenNumber: token,
            status: 'Waiting',
            checkInTime: format(new Date(), 'HH:mm'),
            priority: 'Normal',
          });
        }
      } else if (status === 'Cancelled' || status === 'No Show') {
        const q = state.queue.find((entry) => entry.appointmentId === apt.id);
        if (q && q.status !== 'Completed') {
          q.status = 'Cancelled';
        }
      }

      appendAudit(
        state,
        auth,
        'APPOINTMENT_STATUS',
        'Appointment',
        apt.id,
        `Updated appointment status to ${status}.`
      );
    },

    updateQueueStatus(
      state,
      action: PayloadAction<{ id: string; status: QueueEntry['status']; actor: ActorMeta }>
    ) {
      const { id, status, actor } = action.payload;
      const auth = authorize(
        state,
        actor,
        'queue:write:clinic',
        'Queue',
        id,
        'Blocked unauthorized queue transition.'
      );
      if (!auth) return;

      const entry = state.queue.find((q) => q.id === id);
      if (!entry) return;

      // F16: Enforce one active 'In Consultation' per doctor per session.
      if (status === 'In Consultation') {
        const activeOther = state.queue.find(
          (q) =>
            q.id !== entry.id &&
            q.doctorId === entry.doctorId &&
            (q.sessionDate ?? 'current') === (entry.sessionDate ?? 'current') &&
            q.status === 'In Consultation'
        );
        if (activeOther) {
          state.lastError = `Token #${activeOther.tokenNumber} is already in consultation with this doctor. Complete it first.`;
          return;
        }
      }

      entry.status = status;
      const apt = state.appointments.find((a) => a.id === entry.appointmentId);
      if (apt) {
        if (status === 'In Consultation') apt.status = 'In Consultation';
        if (status === 'Completed') apt.status = 'Completed';
        if (status === 'Cancelled') apt.status = 'Cancelled';
      }
      state.lastError = null;
      appendAudit(
        state,
        auth,
        'QUEUE_UPDATED',
        'Queue',
        `Token #${entry.tokenNumber}`,
        `Queue status changed to ${status}.`
      );
    },

    // ── Consultations & EMR ──
    addConsultation(
      state,
      action: PayloadAction<{ consultation: Consultation; actor: ActorMeta }>
    ) {
      const { consultation, actor } = action.payload;
      const auth = authorize(
        state,
        actor,
        'consultations:write:clinic',
        'Consultation',
        consultation.id,
        'Blocked unauthorized attempt to create/sign clinical consultation.'
      );
      if (!auth) return;

      state.consultations.unshift(consultation);
      const patient = state.patients.find((p) => p.id === consultation.patientId);
      if (patient) {
        patient.lastVisitAt = consultation.date;
      }

      // F23: Automatically create linked follow-up if specified.
      if (consultation.followUpDate) {
        state.followUps.unshift({
          id: generateId('FU').toLowerCase(),
          patientId: consultation.patientId,
          doctorId: auth.id,
          consultationId: consultation.id,
          dueDate: consultation.followUpDate,
          reason: `Follow-up for ${consultation.diagnosis}`,
          status: 'Scheduled',
          channel: 'In-Clinic',
        });
      }

      appendAudit(
        state,
        auth,
        'CONSULTATION_SIGNED',
        'Consultation',
        consultation.id,
        `Recorded signed EMR note: ${consultation.diagnosis}.`
      );
    },

    // ── Prescriptions (immutable full snapshots, F10; unconfirmed supply until dispense, F11; full-course dates, F12) ──
    createPrescription(
      state,
      action: PayloadAction<{ prescription: Prescription; actor: ActorMeta }>
    ) {
      const { prescription, actor } = action.payload;
      const auth = authorize(
        state,
        actor,
        'prescriptions:write:clinic',
        'Prescription',
        prescription.rxNumber,
        'Blocked unauthorized attempt to issue doctor prescription.'
      );
      if (!auth) return;

      state.prescriptions.unshift(prescription);

      prescription.items.forEach((item) => {
        const startStr = item.startDate || format(new Date(), 'yyyy-MM-dd');
        const schedId = generateId('MS');
        const occurrences = generateCourseOccurrenceDates(startStr, item.durationDays, item.pattern);
        const times = DOSING_TIMES_MAP[item.pattern] ?? [];

        state.medicationSchedules.unshift({
          id: schedId,
          prescriptionId: prescription.id,
          prescriptionItemId: item.id,
          patientId: prescription.patientId,
          doctorId: prescription.doctorId,
          medicineName: item.brandName,
          strength: item.strength,
          pattern: item.pattern,
          doseUnitsPerIntake: item.doseUnitsPerIntake,
          mealInstruction: item.mealInstruction,
          instructions: item.instructions,
          startDate: startStr,
          durationDays: item.durationDays,
          prescribedTotalUnits: item.totalQuantity,
          dispensedTotalUnits: 0,
          // F11: Unknown/unconfirmed until actual patient reconciliation.
          actualRemainingUnits: null,
          supplyStatus: 'unconfirmed',
          reminderTimes: times,
          refillReviewed: false,
          simulatedDelivery: true,
          doseLogs: occurrences.map((occ) => ({
            id: generateId('DL'),
            reminderKey: createReminderKey(schedId, occ.dateYmd, occ.timeHm),
            scheduledDate: occ.dateYmd,
            scheduledTime: occ.timeHm,
            status: 'Pending',
          })),
        });
      });

      state.notifications.unshift({
        id: generateId('NTF'),
        recipientRole: 'admin',
        title: `New Prescription Issued · ${prescription.rxNumber}`,
        message: `${prescription.items.length} medicine(s) saved in patient clinical record.`,
        type: 'appointment',
        createdAt: new Date().toISOString(),
        read: false,
        readByUserIds: [],
        simulated: true,
      });

      const rxPatientUser = state.staff.find((s) => s.patientId === prescription.patientId);
      if (rxPatientUser) {
        state.notifications.unshift({
          id: generateId('NTF'),
          recipientRole: 'patient',
          recipientUserId: rxPatientUser.id,
          title: `New Prescription Issued · ${prescription.rxNumber}`,
          message: `${auth.name} issued ${prescription.items.length} medicine(s). Your medication schedule is now active in the portal.`,
          type: 'clinical',
          createdAt: new Date().toISOString(),
          read: false,
          readByUserIds: [],
          simulated: true,
        });
      }

      appendAudit(
        state,
        auth,
        'PRESCRIPTION_SIGNED',
        'Prescription',
        prescription.rxNumber,
        `Issued signed Rx (${prescription.items.length} medicines) with full dated medication schedules.`
      );
    },

    revisePrescription(
      state,
      action: PayloadAction<{
        id: string;
        reason: string;
        specialInstructions: string;
        actor: ActorMeta;
      }>
    ) {
      const { id, reason, specialInstructions, actor } = action.payload;
      const rx = state.prescriptions.find((p) => p.id === id);
      if (!rx) return;

      const auth = authorize(
        state,
        actor,
        'prescriptions:write:clinic',
        'Prescription',
        rx.rxNumber,
        'Non-doctor blocked from modifying doctor-authorized prescription.'
      );
      if (!auth) return;

      const nextVersion = rx.version + 1;
      // F10: Preserve full prior snapshot before mutating.
      rx.revisions.push({
        version: nextVersion,
        editedAt: new Date().toISOString(),
        editedBy: auth.name,
        reason,
        snapshotNote: specialInstructions || 'Instructions revised.',
        previousSpecialInstructions: rx.specialInstructions,
        previousItems: rx.items.map((it) => ({ ...it })),
      });
      rx.version = nextVersion;
      rx.specialInstructions = specialInstructions;
      // F08: Do NOT reopen dispensing status if already dispensed!
      if (rx.status === 'Active') {
        rx.status = 'Revised';
      }

      appendAudit(
        state,
        auth,
        'PRESCRIPTION_REVISED',
        'Prescription',
        rx.rxNumber,
        `Created v${nextVersion} preserving full prior snapshot. Reason: ${reason}.`
      );
    },

    // ── Medication Tracking & Dose Confirmations ──
    logDoseConfirmation(
      state,
      action: PayloadAction<{
        scheduleId: string;
        logId: string;
        status: 'Taken' | 'Missed' | 'Skipped';
        actor: ActorMeta;
        referenceDateIso?: string;
      }>
    ) {
      const { scheduleId, logId, status, actor, referenceDateIso } = action.payload;
      const account = resolveAuthoritativeActor(state, actor);
      if (!account) {
        appendAudit(state, actor, 'RBAC_DENIED', 'MedicationSchedule', scheduleId, 'Inactive actor.', 'warning');
        return;
      }

      const sched = state.medicationSchedules.find((m) => m.id === scheduleId);
      if (!sched) return;

      // F04: Patients may report ONLY their own medication schedules.
      const isOwnPatient =
        hasPermission(account.role, 'medications:report:own') &&
        account.patientId === sched.patientId;
      const isClinician = hasPermission(account.role, 'medications:review:clinic');

      if (!isOwnPatient && !isClinician) {
        state.lastError = 'Not authorized to log doses for this patient.';
        appendAudit(
          state,
          account,
          'RBAC_DENIED',
          'MedicationSchedule',
          sched.id,
          'Blocked unauthorized cross-patient or non-clinical dose log.',
          'warning'
        );
        return;
      }

      const log = sched.doseLogs.find((l) => l.id === logId);
      if (!log) return;

      // F12: Prevent confirming future doses early!
      if (status === 'Taken' && isFutureDoseDate(log.scheduledDate, referenceDateIso)) {
        state.lastError = 'Future scheduled doses cannot be marked taken early.';
        return;
      }

      const previousStatus = log.status;
      log.status = status;
      log.recordedAt = new Date().toISOString();
      log.reportedByRole = account.role;
      log.note =
        account.role === 'patient'
          ? `Patient reported ${status.toLowerCase()}`
          : `Clinician recorded ${status.toLowerCase()}`;

      // F11: Only decrement known supply when confirmed Taken.
      if (sched.actualRemainingUnits !== null) {
        if (previousStatus !== 'Taken' && status === 'Taken') {
          sched.actualRemainingUnits = Math.max(
            0,
            sched.actualRemainingUnits - sched.doseUnitsPerIntake
          );
          if (sched.supplyStatus === 'confirmed') sched.supplyStatus = 'estimated';
        } else if (previousStatus === 'Taken' && status !== 'Taken') {
          sched.actualRemainingUnits += sched.doseUnitsPerIntake;
        }
      }

      state.lastError = null;
      if (account.role === 'patient') {
        const patName = state.patients.find((p) => p.id === sched.patientId)?.fullName ?? account.name;
        state.notifications.unshift({
          id: generateId('NTF'),
          recipientRole: 'doctor',
          title: `Dose ${status} · ${patName}`,
          message: `${patName} logged ${sched.medicineName} (${log.scheduledTime}) as ${status} via portal.`,
          type: 'clinical',
          createdAt: new Date().toISOString(),
          read: false,
          readByUserIds: [],
          simulated: true,
        });
      }
      appendAudit(
        state,
        account,
        'DOSE_LOGGED',
        'MedicationSchedule',
        sched.id,
        `${sched.medicineName} marked ${status} (${log.scheduledDate} ${log.scheduledTime}).`
      );
    },

    markRefillReviewed(state, action: PayloadAction<{ scheduleId: string; actor: ActorMeta }>) {
      const { scheduleId, actor } = action.payload;
      const auth = authorize(
        state,
        actor,
        'medications:review:clinic',
        'MedicationSchedule',
        scheduleId,
        'Blocked unauthorized refill review.'
      );
      if (!auth) return;

      const sched = state.medicationSchedules.find((m) => m.id === scheduleId);
      if (!sched) return;
      sched.refillReviewed = true;
      appendAudit(
        state,
        auth,
        'REFILL_REVIEWED',
        'MedicationSchedule',
        sched.id,
        `Clinician reviewed refill status for ${sched.medicineName} (no auto-renewal applied).`
      );
    },

    // ── Billing & Payments (F18, F19, F20) ──
    createInvoice(state, action: PayloadAction<{ invoice: Invoice; actor: ActorMeta }>) {
      const { invoice, actor } = action.payload;
      const auth = authorize(
        state,
        actor,
        'billing:write:clinic',
        'Invoice',
        invoice.invoiceNumber,
        'Blocked unauthorized invoice creation.'
      );
      if (!auth) return;

      state.invoices.unshift(invoice);
      appendAudit(
        state,
        auth,
        'INVOICE_CREATED',
        'Invoice',
        invoice.invoiceNumber,
        `Generated invoice totaling ₹${invoice.totalAmount}.`
      );
    },

    recordPayment(
      state,
      action: PayloadAction<{ invoiceId: string; payment: PaymentRecord; actor: ActorMeta }>
    ) {
      const { invoiceId, payment, actor } = action.payload;
      const account = resolveAuthoritativeActor(state, actor);
      if (!account) return;

      const inv = state.invoices.find((i) => i.id === invoiceId);
      if (!inv) return;

      const isBillingStaff = hasPermission(account.role, 'billing:write:clinic');
      const isOwnPatientIntent =
        hasPermission(account.role, 'payments:intent:own') && account.patientId === inv.patientId;

      if (!isBillingStaff && !isOwnPatientIntent) {
        state.lastError = 'Not authorized to record payment on this invoice.';
        appendAudit(
          state,
          account,
          'RBAC_DENIED',
          'Invoice',
          inv.invoiceNumber,
          'Blocked unauthorized payment attempt.',
          'warning'
        );
        return;
      }

      // F18: Validate finite positive amount, no duplicate ID/reference, no overpayment.
      if (!Number.isFinite(payment.amount) || payment.amount <= 0) {
        state.lastError = 'Payment amount must be a positive finite number.';
        return;
      }
      if (inv.payments.some((p) => p.id === payment.id || p.reference === payment.reference)) {
        state.lastError = 'Duplicate payment reference rejected.';
        return;
      }

      const ledger = getInvoiceLedgerSummary(inv);
      if (roundMoney(payment.amount) > ledger.balanceDue) {
        state.lastError = `Payment of ₹${payment.amount} exceeds balance due of ₹${ledger.balanceDue}.`;
        return;
      }

      inv.payments.push({ ...payment, amount: roundMoney(payment.amount) });
      const updated = getInvoiceLedgerSummary(inv);
      inv.paidAmount = updated.grossPaid;
      inv.status = updated.derivedStatus;
      state.lastError = null;

      if (account.role === 'patient') {
        const patName = state.patients.find((p) => p.id === inv.patientId)?.fullName ?? account.name;
        state.notifications.unshift({
          id: generateId('NTF'),
          recipientRole: 'admin',
          title: `Payment Received · ${inv.invoiceNumber}`,
          message: `${patName} submitted demo ${payment.method} payment of ₹${roundMoney(payment.amount)}.`,
          type: 'billing',
          createdAt: new Date().toISOString(),
          read: false,
          readByUserIds: [],
          simulated: true,
        });
      }

      appendAudit(
        state,
        account,
        'PAYMENT_RECORDED',
        'Invoice',
        inv.invoiceNumber,
        `Recorded ${payment.method} payment of ₹${roundMoney(payment.amount)} (${payment.reference}).`
      );
    },

    refundInvoice(
      state,
      action: PayloadAction<{ invoiceId: string; amount: number; reason: string; actor: ActorMeta }>
    ) {
      const { invoiceId, amount, reason, actor } = action.payload;
      const auth = authorize(
        state,
        actor,
        'billing:refund:clinic',
        'Invoice',
        invoiceId,
        'Blocked unauthorized refund attempt.'
      );
      if (!auth) return;

      const inv = state.invoices.find((i) => i.id === invoiceId);
      if (!inv) return;

      if (!Number.isFinite(amount) || amount <= 0) {
        state.lastError = 'Refund amount must be a positive number.';
        return;
      }
      if (!reason.trim()) {
        state.lastError = 'Refund reason is required.';
        return;
      }

      const ledger = getInvoiceLedgerSummary(inv);
      if (roundMoney(amount) > ledger.refundableAmount) {
        state.lastError = `Refund of ₹${amount} exceeds refundable amount of ₹${ledger.refundableAmount}.`;
        return;
      }

      const refundEntry: RefundRecord = {
        id: generateId('REF'),
        invoiceId: inv.id,
        amount: roundMoney(amount),
        reason: reason.trim(),
        reference: `REF-${Date.now().toString().slice(-6)}`,
        refundedBy: auth.name,
        refundedAt: new Date().toISOString(),
        originalPaymentId: inv.payments[0]?.id,
      };
      if (!inv.refunds) inv.refunds = [];
      inv.refunds.push(refundEntry);

      const updated = getInvoiceLedgerSummary(inv);
      inv.refundedAmount = updated.totalRefunded;
      inv.status = updated.derivedStatus;
      state.lastError = null;

      appendAudit(
        state,
        auth,
        'INVOICE_REFUNDED',
        'Invoice',
        inv.invoiceNumber,
        `Issued refund of ₹${refundEntry.amount} (${refundEntry.reference}). Reason: ${refundEntry.reason}.`,
        'warning'
      );
    },

    // ── Follow-ups (F23) ──
    addFollowUp(state, action: PayloadAction<{ followUp: FollowUp; actor: ActorMeta }>) {
      const { followUp, actor } = action.payload;
      const account = resolveAuthoritativeActor(state, actor);
      if (!account) return;

      const isStaffWriter = hasPermission(account.role, 'followups:write:clinic');
      const isPatientRequester =
        hasPermission(account.role, 'followups:request:own') &&
        account.patientId === followUp.patientId &&
        followUp.status === 'Requested';

      if (!isStaffWriter && !isPatientRequester) {
        state.lastError = 'Not authorized to create this follow-up.';
        appendAudit(state, account, 'RBAC_DENIED', 'FollowUp', followUp.id, 'Blocked unauthorized follow-up.', 'warning');
        return;
      }

      state.followUps.unshift(followUp);
      state.lastError = null;
      if (account.role === 'patient') {
        const patName = state.patients.find((p) => p.id === followUp.patientId)?.fullName ?? account.name;
        state.notifications.unshift({
          id: generateId('NTF'),
          recipientRole: 'admin',
          title: `Follow-up Requested · ${patName}`,
          message: `${patName} requested a review for ${followUp.dueDate}: ${followUp.reason}`,
          type: 'appointment',
          createdAt: new Date().toISOString(),
          read: false,
          readByUserIds: [],
          simulated: true,
        });
      }
      appendAudit(
        state,
        account,
        'FOLLOWUP_SCHEDULED',
        'FollowUp',
        followUp.id,
        `Recorded ${followUp.channel} follow-up (${followUp.status}) for ${followUp.dueDate}.`
      );
    },

    updateFollowUpStatus(
      state,
      action: PayloadAction<{ id: string; status: FollowUp['status']; actor: ActorMeta }>
    ) {
      const { id, status, actor } = action.payload;
      const auth = authorize(
        state,
        actor,
        'followups:write:clinic',
        'FollowUp',
        id,
        'Blocked unauthorized follow-up update.'
      );
      if (!auth) return;

      const fu = state.followUps.find((f) => f.id === id);
      if (!fu) return;
      fu.status = status;

      // F23: Accepting a follow-up request creates a linked scheduled appointment.
      if (status === 'Accepted' && !fu.appointmentId) {
        const newAptId = generateId('apt').toLowerCase();
        state.appointments.unshift({
          id: newAptId,
          patientId: fu.patientId,
          doctorId: fu.doctorId,
          date: fu.dueDate,
          timeSlot: '11:00',
          type: 'Follow-up',
          reason: fu.reason,
          status: 'Scheduled',
          createdAt: new Date().toISOString(),
        });
        fu.appointmentId = newAptId;
        fu.status = 'Scheduled';
      }

      appendAudit(
        state,
        auth,
        'FOLLOWUP_UPDATED',
        'FollowUp',
        fu.id,
        `Follow-up status updated to ${fu.status}.`
      );
    },

    // ── Notifications (F05: recipient-specific read state!) ──
    markNotificationRead(
      state,
      action: PayloadAction<{ id: string; userId: string } | string>
    ) {
      const id = typeof action.payload === 'string' ? action.payload : action.payload.id;
      const userId = typeof action.payload === 'string' ? undefined : action.payload.userId;
      const n = state.notifications.find((item) => item.id === id);
      if (!n) return;
      if (userId) {
        if (!n.readByUserIds) n.readByUserIds = n.read ? [userId] : [];
        if (!n.readByUserIds.includes(userId)) {
          n.readByUserIds.push(userId);
        }
      } else {
        n.read = true;
      }
    },

    markAllNotificationsRead(state, action: PayloadAction<ActorMeta | undefined>) {
      const actor = action.payload;
      if (!actor) return;
      const account = state.staff.find((s) => s.id === actor.id);
      if (!account) return;

      state.notifications.forEach((n) => {
        if (isNotificationVisibleToUser(n, account)) {
          if (!n.readByUserIds) n.readByUserIds = [];
          if (!n.readByUserIds.includes(account.id)) {
            n.readByUserIds.push(account.id);
          }
        }
      });
    },

    sendPatientReminderPreview(
      state,
      action: PayloadAction<{
        scheduleId: string;
        kind: 'dose' | 'refill';
        actor: ActorMeta;
      }>
    ) {
      const { scheduleId, kind, actor } = action.payload;
      const account = resolveAuthoritativeActor(state, actor);
      if (!account) return;

      const sched = state.medicationSchedules.find((m) => m.id === scheduleId);
      if (!sched) return;

      const isOwnPatient =
        hasPermission(account.role, 'medications:read:own') &&
        account.patientId === sched.patientId;
      if (!isOwnPatient) {
        appendAudit(
          state,
          account,
          'RBAC_DENIED',
          'Notification',
          scheduleId,
          'Blocked unauthorized patient reminder preview.',
          'warning'
        );
        return;
      }

      const recipientUser = state.staff.find((s) => s.patientId === sched.patientId);
      const isRefill = kind === 'refill';
      state.notifications.unshift({
        id: generateId('NTF'),
        recipientRole: 'patient',
        recipientUserId: recipientUser?.id,
        title: isRefill
          ? `Medication Follow-up Reminder · ${sched.medicineName} running low`
          : `Time to take ${sched.medicineName} (${sched.strength})`,
        message: isRefill
          ? `Simulated alert: Your ${sched.medicineName} supply is running low (${
              sched.actualRemainingUnits !== null ? `${sched.actualRemainingUnits} unit(s) left` : 'check supply'
            }). Request a medication follow-up before it runs out (no auto-renewal).`
          : `Simulated alert: It is time to take ${sched.medicineName} (${sched.strength}) — ${sched.mealInstruction}. Confirm in My Medications only after taking it.`,
        type: 'reminder',
        createdAt: new Date().toISOString(),
        read: false,
        readByUserIds: [],
        simulated: true,
      });
    },

    sendSimulatedNotification(
      state,
      action: PayloadAction<{
        title: string;
        message: string;
        recipientRole: UserRole | 'all';
        actor: ActorMeta;
      }>
    ) {
      const { title, message, recipientRole, actor } = action.payload;
      const auth = authorize(
        state,
        actor,
        'notifications:send:clinic',
        'Notification',
        recipientRole,
        'Blocked unauthorized simulated notification broadcast.'
      );
      if (!auth) return;

      state.notifications.unshift({
        id: generateId('NTF'),
        recipientRole,
        title,
        message,
        type: 'system',
        createdAt: new Date().toISOString(),
        read: false,
        readByUserIds: [],
        simulated: true,
      });
      appendAudit(
        state,
        auth,
        'SIMULATED_NOTIFICATION',
        'Notification',
        recipientRole,
        `Sent simulated alert: ${title}.`
      );
    },

    // ── Staff & Settings ──
    toggleStaffActive(state, action: PayloadAction<{ id: string; actor: ActorMeta }>) {
      const { id, actor } = action.payload;
      const auth = authorize(
        state,
        actor,
        'staff:write:clinic',
        'Staff',
        id,
        'Blocked unauthorized staff status change.'
      );
      if (!auth) return;

      const member = state.staff.find((s) => s.id === id);
      if (!member || member.id === auth.id) return;
      member.active = !member.active;
      appendAudit(
        state,
        auth,
        'STAFF_STATUS_CHANGED',
        'Staff',
        member.email,
        `Set ${member.name} account status to ${member.active ? 'Active' : 'Disabled'}.`,
        'warning'
      );
    },

    updateSettings(
      state,
      action: PayloadAction<{ patch: Partial<ClinicSettings>; actor: ActorMeta }>
    ) {
      const { patch, actor } = action.payload;
      const auth = authorize(
        state,
        actor,
        'settings:write:clinic',
        'ClinicSettings',
        'clinic',
        'Blocked unauthorized settings update.'
      );
      if (!auth) return;

      state.settings = { ...state.settings, ...patch };
      appendAudit(
        state,
        auth,
        'SETTINGS_UPDATED',
        'ClinicSettings',
        'clinic',
        'Updated clinic configuration settings.',
        'info'
      );
    },

    recordAuditEvent(
      state,
      action: PayloadAction<{
        actor: ActorMeta;
        actionName: string;
        resource: string;
        resourceId: string;
        details: string;
        severity?: AuditLog['severity'];
      }>
    ) {
      appendAudit(
        state,
        action.payload.actor,
        action.payload.actionName,
        action.payload.resource,
        action.payload.resourceId,
        action.payload.details,
        action.payload.severity ?? 'info'
      );
    },

    resetDemoData() {
      return initialState;
    },
  },
});

export const {
  clearClinicError,
  addPatient,
  updatePatient,
  addPatientDocument,
  addAppointment,
  updateAppointmentStatus,
  updateQueueStatus,
  addConsultation,
  createPrescription,
  revisePrescription,
  logDoseConfirmation,
  markRefillReviewed,
  createInvoice,
  recordPayment,
  refundInvoice,
  addFollowUp,
  updateFollowUpStatus,
  markNotificationRead,
  markAllNotificationsRead,
  sendPatientReminderPreview,
  sendSimulatedNotification,
  toggleStaffActive,
  updateSettings,
  recordAuditEvent,
  resetDemoData,
} = clinicSlice.actions;

export default clinicSlice.reducer;
