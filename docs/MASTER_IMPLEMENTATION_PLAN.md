# Master Implementation Plan — Nexmool Clinic ERP

**Date:** 31 December 2026  
**Scope:** Independent small clinic (1–2 doctors, compounder/receptionist, admin, patients).  
**Current Repository State:** Frontend-only TypeScript + React 19 + Redux Toolkit + Vite 6 + Tailwind CSS v4 application running on synchronized in-memory fictional demo data. **No backend server, database, or external messaging/payment gateway exists in this repository yet.**

---

## 1. Executive Summary

A full inspection of all 53 source files under `src/` and `public/`, `package.json`, `docs/`, and automated checks confirms:
- Strict TypeScript compilation (`tsc -b --noEmit`) passes with 0 errors.
- Vitest regression suite passes (`17 / 17` tests).
- Production bundle builds cleanly with route-level code splitting (`index` chunk ~655 kB, Recharts isolated in ~406 kB async chunk).
- Major P1 frontend remediation items from `docs/FRONTEND_AUDIT_REPORT.md` are **already implemented and verified** (RBAC reducer guards, recipient-scoped notifications, FEFO expiry-aware dispensing with `fulfillmentLedger`, unconfirmed supply tracking, full-course dated schedules, unfabricated vitals defaults, queue active-visit concurrency guard, booking conflict check, invoice/refund math ledger, modal focus trap fix, and native form submissions).

The **highest-value remaining frontend gaps** implemented in this cycle are:
1. **F15 / G07 — Encounter Context Pinning**: Pass `patientId` (and optional `appointmentId`) from **Patient Chart** & **Doctor Dashboard** directly into **Consultations** and **Prescriptions** so forms open pre-pinned to the selected patient instead of defaulting to `patients[0]`.
2. **G02 — Staff Patient Profile Editing**: Allow authorized staff (`patients:write:clinic`) to edit patient demographics, allergies, chronic conditions, and status directly from **Patient Detail** with audit logging.
3. **F19 / G10 — Refund Reason & Amount Modal**: Replace one-click full reversal in **Billing** with a structured, validated **Issue Refund** modal requiring amount (≤ refundable amount) and mandatory reason.
4. **F26 / G15 — Staff Onboarding / Add Member & Role Display**: Clean frontend staff creation/management modal (clearly marked demo session).
5. **Backend Architecture Contract**: Concrete schema & API requirements documented below for the future production server.

---

## 2. Architecture Assessment

- **Frontend Stack:** React 19, TypeScript 5.9 (strict), Vite 6, Redux Toolkit 2, React Router 7, Tailwind CSS 4 (`@theme`), Framer Motion 12, Lucide React, Recharts 2, date-fns 4, Zod 3.
- **State Boundary:** Two slices in `src/app/store.ts` — `auth` (`authSlice.ts`) and `clinic` (`clinicSlice.ts`). All cross-role workflows share one live in-memory store with audit logging and automatic simulated notifications.
- **Backend / Database:** **Not present in this repo.** `localStorage` is intentionally NOT used as a clinical database.

---

## 3. Existing Feature Inventory

| Module | Route | Current Status | Notes |
| --- | --- | --- | --- |
| Public Home Page | `/` | Complete (Demo UI) | Folded SVG logo, features, workflow, roles, illustrative reviews, readiness |
| Authentication | `/login` | Mock Demo | Role switcher with inactive-account blocking (`F02` fixed); no real backend auth |
| Admin Dashboard | `/admin` | Complete (Local State) | `dashboard:admin:clinic` guarded; real today count, FEFO low-stock, net collected |
| Doctor Dashboard | `/doctor` | Partial → **Upgrading** | Needs pinned `patientId` shortcut into Consultations/Rx (`F15`) |
| Compounder Dashboard | `/compounder` | Complete (Local State) | Dispense queue, open invoices, RBAC guard banner |
| Patient Portal | `/portal/*` | Complete (Local State) | Sidebar routes, full detail pages, Supply Watch, Refill Request, Demo Pay |
| Patients Registry | `/patients` | Complete (Local State) | Zod validation, optional email, `Unknown` blood group, URL `?q=` sync |
| Patient Chart | `/patients/:id` | Partial → **Upgrading** | Needs staff Edit Profile modal (`G02`) & context-pinned EMR/Rx links (`F15`) |
| Appointments | `/appointments` | Complete (Local State) | Slot conflict guard, check-in token creation, native form validation |
| Queue & Tokens | `/queue` | Complete (Local State) | Session-dated, max 1 active consult per doctor per session |
| Consultations & EMR | `/consultations` | Partial → **Upgrading** | Unfabricated vitals (`F14` fixed); needs `?patientId=` pre-pinning (`F15`) |
| Prescriptions | `/prescriptions` | Partial → **Upgrading** | Editable route/note, line removal, full revision snapshots; needs `?patientId=` (`F15`) |
| Medication Tracker | `/medications` | Complete (Local State) | Full-course dates, unconfirmed supply, null adherence when unreported, future-dose block |
| Billing & Payments | `/billing` | Partial → **Upgrading** | Ledger math & overpayment block done; needs structured **Issue Refund** modal (`F19`) |
| Pharmacy Inventory | `/inventory` | Complete (Local State) | FEFO dispensing, expiry/duplicate batch checks, reorder helper |
| Follow-ups | `/followups` | Complete (Local State) | Dynamic aging, Accept → Appointment conversion |
| Notifications & WhatsApp | `/notifications` | Complete (Simulated) | Recipient-scoped read state, deduplicated rule engine, WhatsApp preview studio |
| Reports & Analytics | `/reports` | Complete (Local State) | Bar/Area toggle, dark tooltips, payment breakdown, formula-safe CSV export |
| Staff & RBAC | `/staff` | Complete (Local State) | Active toggle wired to auth guard, role matrix summary |
| Audit Logs | `/audit` | Complete (Session) | Searchable session trail recording mutations & `RBAC_DENIED` events |
| Settings | `/settings` | Complete (Session) | Clinic profile, operating hours, default consultation fee |

---

## 4. Security & RBAC Plan

- Format: `resource:action:scope` in `src/permissions/permissions.ts`.
- Active enforcement across **4 layers**: sidebar visibility, route `PermissionGuard`, UI `can()` checks, and authoritative reducer `authorize()` guards in `clinicSlice.ts`.
- **Blocked until Backend (`G01`):** JWT/cookie sessions, password hashing, server-side RBAC, database tenant isolation, durable immutable audit storage, encrypted file storage.

---

## 5. Implementation Phases Executed Now (Stage C)

| Phase | Priority | Tasks | Target Files | Acceptance Criteria |
| --- | --- | --- | --- | --- |
| **Phase C1** | P1 | **Encounter Context Pinning (`F15`)**: carry `?patientId=` from `PatientDetailPage` and `DoctorDashboard` into `ConsultationsPage` and `PrescriptionsPage` and auto-open pre-pinned form | `PatientDetailPage.tsx`, `DoctorDashboard.tsx`, `ConsultationsPage.tsx`, `PrescriptionsPage.tsx` | Clicking "New Consultation" or "Write Rx" from a patient chart pre-selects that exact patient |
| **Phase C2** | P1 | **Staff Patient Editing (`G02`)**: add **Edit Profile** modal on `PatientDetailPage` gated by `patients:write:clinic` | `PatientDetailPage.tsx` | Staff can update phone, email, allergies, chronic conditions & status; logs `PATIENT_UPDATED` |
| **Phase C3** | P1 | **Structured Refund Modal (`F19`)**: replace instant full reversal with validated **Issue Refund** modal (partial/full amount ≤ refundable, mandatory reason) | `BillingPage.tsx` | Invalid/excess refunds show inline error; valid refunds record `RefundRecord` ledger entry |

---

## 6. Backend Dependencies (Out of Scope for Frontend-Only Build)

- **G01:** Production Auth, REST/tRPC API & PostgreSQL database with migrations and row-level security.
- **G04:** Real PDF/image file storage (S3/GCS with signed URLs).
- **G14:** Live WhatsApp Business API & SMS gateway integration with delivery webhooks.
- **G16/G18:** Production payment gateway webhooks, automated backups, and offline retry queue.

---

## 7. Verification Plan

1. `npm run typecheck` — must pass with 0 errors.
2. `npm test` — all Vitest regression tests must pass.
3. `npm run build` — production Vite build must succeed cleanly.
