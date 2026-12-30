# Nexmool Clinic ERP

A TypeScript + React **Outpatient Clinic Management ERP** frontend built with interconnected in-memory state, defense-in-depth **Role-Based Access Control (RBAC)**, clinical safety guardrails, and a calm **5-principle design system** (Visual Hierarchy, 8-Point Grid, Four Typography Sizes, Layered Glass, and Ambient Lighting).

> **Important Demo Notice:** This repository is a **frontend-only TypeScript application running on fictional dummy data**. There is no backend server, database, or live payment/messaging gateway. All notifications are marked `simulated: true` and never reach real patients. Do **not** enter real patient data into this build.

---

## Quick Start

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (default `http://localhost:5173`), click **Open Demo**, and pick any workspace on `/login`.

### Verification Commands

```bash
npm run typecheck   # Strict TypeScript check (tsc -b --noEmit)
npm test            # Vitest unit & regression suite (19 tests)
npm run build       # Production build (tsc -b && vite build)
npm run preview     # Preview dist/ locally
```

No `.env` file or database setup is required.

---

## Demo Accounts (One-Click Login)

| Role | Name | Email | Default Route |
| --- | --- | --- | --- |
| **Clinic Admin** | Ananya Kulkarni | `admin@nexmool.demo` | `/admin` |
| **Doctor** | Dr. Arjun Mehta | `doctor@nexmool.demo` | `/doctor` |
| **Compounder / Reception** | Suresh Verma | `compounder@nexmool.demo` | `/compounder` |
| **Patient** | Rahul Sharma | `patient@nexmool.demo` | `/portal` |

*(Role `super_admin` is also defined in `src/permissions/permissions.ts` without a separate login card.)*

---

## What Problem It Solves

Independent 1–2 doctor clinics often rely on disconnected registers, spreadsheets, and phone calls. Nexmool Clinic ERP unifies:

- **Patient Chart & Registry** — allergies, chronic conditions, documents, contact editing
- **Appointments & Live Queue** — slot-conflict protection, session tokens, 1 active consultation per doctor guard
- **Consultations & EMR** — unfabricated vitals, examination notes, diagnosis, signing
- **Prescriptions & Revisions** — printable A4 layout, immutable revision snapshots, no double-dispense
- **Medication Tracker & Refill Engine** — full-course schedules (`OD`/`BD`/`TDS`/`QID`/`QOD`/`WEEKLY`/`SOS`), future-dose blocking, separate adherence & supply tracking, zero auto-renewal
- **FEFO Pharmacy Inventory** — non-expired batch dispensing, duplicate batch rejection, movement log
- **Billing & Refund Ledger** — centralized subtotal/discount/tax math, partial payments, overpayment guard, multi-partial refunds with reason validation
- **Follow-ups, Simulated Notifications, Reports, Staff RBAC, Audit Logs & Settings**

---

## Architecture Overview

```mermaid
flowchart TB
    User["User (Admin / Doctor / Compounder / Patient)"]
    Router["React Router v7 (RootLayout + Instant Scroll-to-Top)"]
    Guard["ProtectedRoute + PermissionGuard"]
    Shell["AppShell (Sidebar, Glass Header, Search, Popovers)"]
    UI["20 Lazy-Loaded Feature Modules"]
    Store["Redux Toolkit Store (authSlice + clinicSlice)"]
    Utils["medicationMath.ts / invoiceMath.ts / selectors.ts"]

    User --> Router --> Guard --> Shell --> UI
    UI -->|dispatch| Store
    Store --> Utils
```

---

## Technology Stack

- **React 19** + **TypeScript 5.7** (strict) + **Vite 6**
- **Redux Toolkit 2** + **React Redux 9**
- **React Router v7** (lazy route chunks + instant scroll-to-top)
- **Tailwind CSS v4** + `tailwind-merge` (`extendTailwindMerge`)
- **Framer Motion 12** (honors `prefers-reduced-motion`)
- **Recharts 2**, **Lucide React**, **date-fns v4**, **Zod**
- **Vitest 3** (19 passing unit & regression tests)

Full verified version table: [docs/TECHNOLOGY_STACK.md](./docs/TECHNOLOGY_STACK.md).

---

## Current Status & Key Limitations

- **Implemented (frontend, in-memory):** All 4 role workspaces, clinical/pharmacy/billing/follow-up modules, 42 `resource:action:scope` permissions, FEFO & ledger guards, 5-principle UI design system.
- **Simulated / demo-only:** Auth role switcher, WhatsApp/SMS notifications (`simulated: true`), payment confirmations, file upload metadata.
- **Not included yet:** Backend API, PostgreSQL database, persistent audit logs, object storage, payment webhooks, ESLint script, React ErrorBoundary.

See [docs/KNOWN_LIMITATIONS.md](./docs/KNOWN_LIMITATIONS.md) and [docs/SECURITY_AND_RELIABILITY.md](./docs/SECURITY_AND_RELIABILITY.md).

---

## Complete Documentation

Start at **[docs/INDEX.md](./docs/INDEX.md)** for all 22 repository documents, including:

- [Project Overview](./docs/PROJECT_OVERVIEW.md)
- [Architecture](./docs/ARCHITECTURE.md) & [System Design](./docs/SYSTEM_DESIGN.md)
- [Folder Structure](./docs/FOLDER_STRUCTURE.md)
- [Modules & Features](./docs/MODULES_AND_FEATURES.md)
- [User Roles & Permissions](./docs/USER_ROLES_AND_PERMISSIONS.md)
- [Application Workflows](./docs/APPLICATION_WORKFLOWS.md)
- [Data Architecture](./docs/DATA_ARCHITECTURE.md) & [API Documentation](./docs/API_DOCUMENTATION.md)
- [Design System](./docs/DESIGN_SYSTEM.md)
- [Security & Reliability](./docs/SECURITY_AND_RELIABILITY.md)
- [Developer Setup](./docs/DEVELOPER_SETUP.md) & [Testing Strategy](./docs/TESTING_STRATEGY.md)
- [Deployment Guide](./docs/DEPLOYMENT_GUIDE.md) & [Troubleshooting](./docs/TROUBLESHOOTING.md)
- [Known Limitations](./docs/KNOWN_LIMITATIONS.md) & [Future Roadmap](./docs/FUTURE_ROADMAP.md)
- [Contributing](./docs/CONTRIBUTING.md) & [Documentation Audit Report](./docs/DOCUMENTATION_AUDIT_REPORT.md)
