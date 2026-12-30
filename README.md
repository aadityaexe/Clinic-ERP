# Nexmool Clinic ERP

A TypeScript + React Clinic Management ERP frontend with interconnected in-memory dummy data, granular Role-Based Access Control (RBAC), and a minimalist editorial design system (white, mint green, deep obsidian).

> **Important:** Per client scope, this delivery is a **frontend-only TypeScript application running on fictional dummy data**. All notifications are simulated and never reach real patients. Do not store real patient data in this demo build.

## Key Modules

- **Authentication & Role Switcher** (`Admin`, `Doctor`, `Compounder`, `Patient`)
- **Role-Specific Dashboards** tailored to each persona
- **Patients & Full Chart** (demographics, allergies, documents, visits, Rx, meds, billing)
- **Appointments & Queue/Token Board** (auto-token generation on check-in)
- **Consultations & EMR** (vitals, symptoms, examination notes, diagnosis, signed notes)
- **Prescriptions** (quantity calculator, printable PDF preview, immutable revision history, dispensing)
- **Medication Tracker & Refill Engine** (separates course duration, expected supply, actual remaining units, adherence; zero auto-renewal)
- **Billing & Payments** (Cash / UPI / Card, partial payments, dues, audited refunds)
- **Pharmacy Inventory** (batches, expiry alerts, low-stock alerts, stock movements deducted strictly on dispense)
- **Follow-ups, Simulated Notifications, Reports, Staff RBAC, Audit Logs & Settings**

## Tech Stack

- **React 19** + **TypeScript 5.7** + **Vite 6**
- **Redux Toolkit** + **React Redux** (domain-connected in-memory store)
- **React Router v7** (permission-guarded routing)
- **Tailwind CSS v4** (custom `@theme` design tokens)
- **Framer Motion** (lightweight motion honoring `prefers-reduced-motion`)
- **Recharts**, **Lucide React**, **date-fns**, **Zod**
- **Vitest** (unit tests for RBAC, medication math, and state guards)

## Quick Start

```bash
npm install
npm run dev
```

### Verification Commands

```bash
npm run typecheck
npm test
npm run build
```

## Demo Accounts (One-Click Login)

| Role | Name | Email | Default Route |
| --- | --- | --- | --- |
| Clinic Admin | Ananya Kulkarni | `admin@nexmool.demo` | `/admin` |
| Doctor | Dr. Arjun Mehta | `doctor@nexmool.demo` | `/doctor` |
| Compounder | Suresh Verma | `compounder@nexmool.demo` | `/compounder` |
| Patient | Rahul Sharma | `patient@nexmool.demo` | `/portal` |

## Documentation

- [AGENTS.md](./AGENTS.md) — AI agent engineering instructions
- [Project Overview](./docs/00-overview/PROJECT_OVERVIEW.md)
- [RBAC Architecture](./docs/03-security/RBAC_ARCHITECTURE.md)
- [Design System](./docs/06-design/DESIGN_SYSTEM.md)
- [Implementation Roadmap](./docs/09-project-management/IMPLEMENTATION_ROADMAP.md)
