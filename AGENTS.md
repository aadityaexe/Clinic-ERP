# AGENTS.md — Nexmool Clinic ERP

## Overview

Nexmool Clinic ERP is a **TypeScript + React frontend** application using interconnected fictional dummy data inside Redux Toolkit (`src/features/clinic/clinicSlice.ts`).

## Architecture Rules

1. **TypeScript strict mode** (`tsc -b --noEmit`) must pass with zero errors.
2. **RBAC format:** `resource:action:scope` defined in `src/permissions/permissions.ts`.
   - Never allow `admin` (clinic staff) or `patient` roles to modify doctor-authorized prescriptions or signed consultations.
   - Always check permissions with `PermissionGuard` on routes and `can()` on UI actions.
   - Enforce state-level guards inside `clinicSlice.ts` and record `RBAC_DENIED` audit logs on blocked attempts.
3. **Medication safety:** Keep prescribed course duration, expected supply depletion, actual remaining units, and patient-reported adherence separate (`src/utils/medicationMath.ts`). Never auto-renew prescriptions or assume consumption from reminder delivery.
4. **Prescriptions without inventory:** Nexmool is a clinic management system, not a pharmacy or stock-management system. Prescriptions remain independent clinical records with zero stock tracking or inventory deduction.
5. **No real patient data:** All records in `src/data/seedData.ts` are fictional. Notifications are marked `simulated: true`.

## Commands

- `npm run dev` — Start Vite dev server
- `npm run typecheck` — TypeScript strict check
- `npm test` — Run Vitest unit tests
- `npm run build` — Production build (`tsc -b && vite build`)

## Key Directories

- `src/app/` — Store, typed hooks, router
- `src/auth/` — `ProtectedRoute`, `PermissionGuard`
- `src/permissions/` — Centralized `ROLE_CONFIG`, `hasPermission`, `usePermission`
- `src/components/common/` — Reusable UI primitives (`Button`, `Card`, `Badge`, `Input`, `Modal`, `MetricCard`, `Tabs`, `EmptyState`)
- `src/components/layout/` — `AppShell`, `PageHeader`, `navigation`
- `src/features/` — Domain modules (`admin`, `doctor`, `patients`, `appointments`, `queue`, `consultations`, `prescriptions`, `medications`, `billing`, `followups`, `notifications`, `reports`, `audit`, `patientPortal`)
- `src/utils/` — `cn`, `formatters`, `medicationMath`
- `src/data/seedData.ts` — Fictional demo dataset (Rahul Sharma end-to-end journey)
