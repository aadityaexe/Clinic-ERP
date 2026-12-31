# Queue & Token System Audit — Nexmool Clinic ERP

> **Scope:** Frontend-only React 19 + TypeScript + Redux Toolkit outpatient ERP (`src/features/queue/`, `src/features/clinic/clinicSlice.ts`, `src/features/doctor/DoctorDashboard.tsx`, `src/features/appointments/AppointmentsPage.tsx`, `src/data/seedData.ts`).
>
> **Important Boundary:** All state is in-memory demo state (`clinicSlice.ts`). Production token uniqueness, multi-device concurrency locking, and tamper-proof audit logs **require a server-side transactional database**.

---

## Executive Summary

The existing queue module rendered a basic 3-column board (`Waiting`, `In Consultation`, `Completed`) with check-in triggered only from the Appointments page and a single `updateQueueStatus` reducer. Auditing the code revealed **8 concrete workflow, validation, and synchronization gaps**.

---

## Findings

| ID | Severity | Area | Finding & Evidence | Recommended Fix |
|---|---|---|---|---|
| **Q-01** | **Critical** | State Machine (`clinicSlice.ts`) | `updateQueueStatus` accepts **any** status transition (e.g., `Completed → Waiting`, `Cancelled → In Consultation`, `Waiting → Completed`). | Create centralized `src/utils/queueStateMachine.ts` with explicit `ALLOWED_TRANSITIONS` map and enforce it in reducers. |
| **Q-02** | **High** | Status Model (`domain.ts`) | `QueueEntry.status` lacks `Skipped` and `No Show`, plus timestamps (`calledAt`, `consultationStartedAt`, `completedAt`), `visitType` (`Appointment` \| `Walk-in`), `reason`, and `statusHistory`. | Extend `QueueEntry` with optional backward-compatible fields (`visitType`, `visitReason`, `calledAt`, `consultationStartedAt`, `completedAt`, `statusReason`, `statusHistory`). |
| **Q-03** | **High** | Walk-in & Check-in (`clinicSlice.ts`) | No `addWalkInToQueue` reducer exists. Receptionists cannot add a walk-in patient to `/queue` without creating a fake appointment record. | Add `addWalkInToQueue` (no fake appointment created, `appointmentId` optional) and `checkInAppointment` directly usable from `/queue`. |
| **Q-04** | **High** | Token Uniqueness (`clinicSlice.ts`) | Token generation is duplicated inline inside `updateAppointmentStatus`. Repeat check-in checks only `appointmentId` — does not block duplicate active entries for the same patient/doctor/date or checking in `Cancelled` / `No Show` / `Completed` appointments. | Centralize `allocateNextToken(queue, doctorId, sessionDate)` and `hasActiveQueueEntryForPatient(...)`. Document that frontend-only numbering is demo-safe, not concurrent multi-device safe. |
| **Q-05** | **High** | Priority & Ordering (`QueuePage.tsx`) | Priority values use `'Normal' | 'Urgent' | 'Senior'` without explicit ordering helper or `Emergency`. Cards render in insertion order rather than predictable priority + token order. | Support `'Normal' | 'Urgent' | 'Emergency' | 'Senior'` (preserving seed compatibility) with deterministic comparator `compareQueueEntries()`. |
| **Q-06** | **High** | Doctor Dashboard Sync (`DoctorDashboard.tsx`) | Shows `queue` across **all** doctors instead of scoping to the logged-in doctor. Has no **Call Next Patient** button and jumps straight from `Waiting → In Consultation`. | Add doctor scoping selector, **Call Next Patient** (`callNextPatient`), and proper `Waiting → Called → In Consultation → Completed` actions. |
| **Q-07** | **Medium** | Permissions & Audit (`clinicSlice.ts`) | `updateQueueStatus` allows `admin` to move entries into `In Consultation` or `Completed` (clinical transitions) without role separation, and audit entries lack `previousStatus → newStatus` and action reason. | Enforce role-appropriate transition permissions (`admin` manages check-in, walk-in, skip, no-show, cancel, reactivate; `doctor` calls, starts & completes consultations) and record `previousStatus → newStatus` + reason in audit logs. |
| **Q-08** | **Medium** | UI/UX & Seed Data (`QueuePage.tsx`, `seedData.ts`) | `/queue` lacks Check In / Add Walk-in / Call Next actions, search, status/type/date filters, confirmation modals, wait-time display, and historical views. In `seedData.ts`, `apt-204` (`Walk-in`) has `tokenNumber: 4` while still `Scheduled` without a queue entry. | Upgrade `QueuePage.tsx` with quick actions, responsive table + mobile cards, filters, confirmation dialogs, wait duration, and keep the full-page Consultation Desk. Align `seedData.ts` (`apt-204` stays un-tokenized until check-in). |

---

## Verified Existing Strengths (Preserved)

- Existing **one active `In Consultation` per doctor per session** guard in `clinicSlice.ts`.
- Existing RBAC `resource:action:scope` model (`queue:read:clinic`, `queue:write:clinic`) with `RBAC_DENIED` audit logging.
- Existing **full-page Consultation Desk** triggered by clicking an `In Consultation` entry.
- Zero pharmacy/inventory coupling and zero `compounder` role references.
- Strict separation between consultation completion and prescription creation.
