# Bug Fix Log — Nexmool Clinic ERP

| Date | Area | Fix | Files |
| --- | --- | --- | --- |
| 2026-12-31 | **Modal Input Focus** | Fixed input deselecting after 1 character by storing `onClose` in a ref so the focus effect depends strictly on `[open]`. | `src/components/common/Modal.tsx` |
| 2026-12-31 | **Modal Form Submit** | Connected modal footer buttons via `type="submit" form="<id>"` and added visible inline validation error banners. | `PatientsPage`, `AppointmentsPage`, `ConsultationsPage`, `PrescriptionsPage`, `BillingPage`, `InventoryPage`, `FollowUpsPage` |
| 2026-12-31 | **C1 Encounter Context** | Added invalid `?patientId=` guard (never defaults to `patients[0]`), URL param cleanup on close, pinned patient banners (with allergy alerts), and `?consultationId=` forwarding. | `ConsultationsPage.tsx`, `PrescriptionsPage.tsx`, `PatientDetailPage.tsx`, `DoctorDashboard.tsx` |
| 2026-12-31 | **C2 Patient Edit Audit** | Logged exact changed field names inside `PATIENT_UPDATED` audit events and kept `patients:write:clinic` enforced in both UI and reducer. | `clinicSlice.ts`, `PatientDetailPage.tsx` |
| 2026-12-31 | **C3 Structured Refunds** | Replaced instant reversal with structured refund reason selector (`Other` requires explanatory note), live Gross/Refunded/Refundable summary, and confirmation banner. | `BillingPage.tsx`, `clinicSlice.ts` |
