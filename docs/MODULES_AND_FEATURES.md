# Modules and Features — Nexmool Clinic ERP

Every module below is verified against `src/features/`, `src/app/router.tsx`, and `src/features/clinic/clinicSlice.ts`.

## Feature Status Inventory

| Module | Route(s) | Status | Notes |
| --- | --- | --- | --- |
| Public Landing Page | `/` | Implemented | Marketing/demo showcase with role launch buttons |
| Authentication & Role Switch | `/login` | Simulated/demo-only | One-click persona switcher; no password/OAuth/server session |
| Admin Dashboard | `/admin` | Implemented (demo data) | Revenue chart uses `REVENUE_CHART_DATA` seed snapshot + live KPIs |
| Doctor Dashboard | `/doctor` | Implemented (demo data) | Live queue, active consult spotlight, refill alerts |
| Compounder Dashboard | `/compounder` | Implemented (demo data) | Dispensing queue, open invoices, low-stock count |
| Patient Portal | `/portal`, `/portal/:section`, `/portal/:section/:itemId` | Implemented (demo data) | Own-scoped meds, visits, Rx, docs, billing, Supply Watch |
| Patients & Full Chart | `/patients`, `/patients/:id` | Implemented | Registration, contact edits, allergies, documents |
| Appointments | `/appointments` | Implemented | Scheduling with `(doctorId, date, timeSlot)` conflict guard |
| Queue & Tokens | `/queue` | Implemented | Session tokens + 1 active consultation per doctor guard |
| Consultations & EMR | `/consultations` | Implemented | Vitals, symptoms, notes, diagnosis, signing |
| Prescriptions & Revisions | `/prescriptions` | Implemented | Draft/create, immutable revisions, print view, FEFO dispense |
| Medication Tracker | `/medications` | Implemented | Full-course schedules, dose confirmation, adherence, refill review |
| Billing & Payments | `/billing` | Implemented (simulated pay) | Centralized totals, partial payments, multi-partial refunds, receipts |
| Pharmacy Inventory | `/inventory` | Implemented | Batch stock, expiry check, duplicate batch block, movements |
| Follow-ups | `/followups` | Implemented | Aging statuses + accepted request → linked appointment |
| Notifications | `/notifications` | Simulated/demo-only | `simulated: true`; no WhatsApp/SMS/email gateway |
| Reports & Analytics | `/reports` | Implemented (demo data) | Derived from live Redux state + seed chart data |
| Staff & RBAC | `/staff` | Implemented (demo data) | View staff accounts, toggle active/deactivated |
| Audit Logs | `/audit` | Implemented (in-memory) | Records mutations & `RBAC_DENIED`; resets on reload |
| Clinic Settings | `/settings` | Implemented (in-memory) | Clinic metadata, tax %, fee, demo toggle |
| Backend API & Database | — | Missing (out of scope) | Frontend-only build; see [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) |
| Real File Uploads / Storage | — | Simulated/demo-only | Metadata stored in `PatientDocument`; no object storage |
| Payment Gateway Webhooks | — | Missing | Demo payment records created locally |
| WhatsApp / SMS Delivery | — | Simulated/demo-only | Previews only; zero external delivery |

---

## Module Details

### 1. Authentication (`src/features/auth/`)
- **Files:** `authSlice.ts`, `LoginPage.tsx`
- **Roles:** All (`admin`, `doctor`, `compounder`, `patient`; `super_admin` exists in `ROLE_CONFIG` without a login card)
- **Rules:** Deactivated accounts (`!active`) are blocked by both `loginAsUser` and `ProtectedRoute`.
- **Limitations:** No real passwords, tokens, refresh, or server sessions.

### 2. Dashboards (`admin/`, `doctor/`, `compounder/`)
- **AdminDashboard:** Executive KPIs (`netCollected`, `pendingDues`, patient count, today's appointments, alerts), Recharts weekly revenue area chart, Inventory Watch, Refill alerts, recent 5 audit logs.
- **DoctorDashboard:** Waiting queue with direct **Start Consult** / **Mark Done** actions, active consultation dark spotlight card with allergy summary and links to full chart/EMR.
- **CompounderDashboard:** Dispensing queue with **Dispense & Deduct Stock**, open invoices summary, RBAC active notice.

### 3. Patient Portal (`src/features/patientPortal/`)
- **Files:** `PatientPortalPage.tsx` (1,178 lines), `PatientPortalDetailPage.tsx`
- **Sections:** `overview`, `medications`, `visits`, `prescriptions`, `reports`, `billing`.
- **Access:** Fail-closed — if `user.patientId` is missing, never falls back to another patient.
- **Key Features:** Dose confirmations (blocked on future dates), **Medicine Supply Watch** with refill requests (no auto-renewal), printable Rx/receipts, demo payment modal, contact update modal.

### 4. Patients & Chart (`src/features/patients/`)
- **Files:** `PatientsPage.tsx`, `PatientDetailPage.tsx`
- **Actions:** `addPatient`, `updatePatient`, `addPatientDocument`.
- **Rules:** Field-level audit logging on updates; cross-patient edits denied for `patient` role (`RBAC_DENIED`).

### 5. Appointments & Queue (`src/features/appointments/`, `src/features/queue/`)
- **Actions:** `addAppointment`, `updateAppointmentStatus`, `updateQueueStatus`.
- **Rules:** Rejects duplicate active `(doctorId, date, timeSlot)` slots; prevents two patients `In Consultation` simultaneously for the same doctor.

### 6. Consultations & EMR (`src/features/consultations/`)
- **Actions:** `addConsultation`.
- **Access:** Read requires `consultations:read:clinic` (withheld from `compounder` and `patient`); write requires `consultations:write:clinic` (`doctor` only).
- **Safety:** Unmeasured vitals stay explicitly blank rather than fabricated defaults.

### 7. Prescriptions & Fulfillment (`src/features/prescriptions/`)
- **Actions:** `createPrescription`, `revisePrescription`, `dispensePrescription`.
- **Rules:** Creating a prescription auto-generates a `MedicationSchedule` with `actualRemainingUnits: null` and `supplyStatus: 'unconfirmed'`. Revising a dispensed prescription preserves `previousItems` snapshot and keeps status `Dispensed` so stock cannot be deducted twice.

### 8. Medications & Refill Engine (`src/features/medications/`)
- **Actions:** `logDoseConfirmation`, `markRefillReviewed`.
- **Math:** Uses `src/utils/medicationMath.ts` (`generateCourseOccurrenceDates`, `calculatePrescribedQuantity`, `estimateRefill`, `calculateAdherenceRate`, `isFutureDoseDate`, `createReminderKey`).

### 9. Billing & Payments (`src/features/billing/`)
- **Actions:** `createInvoice`, `recordPayment`, `refundInvoice`.
- **Math:** Uses `src/utils/invoiceMath.ts` (`calculateInvoiceTotals`, `getInvoiceLedgerSummary`, `roundMoney`).
- **Rules:** Rejects overpayment, non-positive refunds, excess refunds, and empty refund reasons.

### 10. Pharmacy Inventory (`src/features/inventory/`)
- **Actions:** `addStockPurchase` (+ deductions inside `dispensePrescription`).
- **Rules:** Rejects past expiry dates and duplicate batch numbers. Uses `isBatchExpired()`, `getUsableStockQuantity()`, and `getExpiredStockQuantity()` from `selectors.ts`.

### 11. Follow-ups (`src/features/followups/`)
- **Actions:** `addFollowUp`, `updateFollowUpStatus`.
- **Rules:** Accepting a follow-up request creates a linked scheduled appointment (`appointmentId`). Dynamic aging derived via `getDerivedFollowUpStatus()`.

### 12. Notifications (`src/features/notifications/`)
- **Actions:** `markNotificationRead`, `markAllNotificationsRead`, `sendPatientReminderPreview`, `sendSimulatedNotification`.
- **Rules:** Visibility filtered by `isNotificationVisibleToUser()`; read state tracked per user via `readByUserIds`.

### 13. Governance (`reports/`, `admin/StaffPage.tsx`, `audit/`, `admin/SettingsPage.tsx`)
- **Actions:** `toggleStaffActive`, `updateSettings`, `recordAuditEvent`, `resetDemoData`.
- **Access:** Restricted by `reports:read:clinic`, `staff:read:clinic`, `audit:read:clinic`, `settings:read:clinic`.
