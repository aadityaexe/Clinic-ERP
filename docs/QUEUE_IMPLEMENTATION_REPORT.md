# Queue & Token System — Implementation Report

## Summary of Changes

1. **Audit Document:** Created `docs/QUEUE_SYSTEM_AUDIT.md` cataloging 8 concrete gaps (`Q-01` through `Q-08`).
2. **Centralized State Machine (`src/utils/queueStateMachine.ts`):**
   - Explicit `ALLOWED_QUEUE_TRANSITIONS` map covering `Waiting`, `Called`, `In Consultation`, `Completed`, `Skipped`, `No Show`, and `Cancelled`.
   - Role transition guard (`isRoleAllowedForQueueTransition`).
   - Deterministic priority + FIFO comparator (`Emergency` → `Urgent` → `Senior` → `Normal`, then `tokenNumber`).
   - Centralized token allocator (`allocateNextToken`), duplicate active patient detector (`findActiveQueueEntryForPatient`), next waiting selector (`selectNextWaitingEntry`), and elapsed wait-time formatter (`formatElapsedSince`).
3. **Domain Types & Seed Data (`src/types/domain.ts`, `src/data/seedData.ts`):**
   - Extended `QueueEntry` with `visitType`, `visitReason`, `checkedInAt`, `calledAt`, `consultationStartedAt`, `completedAt`, `statusReason`, and `statusHistory`.
   - Made `appointmentId` optional so walk-ins never require fake appointment records.
   - Fixed `apt-204` seed inconsistency (no longer carries `tokenNumber: 4` while `Scheduled` without a queue entry).
4. **Redux Store Guards (`src/features/clinic/clinicSlice.ts`):**
   - Added `checkInAppointment`, `addWalkInToQueue`, and `callNextPatient`.
   - Hardened `updateQueueStatus` with RBAC role checks, single active `In Consultation` per doctor/date, assigned-doctor check, state machine validation, required reasons for `Skipped`/`No Show`/`Cancelled`, `statusHistory` append, and `previousStatus → newStatus` audit logging.
   - Kept prescription creation strictly independent from queue completion.
5. **UI/UX Upgrades (`src/features/queue/QueuePage.tsx`, `src/features/doctor/DoctorDashboard.tsx`):**
   - Added **Check In Appointment**, **Add Walk-in** (existing or new patient inline), and **Call Next Patient** quick actions.
   - Added search (name/ID/token), status filter, visit-type filter, doctor filter, and service date filter for historical viewing.
   - Responsive desktop table + mobile card layout with wait time, status badges, and reason-required confirmation modal for Skip/No Show/Cancel.
   - Preserved the **full-page Active Consultation Desk** with tabs including **Token History**.
   - Scoped `DoctorDashboard` queue to the logged-in doctor and added **Call Next Patient** + proper `Waiting → Called → In Consultation → Completed` controls.
6. **Tests (`src/__tests__/queueSystem.test.ts`):**
   - Added 13 unit/integration tests covering token allocation, duplicate check-in prevention, walk-ins without fake appointments, state machine transitions, priority ordering, `callNextPatient`, RBAC/cross-doctor blocking, and Rx/completion separation.

## Known Production Limitations (Frontend-Only)

- Token uniqueness, single active consultation enforcement, and audit log immutability are **in-memory demo guarantees only**. A production multi-device clinic deployment requires a server-side database with atomic transactions and tamper-proof append-only audit storage.
