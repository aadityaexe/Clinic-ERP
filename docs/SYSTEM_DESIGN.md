# Nexmool Clinic ERP — System Design

This document describes the architecture, domain data model, security model, safety invariants, UI system, and production migration blueprint for **Nexmool Clinic ERP**.

---

## 1. Design Goals & Constraints

| Goal | Implementation Approach |
| --- | --- |
| **Outpatient clinic focus** | Tailored for 1–2 doctor clinics with reception/compounder, admin, and patient portal |
| **Strict type safety** | TypeScript 5.7 strict mode (`tsc -b --noEmit`) with zero errors |
| **Single source of truth** | One Redux Toolkit store connecting all 4 roles and 20+ modules in real time |
| **Clinical & operational integrity** | Reducer-level guards prevent illegal transitions, expired dispensing, double deduction, and cross-patient access |
| **Calm, readable UI** | 5-principle design system documented in [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md) |
| **Frontend-only demo boundary** | Runs entirely on fictional seed data; notifications are marked `simulated: true` |

---

## 2. High-Level Architecture

```mermaid
flowchart LR
    subgraph Presentation["Presentation Layer"]
        Pages["Lazy-Loaded Feature Pages"]
        Shell["AppShell + PageHeader"]
        Common["Shared UI Primitives"]
    end

    subgraph Routing["Routing & Access Layer"]
        Router["React Router v7 (RootLayout)"]
        AuthGuard["ProtectedRoute"]
        PermGuard["PermissionGuard"]
    end

    subgraph State["State & Business Logic Layer"]
        AuthSlice["authSlice"]
        ClinicSlice["clinicSlice (Guards + Audit)"]
        Selectors["selectors.ts"]
        MedMath["medicationMath.ts"]
        InvMath["invoiceMath.ts"]
    end

    subgraph Data["Seed Layer (Demo)"]
        Seed["seedData.ts"]
        Types["types/domain.ts"]
    end

    Router --> AuthGuard --> PermGuard --> Shell --> Pages
    Pages --> Common
    Pages -->|dispatch| AuthSlice
    Pages -->|dispatch| ClinicSlice
    Pages -->|select| Selectors
    ClinicSlice --> MedMath
    ClinicSlice --> InvMath
    Seed --> ClinicSlice
    Types -.-> State
    Types -.-> Presentation
```

### Key Architectural Decisions

1. **Lazy-Loaded Feature Routes (`src/app/router.tsx`):** Every authenticated feature page is loaded via `React.lazy` + `Suspense` to keep initial bundle loading fast.
2. **Instant Scroll-to-Top (`RootLayout`):** `window.history.scrollRestoration = 'manual'` plus `useLayoutEffect` calling `window.scrollTo({ top: 0, left: 0, behavior: 'instant' })` on `pathname` changes ensures every navigation starts cleanly at the top while preserving hash-link scrolling (`#features`, `#faq`).
3. **Pure Math Utilities:** Medication scheduling/refill estimates (`src/utils/medicationMath.ts`) and invoice/refund math (`src/utils/invoiceMath.ts`) are pure, unit-tested functions shared across UI and reducers.
4. **Centralized `cn()` Helper (`src/utils/cn.ts`):** Uses `extendTailwindMerge` to register `text-display`, `text-heading`, `text-body`, and `text-caption` under `font-size` so color classes like `text-white` are never stripped when merged.

---

## 3. Domain Data Model (ER Diagram)

All entities live in `ClinicState` (`src/features/clinic/clinicSlice.ts`) and are strictly typed in `src/types/domain.ts`.

```mermaid
erDiagram
    USER_ACCOUNT ||--o{ APPOINTMENT : "doctor"
    PATIENT ||--o{ APPOINTMENT : "books"
    PATIENT ||--o{ QUEUE_ENTRY : "checks in"
    APPOINTMENT ||--o| QUEUE_ENTRY : "issues token"
    PATIENT ||--o{ CONSULTATION : "has EMR"
    PATIENT ||--o{ PRESCRIPTION : "receives"
    PRESCRIPTION ||--o{ FULFILLMENT_RECORD : "fulfilled via"
    PRESCRIPTION ||--o{ MEDICATION_SCHEDULE : "generates"
    MEDICATION_SCHEDULE ||--o{ DOSE_LOG : "tracks"
    INVENTORY_ITEM ||--o{ STOCK_BATCH : "contains"
    INVENTORY_ITEM ||--o{ STOCK_MOVEMENT : "logs"
    SUPPLIER ||--o{ STOCK_BATCH : "supplies"
    PATIENT ||--o{ INVOICE : "billed"
    INVOICE ||--o{ PAYMENT_RECORD : "settled by"
    INVOICE ||--o{ REFUND_RECORD : "adjusted by"
    PATIENT ||--o{ FOLLOW_UP : "scheduled"
    FOLLOW_UP ||--o| APPOINTMENT : "converts to"
    USER_ACCOUNT ||--o{ NOTIFICATION_ITEM : "receives"
    USER_ACCOUNT ||--o{ AUDIT_LOG : "acts in"
```

### State Slices

- **`authSlice` (`src/features/auth/authSlice.ts`)** — Tracks `currentUser` and supports role switching (`loginByRole`, `logout`) in demo mode.
- **`clinicSlice` (`src/features/clinic/clinicSlice.ts`)** — Holds:
  - `settings`, `staff`, `patients`
  - `appointments`, `queue`, `consultations`
  - `prescriptions`, `fulfillmentLedger`, `medicationSchedules`
  - `invoices` (with embedded `payments` and `refunds`)
  - `inventory` (with `batches`), `suppliers`, `stockMovements`
  - `followUps`, `notifications`, `auditLogs`, `lastError`

---

## 4. Defense-in-Depth RBAC Model

Permission format: **`resource:action:scope`** (defined in `src/permissions/permissions.ts`).

| Role | Default Route | Admin Dashboard | EMR Write | Rx Write | Rx Dispense | Billing Refund | Own-Scope Only |
| --- | --- | :---: | :---: | :---: | :---: | :---: | :---: |
| `super_admin` | `/admin` | Yes | No | No | No | No | No |
| `admin` | `/admin` | Yes | No | No | No | Yes | No |
| `doctor` | `/doctor` | No | Yes | Yes | No | No | No |
| `compounder` | `/compounder` | No | No | No | Yes | No | No |
| `patient` | `/portal` | No | No | No | No | No | Yes |

### Three Enforcement Layers

```mermaid
flowchart TD
    Req["Action Attempt"] --> L1["Layer 1: Route Guard (PermissionGuard)"]
    L1 -->|Denied| Block1["Redirect / Access Denied"]
    L1 -->|Allowed| L2["Layer 2: UI Visibility (can())"]
    L2 -->|Hidden/Disabled| Block2["Action unavailable in UI"]
    L2 -->|Triggered| L3["Layer 3: Reducer Guard (clinicSlice.ts)"]
    L3 -->|Unauthorized / Cross-Patient| Audit["Record RBAC_DENIED in auditLogs + set lastError"]
    L3 -->|Authorized| Mutate["Commit state change + Audit Log"]
```

- **Fail-Closed Ownership:** Patient views never fall back to another patient ID when `user.patientId` is missing, and cross-patient mutations are blocked inside `clinicSlice.ts`.

---

## 5. Safety & Consistency Invariants

### 5.1 Medication Math (`src/utils/medicationMath.ts`)
- **Four separated concepts:**
  1. Prescribed course duration (`startDate`, `durationDays`, `courseEndDateIso`)
  2. Expected supply depletion (`expectedDepletionDays`)
  3. Actual remaining units (`actualRemainingUnits`, `null` = unconfirmed until dispensed)
  4. Patient-reported adherence (`taken / (taken + missed + skipped)`, or `null` if no reports exist)
- **Full-course occurrence generation:** `OD`, `BD`, `TDS`, `QID`, `QOD`, `WEEKLY` generate exact dated logs; `SOS` generates zero scheduled reminders.
- **Early-dose block:** `isFutureDoseDate()` prevents patients from confirming doses scheduled for future dates.
- **Zero auto-renewal:** When `actualRemainingUnits` drops to `<= 3` days of supply, `needsRefillReview = true` flags clinician review instead of automatically extending prescriptions.
- **Idempotent reminder keys:** `createReminderKey(scheduleId, date, time)` creates deterministic keys (`ms-1::2026-12-30::09:00`).

### 5.2 FEFO Inventory & Fulfillment Ledger
- **FEFO ordering:** `dispensePrescription` selects non-expired batches sorted by earliest `expiryDate`.
- **Expired stock blocking:** Expired batches are excluded by `isBatchExpired()`. If usable stock is insufficient, dispensing is aborted with `lastError`.
- **Revision safety:** Revising instructions/notes on an already-dispensed prescription preserves its `previousItems` snapshot and keeps its `Dispensed` status so stock **cannot be deducted twice**.
- **Purchase validation:** `addStockPurchase` rejects expired expiry dates and duplicate batch numbers.

### 5.3 Billing, Payment & Refund Ledger (`src/utils/invoiceMath.ts`)
- `calculateInvoiceTotals(items, discount, taxRate)` computes subtotal, clamped discount, taxable amount, tax, and total with minor-unit rounding (`roundMoney`).
- `getInvoiceLedgerSummary(invoice)` derives `netCollected`, `totalRefunded`, `balanceDue`, `refundableAmount`, and `derivedStatus` strictly from the payment and refund records.
- Rejects overpayments (`amount > balanceDue`), non-positive refunds, empty refund reasons, and excess refunds (`amount > refundableAmount`).

### 5.4 Concurrency & Scheduling Guards
- **Active consultation guard:** Prevents two patients from being `In Consultation` simultaneously for the same doctor.
- **Slot conflict guard:** Rejects duplicate active appointments for the same `(doctorId, date, timeSlot)`.

### 5.5 Recipient-Scoped Notifications
- Targeted notifications match exact `recipientUserId`.
- Read state is tracked **per recipient**, so marking all read as Patient does not clear unread notifications for Doctor or Admin.

---

## 6. Design System Integration

See **[docs/DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md)** for complete specs. Core rules:
- **8-point grid tokens** stored in `:root` as `--space-xs`..`--space-4xl` (kept out of Tailwind v4 `@theme --spacing-*` so `max-w-*` container utilities are never overridden).
- **Four typography sizes:** `.text-display` (32px), `.text-heading` (24px), `.text-body` (16px), `.text-caption` (12px).
- **Selective layered glass:** `.glass-base` for dense clinical tables/forms, `.glass-surface` for headers/featured panels, `.glass-floating` for modals/popovers, `.glass-dark` for spotlights — with solid fallbacks for unsupported browsers and `prefers-reduced-transparency`.
- **Ambient lighting:** Subtle radial mint gradients (`.ambient-background`, `.ambient-spotlight`, `.ambient-nav-active`).
- **Print isolation:** Dedicated `@media print` styles for A4 prescriptions and payment receipts (`.no-print`, `.print-only`, `.print-card`).

---

## 7. Production Backend Migration Blueprint

When transitioning from this frontend demo to a live clinic deployment:

| Demo Layer | Recommended Production Replacement |
| --- | --- |
| `authSlice` role switch | HttpOnly session cookies / OAuth2 + MFA + server-issued JWT |
| `clinicSlice` in-memory store | REST/tRPC API backed by **PostgreSQL** with row-level security & transactions |
| `RBAC_DENIED` client log | Server-side authorization middleware + append-only immutable audit table |
| `PatientDocument` metadata | Encrypted S3-compatible object storage with signed short-lived URLs |
| `simulated: true` notifications | Verified WhatsApp Business API + SMS gateway + job queue with idempotency keys |
| Demo `recordPayment` | Payment gateway integration (Razorpay/Stripe) with verified webhooks |
| Browser print | Optional server-side PDF rendering with digital signature |

---

## 8. Testing & Verification

Unit and regression tests live in [src/__tests__/erpLogic.test.ts](../src/__tests__/erpLogic.test.ts) (19 tests covering):
- RBAC matrix & cross-patient denial + `RBAC_DENIED` audit logs
- Recipient-scoped notifications & per-user read state
- Full-course dose occurrence generation (`OD`, `BD`, `QOD`, `WEEKLY`, `SOS`), quantity math, null adherence, future-dose blocking, refill review & reminder keys
- FEFO expiry blocking & duplicate-dispense prevention after prescription revision
- Queue active-consultation concurrency & appointment slot conflicts
- Invoice totals, overpayment rejection, full & multiple partial refunds with reason validation
- Stock purchase expiry & duplicate batch guards
- Follow-up acceptance → linked appointment conversion
- Authorized patient profile updates with field-level audit logging

Run:
```bash
npm run typecheck && npm test && npm run build
```
