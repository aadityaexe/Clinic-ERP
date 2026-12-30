# Application Workflows — Nexmool Clinic ERP

Every workflow below is traced directly from the implemented React pages, Redux slices, and math utilities.

---

## 1. Authentication, Role Switching & Deactivation Check

- **Starts at:** `/` (`HomePage.tsx`) or `/login` (`LoginPage.tsx`)
- **Calls:** `loginByRole(role)` (`src/features/auth/authSlice.ts`) → `navigate(ROLE_CONFIG[role].defaultRoute)`
- **Validation:** Verifies an active account exists (`u.role === action.payload && u.active`); `ProtectedRoute` also checks `clinic.staff` so disabling a user in `/staff` locks them out immediately.
- **Failure:** Displays **Account Deactivated** screen with **Return to Sign In** button calling `logout()`.

---

## 2. End-to-End Clinical Journey

```mermaid
sequenceDiagram
    actor C as Compounder
    actor D as Doctor
    actor P as Patient
    participant S as clinicSlice (Redux)
    participant M as medicationMath / invoiceMath

    C->>S: addPatient() + addAppointment()
    Note over S: Rejects duplicate (doctorId, date, timeSlot)
    C->>S: updateQueueStatus('In Consultation')
    Note over S: Enforces 1 active consult per doctor
    D->>S: addConsultation() (signed EMR)
    D->>S: createPrescription(items)
    S->>M: generateCourseOccurrenceDates()
    S-->>S: Create MedicationSchedule (supplyStatus: 'unconfirmed')
    C->>S: dispensePrescription(rxId)
    S-->>S: FEFO non-expired batches deducted once + FulfillmentRecord
    C->>S: createInvoice() + recordPayment()
    S->>M: calculateInvoiceTotals() / getInvoiceLedgerSummary()
    P->>S: logDoseConfirmation(scheduleId, logId, 'Taken')
    Note over S: Blocks future dates & cross-patient access
    P->>S: addFollowUp('Requested') (refill review)
    C->>S: updateFollowUpStatus('Accepted')
    S-->>S: Converts to linked Scheduled Appointment
```

---

## 3. Prescription Creation, Revision & Dispensing

- **UI:** `src/features/prescriptions/PrescriptionsPage.tsx`, `src/features/compounder/CompounderDashboard.tsx`
- **Reducers:** `createPrescription`, `revisePrescription`, `dispensePrescription`
- **Success path:**
  1. Doctor creates Rx → `MedicationSchedule` generated for `OD`/`BD`/`TDS`/`QID`/`QOD`/`WEEKLY` (`SOS` produces 0 scheduled logs).
  2. Compounder dispenses Rx → selects non-expired, non-quarantined batches sorted by earliest `expiryDate`, deducts stock, logs `StockMovement`, appends `FulfillmentRecord`, sets status `Dispensed`.
  3. Doctor revises note on dispensed Rx → preserves `previousItems` snapshot while keeping status `Dispensed`.
- **Failure paths:**
  - Patient/compounder tries `createPrescription` → `RBAC_DENIED`.
  - Expired/insufficient batch stock → leaves status `Active`, sets `lastError` (`"insufficient non-expired stock"`).
  - Re-dispensing an already fulfilled Rx → blocked (no double deduction).

---

## 4. Billing, Overpayment Guard & Multi-Partial Refunds

- **UI:** `src/features/billing/BillingPage.tsx`, `src/features/patientPortal/PatientPortalPage.tsx`
- **Reducers:** `createInvoice`, `recordPayment`, `refundInvoice`
- **Math:** `src/utils/invoiceMath.ts`
- **Validation:**
  - `recordPayment`: rejects `amount > balanceDue` with `lastError` (`"exceeds balance due"`).
  - `refundInvoice`: requires `billing:refund:clinic` (`admin` only), positive amount, non-empty reason, and `amount <= refundableAmount`. Supports multiple partial refunds until `totalRefunded >= grossPaid` (`derivedStatus: 'Refunded'`).

---

## 5. Medication Dose Confirmation & Refill Review

- **UI:** `src/features/medications/MedicationsPage.tsx`, `src/features/patientPortal/PatientPortalPage.tsx`, `src/features/patientPortal/PatientPortalDetailPage.tsx`
- **Reducer:** `logDoseConfirmation`, `markRefillReviewed`
- **Validation:**
  - Ownership check: `patient` can only confirm their own schedule (`RBAC_DENIED` otherwise).
  - Future-date check: `isFutureDoseDate(scheduledDate, today)` blocks early confirmation.
- **Refill Engine:** `estimateRefill()` returns `status: 'low_supply'` and `needsRefillReview: true` when `expectedDepletionDays <= 3 && daysLeftInCourse > 0`. Never auto-renews.

---

## 6. Global Search, Notifications & Navigation

- **Search (`AppShell.tsx`):** Filters `patients`, `prescriptions` (if `prescriptions:read:clinic`), and `invoices` (if `billing:read:clinic`). Keyboard `Enter` navigates to first match or `/patients?q=...`.
- **Notifications (`AppShell.tsx`, `NotificationsPage.tsx`):** Uses `selectVisibleNotifications()` (exact `recipientUserId` match) and `isNotificationReadByUser()` (`readByUserIds`).
- **Scroll Restoration (`src/app/router.tsx`):** Every route transition snaps to `(0, 0)` with `behavior: 'instant'`.
