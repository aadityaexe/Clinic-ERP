# Implementation Status — Nexmool Clinic ERP Remediation

Updated after executing the systematic frontend remediation against `docs/FRONTEND_AUDIT_REPORT.md`.

## Findings Status Summary

| Finding IDs | Status | Summary of Fix / Evidence |
| --- | --- | --- |
| **F01** | Blocked – Backend Dependency | Demo identity intentionally remains local for this frontend-only build; production auth/session requires backend API (`G01`). |
| **F02** | Verified Fixed | `authSlice.ts` rejects inactive logins and `ProtectedRoute` checks authoritative `clinic.staff.active`. |
| **F03** | Verified Fixed | Added `dashboard:admin:clinic` on `/admin` and permission-gated `PatientDetailPage` tabs (`consultations:read:clinic`, `billing:read:clinic`, etc.). |
| **F04** | Verified Fixed | Centralized `authorize()` and ownership/allowlist checks in `clinicSlice.ts`; unauthorized calls leave state unchanged and log `RBAC_DENIED`. |
| **F05** | Verified Fixed | Recipient-specific `readByUserIds` and shared `selectVisibleNotifications` / `selectUnreadNotificationCount` selectors. |
| **F06** | Verified Fixed | Removed `pat-101` fallback in `PatientPortalPage` and `PatientPortalDetailPage`; scoped breadcrumbs in `AppShell`. |
| **F07–F08** | Verified Fixed | Added independent `fulfillmentLedger`, FEFO non-expired batch selection, atomic shortage blocking, and idempotent note revisions. |
| **F09–F10** | Verified Fixed | Added editable `route` & per-item `instructions`, draft line removal, and full `previousItems` snapshots inside `PrescriptionRevision`. |
| **F11–F13** | Verified Fixed | Undispensed supply starts `null` (`unconfirmed`), full dated course occurrences generated, future doses blocked, `calculateAdherenceRate` returns `null` when unreported and includes skipped doses. |
| **F14** | Verified Fixed | Removed fabricated vitals defaults (`76/98.6/98/70/170`) from `ConsultationsPage`. |
| **F16–F17** | Verified Fixed | Session-scoped queue enforces max 1 active `In Consultation` per doctor; appointments reject duplicate active slots. |
| **F18–F20** | Verified Fixed | Centralized `calculateInvoiceTotals` & `getInvoiceLedgerSummary`, bounded payments/refunds, `refunds` ledger, and paise formatting when fractional. |
| **F21** | Verified Fixed | Removed fabricated batch/expiry generation in `InventoryPage`; reducer rejects duplicate batch numbers and expired dates. |
| **F22–F25** | Verified Fixed | Optional email, `Unknown` blood group, dynamic follow-up aging + Accept→Appointment conversion, real `todayAppointments` count, and URL-synced `?q=` search. |
| **F27–F30, F32–F33, F42** | Verified Fixed | Focus management/restoration in `Modal`, `useId()` + `aria-invalid` + `aria-describedby` in `Input`, semantic notification buttons, WCAG 2.2 AA contrast tokens, A4 `@media print` isolation, `NotFoundPage`, skip link, and CSS `prefers-reduced-motion`. |
| **F36** | Verified Fixed | Lazy-loaded all route modules in `src/app/router.tsx` with `Suspense` fallback. |
| **F38** | Verified Fixed | Expanded `src/__tests__/erpLogic.test.ts` regression suite covering RBAC, notifications, FEFO dispensing, future doses, queue concurrency, booking conflicts, payments/refunds, batch validation, and follow-ups. |
| **F39** | Verified Fixed | Replaced overstated "Digitally signed" / "Tamper-evident" / "encrypted PDF/DICOM" claims with accurate demo descriptions. |
| **F37** | Deferred – Approved Scope Decision | Advisory review documented (`zod`, `vitest`, `@vitest/mocker`, `tinypool`); avoid blind `--force` major upgrades during stabilization. |
| **F15 / G02 / F19 (Batch C)** | Verified Fixed | Added `?patientId=` encounter pinning across `PatientDetailPage` / `DoctorDashboard` → `ConsultationsPage` / `PrescriptionsPage`, staff **Edit Profile** modal on `PatientDetailPage`, and validated **Issue Refund** modal on `BillingPage`. |
| **G01, G04, G14, G16, G18** | Blocked – Backend Dependency | Require real backend API, auth server, object storage, and notification/payment gateways. |

## Verification

- TypeScript check: `npm run typecheck`
- Automated regression tests: `npm test`
- Production bundle build: `npm run build`
