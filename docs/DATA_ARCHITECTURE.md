# Data Architecture — Nexmool Clinic ERP

## 1. Storage Reality

This repository **does not include a database, ORM, or persistence layer**. All data lives in **in-memory Redux Toolkit state** initialized from fictional seed arrays in [src/data/seedData.ts](../src/data/seedData.ts).

- Refreshing the browser resets all state back to initial seed data.
- Clicking **Reset** in the sidebar demo role panel dispatches `resetDemoData()`.

---

## 2. Entity Relationship Diagram (In-Memory Domain Model)

Defined in [src/types/domain.ts](../src/types/domain.ts):

```mermaid
erDiagram
    USER_ACCOUNT ||--o{ APPOINTMENT : "doctorId"
    USER_ACCOUNT ||--o{ CONSULTATION : "doctorId"
    USER_ACCOUNT ||--o{ NOTIFICATION_ITEM : "recipientUserId"
    USER_ACCOUNT ||--o{ AUDIT_LOG : "actorId"
    PATIENT ||--o{ PATIENT_DOCUMENT : "documents[]"
    PATIENT ||--o{ APPOINTMENT : "patientId"
    PATIENT ||--o{ QUEUE_ENTRY : "patientId"
    PATIENT ||--o{ CONSULTATION : "patientId"
    PATIENT ||--o{ PRESCRIPTION : "patientId"
    PATIENT ||--o{ MEDICATION_SCHEDULE : "patientId"
    PATIENT ||--o{ INVOICE : "patientId"
    PATIENT ||--o{ FOLLOW_UP : "patientId"
    APPOINTMENT ||--o| QUEUE_ENTRY : "appointmentId"
    PRESCRIPTION ||--o{ PRESCRIPTION_ITEM : "items[]"
    PRESCRIPTION ||--o{ PRESCRIPTION_REVISION : "revisions[]"
    PRESCRIPTION ||--o{ FULFILLMENT_RECORD : "prescriptionId"
    PRESCRIPTION ||--o{ MEDICATION_SCHEDULE : "prescriptionId"
    MEDICATION_SCHEDULE ||--o{ DOSE_LOG : "doseLogs[]"
    INVENTORY_ITEM ||--o{ MEDICINE_BATCH : "batches[]"
    SUPPLIER ||--o{ MEDICINE_BATCH : "supplierId"
    INVENTORY_ITEM ||--o{ STOCK_MOVEMENT : "itemId"
    INVOICE ||--o{ INVOICE_ITEM : "items[]"
    INVOICE ||--o{ PAYMENT_RECORD : "payments[]"
    INVOICE ||--o{ REFUND_RECORD : "refunds[]"
    FOLLOW_UP ||--o| APPOINTMENT : "appointmentId"
```

---

## 3. Core Redux State Keys (`ClinicState`)

| Key | Type | Description |
| --- | --- | --- |
| `settings` | `ClinicSettings` | Clinic name, contact, GST/reg info, default consultation fee & tax % |
| `staff` | `UserAccount[]` | Staff and patient user accounts with `active` flag |
| `patients` | `Patient[]` | Demographics, allergies, chronic conditions, documents |
| `appointments` | `Appointment[]` | Scheduled/walk-in appointments with date & time slot |
| `queue` | `QueueEntry[]` | Session-dated tokens (`Waiting`, `Called`, `In Consultation`, `Completed`, `Cancelled`) |
| `consultations` | `Consultation[]` | EMR notes, optional unfabricated `Vitals`, `signed` flag |
| `prescriptions` | `Prescription[]` | Line items, immutable `revisions[]`, dispense metadata |
| `fulfillmentLedger` | `FulfillmentRecord[]` | Tracks dispensed batch quantities per prescription item/version |
| `medicationSchedules` | `MedicationSchedule[]` | Course dates, `actualRemainingUnits: number | null`, `doseLogs[]` |
| `invoices` | `Invoice[]` | Line items, discount, tax %, `payments[]`, `refunds[]` |
| `inventory` | `InventoryItem[]` | Catalogue items with `batches[]` (expiry, qty, quarantined flag) |
| `suppliers` | `Supplier[]` | Vendor directory |
| `stockMovements` | `StockMovement[]` | Immutable purchase/dispense/adjustment/return/quarantine log |
| `followUps` | `FollowUp[]` | Upcoming/requested follow-ups & optional linked `appointmentId` |
| `notifications` | `NotificationItem[]` | `simulated: true` alerts with `readByUserIds[]` |
| `auditLogs` | `AuditLog[]` | Operational & `RBAC_DENIED` log with severity |
| `lastError` | `string | null` | Latest domain/guard rejection message shown in `AppShell` |

---

## 4. Key Derived Math

- **Invoice Ledger (`src/utils/invoiceMath.ts`):** `grossPaid`, `totalRefunded`, `netCollected`, `refundableAmount`, `balanceDue`, `derivedStatus`.
- **Medication Refill (`src/utils/medicationMath.ts`):** `courseEndDateIso`, `expectedDepletionDays`, `estimatedRunOutDateIso`, `needsRefillReview`, `daysLeftInCourse`, `status`.
- **Inventory Usability (`src/features/clinic/selectors.ts`):** `getUsableStockQuantity` excludes expired and quarantined batches.
