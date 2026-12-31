# Nexmool Clinic ERP

A TypeScript + React **Outpatient Clinic Management ERP** frontend built with interconnected in-memory state, defense-in-depth **Role-Based Access Control (RBAC)**, clinical safety guardrails, and a calm **5-principle design system** (Visual Hierarchy, 8-Point Grid, Four Typography Sizes, Layered Glass, and Ambient Lighting).

> **Product Scope:** Nexmool is a **clinic management system — not a pharmacy or medicine stock-management system**. Medicine inventory, batch tracking, expiry tracking, suppliers, and FEFO stock deduction have been removed completely. **Prescription management remains a core, independent clinical feature.**

> **Demo Boundary Notice:** This repository is a **frontend-only TypeScript application running on fictional dummy data** (`src/data/seedData.ts`). There is **no backend server, no database, and no live payment/messaging gateway**. All notifications and WhatsApp message previews carry `simulated: true` and never reach real patients. Do **not** enter real patient data into this build.

---

## Table of Contents

1. [What Problem It Solves](#1-what-problem-it-solves)
2. [What It Does (Modules & Feature Status)](#2-what-it-does-modules--feature-status)
3. [Demo Accounts & Roles](#3-demo-accounts--roles)
4. [System Design & Architecture](#4-system-design--architecture)
5. [Data Architecture & ER Diagram](#5-data-architecture--er-diagram)
6. [How It Works (Core Safety & Business Logic)](#6-how-it-works-core-safety--business-logic)
7. [Complete End-to-End Workflows](#7-complete-end-to-end-workflows)
8. [Role-Based Access Control (RBAC)](#8-role-based-access-control-rbac)
9. [UI/UX Design System (5 Principles)](#9-uiux-design-system-5-principles)
10. [Technology Stack](#10-technology-stack)
11. [Folder Structure](#11-folder-structure)
12. [Setup, Commands & Deployment](#12-setup-commands--deployment)
13. [Security, Limitations & Future Roadmap](#13-security-limitations--future-roadmap)
14. [Detailed Documentation Index](#14-detailed-documentation-index)

---

## 1. What Problem It Solves

Independent **1–2 doctor outpatient clinics** typically rely on disconnected paper registers, spreadsheets, and ad-hoc phone calls. This creates four operational problems that Nexmool Clinic ERP solves in one unified workspace:

| Pain Point | How Nexmool Clinic ERP Solves It |
| --- | --- |
| **Disconnected front desk & doctor** | All active roles (`Admin / Clinic Staff`, `Doctor`, `Patient`) share one live Redux Toolkit store — actions reflect immediately across every workspace. |
| **Unsafe prescriptions & unauthorized edits** | Unmeasured vitals stay explicitly blank, non-doctor staff and patients cannot alter doctor-signed EMR/Rx notes, and prescription revisions preserve full prior-item snapshots. |
| **Confusing medication adherence & auto-renewals** | Strictly separates *course duration*, *expected supply depletion*, *actual remaining units*, and *patient-reported adherence*. Blocks confirming future doses early and **never auto-renews prescriptions**. |
| **Billing & refund mismatches** | Centralized subtotal/discount/tax math with minor-unit rounding, overpayment protection, and multi-partial/full refunds strictly tracked in a ledger requiring a reason. |

---

## 2. What It Does (Modules & Feature Status)

| Category | Module | Route(s) | Status | What It Does |
| --- | --- | --- | --- | --- |
| **Public** | Landing Page | `/` | Implemented | Product overview, architecture snapshot, FAQ, and quick demo role launchers |
| **Public** | Login / Role Switch | `/login` | Simulated | One-click persona switcher (no password/OAuth/server session) |
| **Workspace** | Admin Dashboard | `/admin` | Implemented (demo) | Revenue KPIs, appointments, waiting queue, follow-ups, Recharts weekly chart, audit logs |
| **Workspace** | Doctor Workspace | `/doctor` | Implemented (demo) | Live waiting queue, active consultation spotlight with allergy flags, EMR/Rx shortcuts |
| **Workspace** | Patient Portal | `/portal`, `/portal/:section`, `/portal/:section/:itemId` | Implemented (demo) | Upcoming visits, prescriptions, medication instructions, docs & billing |
| **Clinical** | Patients & Full Chart | `/patients`, `/patients/:id` | Implemented | Registration, allergy banners, contact updates, documents, permission-gated tabs |
| **Clinical** | Appointments | `/appointments` | Implemented | Scheduling with duplicate `(doctorId, date, timeSlot)` conflict protection |
| **Clinical** | Queue & Tokens | `/queue` | Implemented | Centralized state machine (`Waiting`→`Called`→`In Consultation`→`Completed`, plus `Skipped`/`No Show`/`Cancelled`), walk-ins without fake appointments, `Call Next Patient`, full-page Active Consultation Desk |
| **Clinical** | Consultations & EMR | `/consultations` | Implemented | Symptoms, unfabricated vitals, examination notes, diagnosis, signed notes |
| **Clinical** | Prescriptions | `/prescriptions` | Implemented | Create clinical Rx (dosage, frequency, duration, meal rules), saved templates, Repeat as Draft, basic text-match allergy warnings (override audited), A4 print, revisions |
| **Clinical** | Medication Tracker | `/medications` | Implemented | Full-course schedules (`OD`/`BD`/`TDS`/`QID`/`QOD`/`WEEKLY`/`SOS`), medication follow-ups |
| **Operations** | Billing & Payments | `/billing` | Implemented (sim pay) | Itemized GST invoices, Cash/UPI/Card partial payments, overpayment guard, refunds, printable tax invoice & receipt |
| **Operations** | Follow-ups | `/followups` | Implemented | Dynamic aging statuses + accepted request → linked scheduled appointment |
| **Operations** | Notifications | `/notifications` | Simulated | Recipient-scoped alerts (`readByUserIds[]`); `simulated: true`, no external gateway |
| **Governance** | Reports & Analytics | `/reports` | Implemented (demo) | Live revenue chart from real payments, daily collection report + formula-safe CSV export |
| **Governance** | Staff & RBAC | `/staff` | Implemented (demo) | Add/edit staff, simulated password reset, and instant account activate/deactivate toggle |
| **Governance** | Audit Logs | `/audit` | Implemented (memory) | Session operational trail including `RBAC_DENIED`, `ALLERGY_OVERRIDE`, queue transitions, consent & data-rights events |
| **Governance** | Clinic Settings | `/settings` | Implemented (memory) | Clinic metadata, consultation fee, GSTIN, default tax %, demo toggle |

---

## 3. Demo Accounts & Roles

Open `/login` (or click **Open Demo** on `/`) to sign in with one click:

| Role | Name | Email | Default Route | Key Scope |
| --- | --- | --- | --- | --- |
| **Admin / Clinic Staff** (`admin`) | Ananya Kulkarni | `admin@nexmool.demo` | `/admin` | Executive overview, front-desk operations, revenue, refunds, staff RBAC, analytics & audit logs |
| **Doctor** (`doctor`) | Dr. Arjun Mehta | `doctor@nexmool.demo` | `/doctor` | Queue, EMR consultations, prescriptions, revisions & medication follow-ups |
| **Patient** (`patient`) | Rahul Sharma | `patient@nexmool.demo` | `/portal` | Self-service portal scoped strictly to `pat-101` |
| **Super Admin** (`super_admin`) | — | — | `/admin` | Defined in `ROLE_CONFIG` for platform governance (no dedicated login card) |

---

## 4. System Design & Architecture

### 4.1 High-Level Architecture

```mermaid
flowchart TB
    Browser["Browser (React 19 SPA)"]

    subgraph Entry["Bootstrap (src/main.tsx)"]
        Strict["StrictMode"]
        Provider["Redux Provider (store)"]
        Motion["MotionConfig (reducedMotion='user')"]
        App["App (RouterProvider)"]
    end

    subgraph Routing["Routing & Access (src/app/router.tsx)"]
        Root["RootLayout (Instant Scroll-to-Top)"]
        Public["Public Routes (/, /login)"]
        Protected["ProtectedRoute (Auth + Active Staff Check)"]
        Perm["PermissionGuard (hasPermission)"]
    end

    subgraph Layout["Shell & Shared UI"]
        Shell["AppShell (Sidebar, Glass Topbar, Search, Notifications)"]
        Common["Shared Primitives (Card, Button, Badge, Input, Modal, Tabs)"]
    end

    subgraph Features["18 Lazy-Loaded Feature Modules"]
        Dash["Admin / Doctor / Patient Portal"]
        Clin["Patients, Appointments, Queue, Consultations, Rx, Medications"]
        Ops["Billing, Follow-ups, Notifications"]
        Gov["Reports, Staff, Audit Logs, Settings"]
    end

    subgraph State["Redux Toolkit Store (src/app/store.ts)"]
        Auth["authSlice (4 actions)"]
        Clinic["clinicSlice (26 actions + Guards + Audit)"]
        Selectors["selectors.ts (pure derived helpers)"]
        Utils["medicationMath.ts / invoiceMath.ts / formatters.ts"]
        Seed["seedData.ts (Fictional Demo Dataset)"]
    end

    Browser --> Strict --> Provider --> Motion --> App
    App --> Root
    Root --> Public
    Root --> Protected --> Perm --> Shell --> Features
    Features --> Common
    Features -->|dispatch| Auth
    Features -->|dispatch| Clinic
    Features -->|select| Selectors
    Clinic --> Utils
    Seed --> Auth
    Seed --> Clinic
```

### 4.2 Application Bootstrap Flow

1. **`index.html`** — Loads `Plus Jakarta Sans` & `Inter` from Google Fonts and mounts `#root`.
2. **`src/main.tsx`** — Wraps `<App />` in `<StrictMode>`, `<Provider store={store}>`, and `<MotionConfig reducedMotion="user">`, and imports `src/index.css`.
3. **`src/App.tsx`** — Renders `<RouterProvider router={router} />`.
4. **`src/app/router.tsx`** — Uses `createBrowserRouter` with:
   - `RootLayout` setting `window.history.scrollRestoration = 'manual'` and running `window.scrollTo({ top: 0, left: 0, behavior: 'instant' })` on every `pathname` change (while preserving `#hash` scrolling).
   - `React.lazy` + `Suspense` code splitting for all 20 authenticated feature routes.
   - `ProtectedRoute` redirecting unauthenticated users to `/login` and blocking deactivated accounts immediately.
   - `PermissionGuard` showing an **Access Restricted** screen when a role lacks the required permission.

### 4.3 Unidirectional Data Flow

1. UI reads state via `useAppSelector` (`src/app/hooks.ts`) and pure helpers in `src/features/clinic/selectors.ts`.
2. UI checks action visibility with `can(permission)` (`src/permissions/usePermission.ts`).
3. UI dispatches a typed action with `actor` metadata (`{ id, name, role, patientId? }`).
4. `clinicSlice.ts` validates permission, patient ownership, and business invariants.
5. On failure: leaves state intact, sets `state.lastError` (rendered as an alert banner in `AppShell`), and logs `RBAC_DENIED` where applicable.
6. On success: applies the update via Immer, clears `lastError`, and appends an `AuditLog` entry.

---

## 5. Data Architecture & ER Diagram

All data resides in **in-memory Redux Toolkit state** initialized from `src/data/seedData.ts` (typed in `src/types/domain.ts`). There is no database yet; refreshing the page or clicking **Reset** restores seed state.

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

## 6. How It Works (Core Safety & Business Logic)

### 6.1 Medication Math & Safety (`src/utils/medicationMath.ts`)
- **Four strictly separated concepts:**
  1. Prescribed course duration (`startDate`, `durationDays`, `courseEndDateIso`)
  2. Expected supply depletion (`expectedDepletionDays`)
  3. Actual remaining units (`actualRemainingUnits: number | null` — `null` means unconfirmed until dispensed)
  4. Patient-reported adherence (`taken / (taken + missed + skipped)`, returns `null` when zero reports exist)
- **Full-course calendar generation:** Exact dated occurrences for `OD`, `BD`, `TDS`, `QID`, `QOD`, and `WEEKLY`. `SOS` returns `[]` so as-needed drugs never create mandatory reminders.
- **Future-dose guard:** `isFutureDoseDate()` blocks patients from confirming future doses early.
- **Zero auto-renewal:** `estimateRefill()` sets `needsRefillReview = true` when supply is `<= 3` days so a clinician reviews it.
- **Idempotency key:** `createReminderKey(scheduleId, dateYmd, timeHm)` produces deterministic keys (`ms-1::2026-12-30::09:00`).

### 6.2 Prescription Revisions & Independence
- **Clinical-only records:** Prescriptions reference `MEDICINE_CATALOG` (`src/data/seedData.ts`) for convenience with **no stock quantities, batches, expiry dates, suppliers, or deduction**.
- **Revision safety:** `revisePrescription` preserves a full `previousItems` snapshot on every revision.

### 6.3 Billing, Payment & Refund Ledger (`src/utils/invoiceMath.ts`)
- `calculateInvoiceTotals(items, discount, taxPercent)` computes subtotal → clamped discount → taxable amount → tax → total (rounded to 2 decimals with `roundMoney`).
- `getInvoiceLedgerSummary(invoice)` derives `grossPaid`, `totalRefunded`, `netCollected`, `refundableAmount`, `balanceDue`, and `derivedStatus`.
- Rejects overpayments (`amount > balanceDue`), non-positive refunds, empty refund reasons, and excess refunds (`amount > refundableAmount`).

### 6.4 Scheduling, Notifications & Audit
- **Slot conflict guard:** Rejects duplicate active appointments for the same `(doctorId, date, timeSlot)`.
- **Active consultation guard:** Prevents two patients from being `In Consultation` simultaneously for the same doctor.
- **Recipient-scoped notifications:** Exact `recipientUserId` visibility and isolated per-user read state (`readByUserIds[]`).
- **Audit trail:** Every mutation and blocked unauthorized attempt (`RBAC_DENIED`) appends an `AuditLog` entry with actor, role, timestamp, severity, and details.

---

## 7. Complete End-to-End Workflows

### 7.1 Simplified Clinical Workflow

```mermaid
flowchart LR
    A["1. Open Patient Record"] --> B["2. Create Consultation"]
    B --> C["3. Add Prescription"]
    C --> D["4. Save Prescription"]
    D --> E["5. Patient Views in Portal"]
```

### 7.2 Clinical, Prescription & Fulfillment Sequence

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
    Note over S: Enforces max 1 active consult per doctor
    D->>S: addConsultation() (signed EMR)
    D->>S: createPrescription(items)
    S->>M: generateCourseOccurrenceDates()
    S-->>S: Create MedicationSchedule (supplyStatus: 'unconfirmed')
    C->>S: dispensePrescription(rxId)
    S-->>S: FEFO non-expired batches deducted once + FulfillmentRecord
    D->>S: revisePrescription(reason, notes)
    S-->>S: Saves previousItems snapshot; keeps 'Dispensed'
    C->>S: createInvoice() + recordPayment()
    S->>M: calculateInvoiceTotals() / getInvoiceLedgerSummary()
    P->>S: logDoseConfirmation(scheduleId, logId, 'Taken')
    Note over S: Blocks future dates & cross-patient access
    P->>S: addFollowUp('Requested') (refill review)
    C->>S: updateFollowUpStatus('Accepted')
    S-->>S: Converts to linked Scheduled Appointment
```

### 7.3 Queue Token Lifecycle

```mermaid
stateDiagram-v2
    [*] --> Waiting: Check-In (token issued)
    Waiting --> Called: Call Patient
    Waiting --> InConsultation: Start Consult
    Called --> InConsultation: Start Consult
    InConsultation --> Completed: Mark Done
    Waiting --> Cancelled: Cancel
    Completed --> [*]
```

### 7.4 Billing & Multi-Refund Flow

```mermaid
flowchart TD
    Inv["Create Invoice (subtotal, discount, tax)"] --> Pay["recordPayment(amount, method)"]
    Pay -->|amount > balanceDue| RejectPay["Rejected: exceeds balance due"]
    Pay -->|amount <= balanceDue| Paid{"balanceDue == 0?"}
    Paid -->|No| Partial["Status: Partial"]
    Paid -->|Yes| Full["Status: Paid"]
    Partial & Full --> Ref["refundInvoice(amount, reason)"]
    Ref -->|Zero / empty reason / exceeds refundable| RejectRef["Rejected with lastError"]
    Ref -->|Valid| Ledger["Append RefundRecord to Ledger"]
    Ledger --> Derive["getInvoiceLedgerSummary() derives status"]
```

---

## 8. Role-Based Access Control (RBAC)

Permission format: **`resource:action:scope`** — **42 permissions** across **5 roles** (`src/permissions/permissions.ts`).

```mermaid
flowchart TD
    Req["Action Attempt"] --> L1["Layer 1: Route Guard (PermissionGuard)"]
    L1 -->|Denied| Block1["Access Restricted screen"]
    L1 -->|Allowed| L2["Layer 2: UI Visibility (can())"]
    L2 -->|Hidden/Disabled| Block2["Control unavailable in UI"]
    L2 -->|Triggered| L3["Layer 3: Reducer Guard (clinicSlice.ts)"]
    L3 -->|Unauthorized / Cross-Patient| Audit["Log RBAC_DENIED + set lastError"]
    L3 -->|Authorized| Mutate["Commit state + Audit Log"]
```

| Domain | `super_admin` | `admin` | `doctor` | `compounder` | `patient` |
| --- | :---: | :---: | :---: | :---: | :---: |
| `/admin` Dashboard (`dashboard:admin:clinic`) | Yes | Yes | — | — | — |
| EMR Read / Write | Read | Read | Read & Write | — | — |
| Prescriptions | Read | Read | Read & Write | Read & Dispense | Read Own |
| Medications | Read | Read & Review | Read & Review | — | Own Report |
| Billing & Refunds | Read | Read, Write & Refund | — | Read & Write | Read Own & Sim Pay |
| Pharmacy Inventory | Read & Write | Read & Write | — | Read & Write | — |
| Staff, Audit & Settings | Read & Write | Read & Write | — | — | — |

> **Security Note:** Because this app has no backend yet, frontend RBAC is **not** a production security boundary. All 42 permissions and ownership rules must be re-enforced on a server API before real clinical use.

---

## 9. UI/UX Design System (5 Principles)

Defined centrally in `src/index.css` and documented in [docs/DESIGN_SYSTEM.md](./docs/DESIGN_SYSTEM.md):

1. **Visual Hierarchy:** Clear Level 1–4 separation using weight, contrast, spacing, and alignment so allergies, doses, and alerts always stand out.
2. **Strict 8-Point Grid:** Spacing tokens (`--space-xs` `4px` through `--space-4xl` `80px`) stored in `:root` so they never collide with Tailwind v4's `max-w-*` container scale.
3. **Four Typography Sizes:** Only `.text-display` (`32px`), `.text-heading` (`24px`), `.text-body` (`16px`), and `.text-caption` (`12px`) — **zero arbitrary `text-[...]` font sizes**. Registered in `src/utils/cn.ts` via `extendTailwindMerge` so color classes like `text-white` are never stripped.
4. **Layered Glass Design:** `.glass-base` (Layer 1 solid for dense clinical tables/forms), `.glass-surface` (Layer 2 elevated `blur(16px)` for header/featured panels), `.glass-floating` (Layer 3 `blur(20px)` for modals/popovers), and `.glass-dark` (dark spotlights) — all with solid fallbacks and `prefers-reduced-transparency` support.
5. **Ambient Lighting:** Subtle radial mint gradients (`.ambient-background`, `.ambient-spotlight`, `.ambient-nav-active`), never distracting behind clinical data.

Includes dedicated `@media print` A4 isolation for prescriptions and receipts (`.no-print`, `.print-only`, `.print-card`).

---

## 10. Technology Stack

| Layer | Package | Version Spec (`package.json`) | Purpose |
| --- | --- | --- | --- |
| **UI** | `react` / `react-dom` | `^19.0.0` | Component rendering |
| **Language** | `typescript` | `^5.7.3` | Strict static typing |
| **Build** | `vite` | `^6.2.0` | Dev server & production bundler |
| **State** | `@reduxjs/toolkit` / `react-redux` | `^2.6.1` / `^9.2.0` | Store, slices, Immer reducers |
| **Routing** | `react-router-dom` | `^7.2.0` | Lazy routes & `RootLayout` scroll-to-top |
| **Styling** | `tailwindcss` / `@tailwindcss/vite` | `^4.0.9` | CSS design tokens & utilities |
| **Class Merge** | `clsx` / `tailwind-merge` | `^2.1.1` / `^3.0.2` | Safe conditional merging (`extendTailwindMerge`) |
| **Motion** | `framer-motion` | `^12.4.10` | Restrained transitions (`reducedMotion="user"`) |
| **Charts** | `recharts` | `^2.15.1` | Analytics & revenue charts |
| **Icons / Dates** | `lucide-react` / `date-fns` | `^0.475.0` / `^4.1.0` | Icons & calendar/expiry math |
| **Validation** | `zod` | `^3.24.2` | Schema validation dependency |
| **Testing** | `vitest` | `^3.0.7` | Unit & regression tests (19 passing) |

---

## 11. Folder Structure

**56 source files** in `src/` (`39` `.tsx`, `16` `.ts`, `1` `.css`):

```text
├── index.html                    # Fonts (Plus Jakarta Sans, Inter) & root mount
├── package.json                  # Dependencies & scripts
├── vite.config.ts                # Vite + Tailwind v4 + Vitest + '@' alias
├── vercel.json                   # SPA rewrite fallback to /index.html
├── AGENTS.md                     # Engineering rules for AI assistants
├── README.md                     # Master project documentation (this file)
├── docs/                         # Detailed topic-specific documentation
└── src/
    ├── main.tsx                  # StrictMode, Redux Provider, MotionConfig
    ├── App.tsx                   # RouterProvider
    ├── index.css                 # Tailwind v4 @theme, :root tokens, glass, print CSS
    ├── __tests__/erpLogic.test.ts# 19 unit & regression tests
    ├── app/                      # store.ts, hooks.ts, router.tsx
    ├── auth/                     # PermissionGuard.tsx
    ├── permissions/              # permissions.ts (42 perms), usePermission.ts
    ├── types/domain.ts           # All domain TypeScript interfaces
    ├── data/seedData.ts          # Fictional dataset (Rahul Sharma journey)
    ├── utils/                    # cn.ts, formatters.ts, invoiceMath.ts, medicationMath.ts
    ├── components/common/        # Card, Button, Badge, Input, Modal, MetricCard, Tabs, EmptyState
    ├── components/layout/        # AppShell, PageHeader, navigation, NotFoundPage
    └── features/                 # 19 domain folders (26 files)
```

---

## 12. Setup, Commands & Deployment

### Prerequisites
- Node.js **18+** & npm **9+** (no DB, Docker, or `.env` file needed).

### Commands

```bash
npm install         # Install dependencies
npm run dev         # Start Vite dev server (default http://localhost:5173)
npm run typecheck   # Strict TypeScript check (tsc -b --noEmit)
npm test            # Run all 19 Vitest unit & regression tests
npm run test:watch  # Vitest interactive watch mode
npm run build       # Type-check + production bundle to dist/
npm run preview     # Preview production build locally
```

### Deployment (Vercel Static SPA)
- `vercel.json` rewrites all routes (`/(.*)`) to `/index.html` so deep links work on refresh.
- Framework: **Vite**, Build Command: `npm run build`, Output Directory: `dist`.

---

## 13. Security, Limitations & Future Roadmap

### Current Limitations (Verified)
- **No backend / no persistence:** All state resets on reload (`src/data/seedData.ts`).
- **Frontend-only auth & RBAC:** Demo switcher without passwords, OAuth, MFA, or server enforcement.
- **Simulated services:** Notifications (`simulated: true`), payments, and file upload metadata are local demos.
- **Missing tooling:** No ESLint script or Playwright/Cypress E2E suite yet (Prettier config and global `ErrorBoundary` are now configured).
- **In-memory state:** All records reset on reload; token uniqueness and audit logs are demo-safe only (a production multi-device clinic requires a transactional backend).
- **Allergy warning scope:** Basic case-insensitive text match only — **not** a full drug-safety or cross-reactivity screening engine.

### Queue Documentation
- [Queue System Audit](./docs/QUEUE_SYSTEM_AUDIT.md) · [Queue Workflow](./docs/QUEUE_WORKFLOW.md) · [Queue State Machine](./docs/QUEUE_STATE_MACHINE.md) · [Queue Implementation Report](./docs/QUEUE_IMPLEMENTATION_REPORT.md)

### Planned Production Roadmap
1. **Resilience:** Add React `ErrorBoundary`, ESLint/Prettier, RTL/Playwright tests, and split `clinicSlice.ts` (`1,496` lines).
2. **Backend & DB:** Authenticated API + PostgreSQL with migrations, transactions, server-side RBAC, and append-only audit logs.
3. **Integrations:** Encrypted S3-compatible uploads, verified WhatsApp/SMS gateway with idempotency keys, and Razorpay/Stripe webhooks.
4. **Ops & Compliance:** HttpOnly cookies + MFA, monitoring (Sentry), daily backups, HTTPS/CSP headers, and healthcare privacy review.

---

## 14. Detailed Documentation Index

See **[docs/INDEX.md](./docs/INDEX.md)** for the complete topic-by-topic suite:

- [Project Overview](./docs/PROJECT_OVERVIEW.md) · [Architecture](./docs/ARCHITECTURE.md) · [System Design](./docs/SYSTEM_DESIGN.md)
- [Folder Structure](./docs/FOLDER_STRUCTURE.md) · [Technology Stack](./docs/TECHNOLOGY_STACK.md)
- [Modules & Features](./docs/MODULES_AND_FEATURES.md) · [User Roles & Permissions](./docs/USER_ROLES_AND_PERMISSIONS.md)
- [Application Workflows](./docs/APPLICATION_WORKFLOWS.md) · [Data Architecture](./docs/DATA_ARCHITECTURE.md) · [API Documentation](./docs/API_DOCUMENTATION.md)
- [Design System](./docs/DESIGN_SYSTEM.md) · [Security & Reliability](./docs/SECURITY_AND_RELIABILITY.md)
- [Developer Setup](./docs/DEVELOPER_SETUP.md) · [Testing Strategy](./docs/TESTING_STRATEGY.md) · [Deployment Guide](./docs/DEPLOYMENT_GUIDE.md)
- [Troubleshooting](./docs/TROUBLESHOOTING.md) · [Known Limitations](./docs/KNOWN_LIMITATIONS.md) · [Future Roadmap](./docs/FUTURE_ROADMAP.md)
- [Contributing](./docs/CONTRIBUTING.md) · [Documentation Audit Report](./docs/DOCUMENTATION_AUDIT_REPORT.md)
