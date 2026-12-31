import type { DosingPattern } from '@/utils/medicationMath';

export type UserRole = 'admin' | 'doctor' | 'patient' | 'super_admin';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
  department?: string;
  phone: string;
  avatarColor: string;
  patientId?: string;
  active: boolean;
  lastLoginAt: string;
  passwordResetAt?: string;
}

export interface PatientDocument {
  id: string;
  title: string;
  category: 'Lab Report' | 'Imaging' | 'Discharge Summary' | 'ID Proof' | 'Prescription PDF';
  uploadedAt: string;
  uploadedBy: string;
  fileSize: string;
  notes?: string;
}

export interface Patient {
  id: string;
  patientCode: string;
  fullName: string;
  dob: string;
  gender: 'Male' | 'Female' | 'Other';
  bloodGroup: string;
  phone: string;
  email: string;
  address: string;
  emergencyContact: string;
  allergies: string[];
  chronicConditions: string[];
  registeredAt: string;
  lastVisitAt?: string;
  assignedDoctorId: string;
  documents: PatientDocument[];
  status: 'Active' | 'Follow-up Due' | 'Inactive';
}

export type AppointmentStatus =
  | 'Scheduled'
  | 'Checked In'
  | 'In Consultation'
  | 'Completed'
  | 'Cancelled'
  | 'No Show';

export interface Appointment {
  id: string;
  patientId: string;
  doctorId: string;
  date: string; // YYYY-MM-DD
  timeSlot: string; // HH:mm
  type: 'Consultation' | 'Follow-up' | 'Walk-in' | 'Procedure';
  reason: string;
  status: AppointmentStatus;
  tokenNumber?: number;
  notes?: string;
  rescheduledFrom?: { date: string; timeSlot: string };
  rescheduleReason?: string;
  cancelReason?: string;
  createdAt: string;
}

export type QueueStatus =
  | 'Waiting'
  | 'Called'
  | 'In Consultation'
  | 'Completed'
  | 'Skipped'
  | 'No Show'
  | 'Cancelled';

export type QueuePriority = 'Normal' | 'Urgent' | 'Emergency' | 'Senior';

export interface QueueStatusHistoryItem {
  from: QueueStatus | null;
  to: QueueStatus;
  at: string;
  by: string;
  role: UserRole;
  reason?: string;
}

export interface QueueEntry {
  id: string;
  /** Optional — Walk-in queue entries MUST NOT create fake appointment records. */
  appointmentId?: string;
  visitType?: 'Appointment' | 'Walk-in';
  visitReason?: string;
  patientId: string;
  doctorId: string;
  sessionDate?: string; // YYYY-MM-DD clinic session isolation
  tokenNumber: number;
  status: QueueStatus;
  checkInTime: string;
  checkedInAt?: string;
  calledAt?: string;
  consultationStartedAt?: string;
  completedAt?: string;
  statusReason?: string;
  priority: QueuePriority;
  statusHistory?: QueueStatusHistoryItem[];
}

export interface Vitals {
  bloodPressure?: string;
  heartRate?: number;
  temperatureF?: number;
  spO2?: number;
  weightKg?: number;
  heightCm?: number;
  measuredAt?: string;
  recordedBy?: string;
}

export interface Consultation {
  id: string;
  patientId: string;
  doctorId: string;
  appointmentId?: string;
  date: string;
  symptoms: string[];
  chiefComplaint: string;
  vitals: Vitals;
  examinationNotes: string;
  diagnosis: string;
  treatmentPlan: string;
  investigations: string[];
  followUpDate?: string;
  signed: boolean;
  signedAt?: string;
}

export interface PrescriptionItem {
  id: string;
  medicineId: string;
  brandName: string;
  genericName: string;
  strength: string;
  dosageForm?: string;
  route: 'Oral' | 'Topical' | 'IV' | 'IM' | 'Inhaled' | 'Drops';
  dosage: string;
  pattern: DosingPattern;
  doseUnitsPerIntake: number;
  mealInstruction: 'Before Meal' | 'After Meal' | 'With Meal' | 'Empty Stomach' | 'Anytime';
  durationDays: number;
  startDate: string;
  endDate: string;
  totalQuantity: number;
  instructions?: string;
}

export interface PrescriptionRevision {
  version: number;
  editedAt: string;
  editedBy: string;
  reason: string;
  snapshotNote: string;
  previousSpecialInstructions?: string;
  previousItems?: PrescriptionItem[];
}

export interface MedicineCatalogItem {
  id: string;
  brandName: string;
  genericName: string;
  category: 'Tablet' | 'Capsule' | 'Syrup' | 'Injection' | 'Inhaler' | 'Topical' | 'Consumable';
  strength: string;
  unit: string;
}

export interface AllergyOverride {
  allergen: string;
  medicineName: string;
  genericName: string;
  reason: string;
  overriddenBy: string;
  overriddenAt: string;
}

export interface PrescriptionTemplate {
  id: string;
  name: string;
  diagnosisSummary: string;
  specialInstructions?: string;
  items: Omit<PrescriptionItem, 'id' | 'startDate' | 'endDate'>[];
  createdBy: string;
  createdAt: string;
}

export interface ConsentRecord {
  id: string;
  patientId: string;
  purpose: string;
  noticeVersion: string;
  grantedAt: string;
  grantedBy: string;
  guardianName?: string;
  guardianRelation?: string;
  status: 'Active' | 'Withdrawn';
  withdrawnAt?: string;
  withdrawReason?: string;
}

export interface DataRightsRequest {
  id: string;
  patientId: string;
  type: 'Export' | 'Correction' | 'Deletion';
  status: 'Pending' | 'In Review' | 'Approved' | 'Rejected' | 'Fulfilled';
  details: string;
  requestedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  reviewNote?: string;
}

export interface Prescription {
  id: string;
  rxNumber: string;
  patientId: string;
  doctorId: string;
  consultationId?: string;
  issuedAt: string;
  diagnosisSummary: string;
  items: PrescriptionItem[];
  allergyOverrides?: AllergyOverride[];
  specialInstructions?: string;
  followUpDate?: string;
  version: number;
  revisions: PrescriptionRevision[];
  status: 'Active' | 'Partially Dispensed' | 'Dispensed' | 'Revised' | 'Completed';
  dispensedAt?: string;
  dispensedBy?: string;
}

export interface DoseLog {
  id: string;
  reminderKey: string;
  scheduledDate: string;
  scheduledTime: string;
  status: 'Pending' | 'Taken' | 'Missed' | 'Skipped';
  recordedAt?: string;
  reportedByRole?: UserRole;
  note?: string;
}

export interface MedicationSchedule {
  id: string;
  prescriptionId: string;
  prescriptionItemId?: string;
  patientId: string;
  doctorId: string;
  medicineName: string;
  strength: string;
  pattern: DosingPattern;
  doseUnitsPerIntake: number;
  mealInstruction: string;
  instructions?: string;
  startDate: string;
  durationDays: number;
  prescribedTotalUnits: number;
  dispensedTotalUnits?: number;
  /** Null means unknown/unconfirmed until actual handover or patient reconciliation. */
  actualRemainingUnits: number | null;
  supplyStatus?: 'unconfirmed' | 'confirmed' | 'estimated';
  reminderTimes: string[];
  doseLogs: DoseLog[];
  refillReviewed: boolean;
  simulatedDelivery: true;
}

export interface InvoiceItem {
  id: string;
  description: string;
  category: 'Consultation' | 'Procedure' | 'Pharmacy' | 'Lab';
  quantity: number;
  unitPrice: number;
}

export interface PaymentRecord {
  id: string;
  amount: number;
  method: 'Cash' | 'UPI' | 'Card';
  paidAt: string;
  reference: string;
  receivedBy: string;
}

export interface RefundRecord {
  id: string;
  invoiceId: string;
  amount: number;
  reason: string;
  reference: string;
  refundedBy: string;
  refundedAt: string;
  originalPaymentId?: string;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  patientId: string;
  appointmentId?: string;
  issuedAt: string;
  items: InvoiceItem[];
  discount: number;
  taxPercent: number;
  totalAmount: number;
  paidAmount: number;
  refundedAmount: number;
  status: 'Paid' | 'Partial' | 'Pending' | 'Refunded';
  payments: PaymentRecord[];
  refunds?: RefundRecord[];
  notes?: string;
}

export interface FollowUp {
  id: string;
  patientId: string;
  doctorId: string;
  consultationId?: string;
  appointmentId?: string;
  dueDate: string;
  reason: string;
  status: 'Upcoming' | 'Due Today' | 'Overdue' | 'Completed' | 'Requested' | 'Accepted' | 'Declined' | 'Scheduled';
  channel: 'In-Clinic' | 'Phone Review' | 'Patient Request';
  notes?: string;
}

export interface NotificationItem {
  id: string;
  recipientRole: UserRole | 'all';
  recipientUserId?: string;
  title: string;
  message: string;
  type: 'reminder' | 'appointment' | 'billing' | 'clinical' | 'system';
  createdAt: string;
  /** Legacy flag retained for seed compatibility; prefer readByUserIds for per-recipient read state. */
  read: boolean;
  readByUserIds?: string[];
  simulated: true;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  resource: string;
  resourceId: string;
  details: string;
  severity: 'info' | 'warning' | 'critical';
}

export interface ClinicSettings {
  clinicName: string;
  tagline: string;
  address: string;
  phone: string;
  email: string;
  gstNumber: string;
  registrationNumber: string;
  consultationFee: number;
  defaultTaxPercent: number;
  operatingHours: string;
  demoMode: boolean;
  notificationsSimulated: boolean;
}
