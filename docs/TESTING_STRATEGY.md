# Testing Strategy — Nexmool Clinic ERP

## 1. Current Testing Setup

- **Framework:** Vitest `^3.0.7` (configured inside [vite.config.ts](../vite.config.ts) with `environment: 'node'`, `globals: true`)
- **Test File:** [src/__tests__/erpLogic.test.ts](../src/__tests__/erpLogic.test.ts)
- **Commands:**
  - `npm test` (`vitest run`)
  - `npm run test:watch` (`vitest`)
  - `npm run typecheck` (`tsc -b --noEmit`)
  - `npm run build` (`tsc -b && vite build`)

## 2. Verified Test Coverage (19 Passing Tests)

| Test Group | Count | What Is Verified |
| --- | :---: | --- |
| RBAC Permission Matrix | 3 | `/admin` restricted to `admin`/`super_admin`; compounder blocked from EMR/Rx writes; patient blocked from dispensing & cross-patient dose confirmation (`RBAC_DENIED`) |
| Recipient-Scoped Notifications | 1 | Exact `recipientUserId` visibility & isolated per-recipient read state |
| Medication Calculations | 6 | `OD`/`BD`/`QOD`/`WEEKLY`/`SOS` occurrences, prescribed quantity, null adherence + skipped denominator, future-dose blocking, unconfirmed initial supply, refill review & course completion, idempotent reminder keys |
| FEFO Dispensing & Revisions | 1 | Expired batch blocking, note revision preserves `previousItems` & `Dispensed` status, no double deduction |
| Queue & Appointment Guards | 2 | Max 1 active consultation per doctor; duplicate `(doctorId, date, timeSlot)` slot conflict rejection |
| Billing Ledger & Refunds | 2 | Subtotal/discount/tax math, overpayment rejection, full refund reconciliation |
| Inventory & Follow-ups | 2 | Past expiry & duplicate batch rejection; accepted follow-up creates linked appointment |
| Stage C Regressions | 2 | Field-level audit on patient update + cross-patient denial; multiple partial refunds + excess/zero/empty-reason rejection |

## 3. Untested Areas (Recommended Additions)

- **Component / DOM rendering tests** (React Testing Library + jsdom/happy-dom) for modals, forms, tables, and `PermissionGuard` UI states.
- **End-to-end browser tests** (Playwright) covering full multi-role flows, scroll-to-top navigation, mobile drawer, and print preview layout.
- **Visual regression tests** for responsive breakpoints and glass/solid fallbacks.
- **Coverage reporting** (`@vitest/coverage-v8`) is not yet installed.
