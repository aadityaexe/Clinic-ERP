# Git Commit Plan — Nexmool Clinic ERP

## Repository Context

- **Project root:** `c:\Users\Aditya\OneDrive\Desktop\MARK ALL IN ONE\Clinic ERP`
- **Initial branch:** `main`
- **Excluded via `.gitignore`:** `node_modules/`, `dist/`, `build/`, `coverage/`, `.env*` (except `.env.example`), logs, OS metadata, IDE files, temporary caches, test artifacts, and `*.tsbuildinfo`.
- **Staging rule:** Every file is staged by explicit path (no `git add .` or `git add -A`) and grouped into logical, atomic Conventional Commits.

## Planned Commit Sequence

| # | Category | Commit Message | Files |
| --- | --- | --- | --- |
| 1 | Git ignore | `chore: establish project gitignore` | `.gitignore` |
| 2 | Configuration | `chore: add frontend project configuration and lockfile` | `package.json`, `package-lock.json`, `tsconfig.json`, `tsconfig.app.json`, `tsconfig.node.json`, `vite.config.ts`, `index.html`, `src/vite-env.d.ts` |
| 3 | Assets | `feat: add folded SVG brand favicon` | `public/favicon.svg` |
| 4 | Core types & utils | `feat: add domain types and core calculation utilities` | `src/types/domain.ts`, `src/utils/cn.ts`, `src/utils/formatters.ts`, `src/utils/invoiceMath.ts`, `src/utils/medicationMath.ts` |
| 5 | Permissions & seed data | `feat: implement centralized RBAC permissions and demo seed data` | `src/permissions/permissions.ts`, `src/permissions/usePermission.ts`, `src/data/seedData.ts` |
| 6 | State & store | `feat: add Redux store, auth slice, and clinic slice with selectors` | `src/app/store.ts`, `src/app/hooks.ts`, `src/features/auth/authSlice.ts`, `src/features/clinic/selectors.ts`, `src/features/clinic/clinicSlice.ts` |
| 7 | Styling & design system | `feat: add Tailwind v4 design tokens and reusable UI primitives` | `src/index.css`, `src/components/common/*.tsx`, `src/components/common/index.ts` |
| 8 | Layout & routing | `feat: add application shell, navigation, guards, and lazy router` | `src/auth/PermissionGuard.tsx`, `src/components/layout/*.tsx`, `src/app/router.tsx`, `src/App.tsx`, `src/main.tsx` |
| 9 | Public & auth pages | `feat: add public home page and role-based demo login` | `src/features/home/HomePage.tsx`, `src/features/auth/LoginPage.tsx` |
| 10 | Role dashboards | `feat: implement admin, doctor, and compounder dashboards` | `src/features/admin/AdminDashboard.tsx`, `src/features/doctor/DoctorDashboard.tsx`, `src/features/compounder/CompounderDashboard.tsx` |
| 11 | Patients & appointments | `feat: implement patient registry, detail chart, appointments, and queue` | `src/features/patients/PatientsPage.tsx`, `src/features/patients/PatientDetailPage.tsx`, `src/features/appointments/AppointmentsPage.tsx`, `src/features/queue/QueuePage.tsx` |
| 12 | Clinical & medication | `feat: implement consultations, prescriptions, and medication tracking` | `src/features/consultations/ConsultationsPage.tsx`, `src/features/prescriptions/PrescriptionsPage.tsx`, `src/features/medications/MedicationsPage.tsx` |
| 13 | Billing & inventory | `feat: implement billing ledger, refunds, and FEFO pharmacy inventory` | `src/features/billing/BillingPage.tsx`, `src/features/inventory/InventoryPage.tsx`, `src/features/followups/FollowUpsPage.tsx` |
| 14 | Patient portal | `feat: implement patient portal, detail pages, and refill watch` | `src/features/patientPortal/PatientPortalPage.tsx`, `src/features/patientPortal/PatientPortalDetailPage.tsx` |
| 15 | Notifications & reports | `feat: implement automation hub, WhatsApp simulator, and analytics` | `src/features/notifications/NotificationsPage.tsx`, `src/features/reports/ReportsPage.tsx` |
| 16 | Governance pages | `feat: implement staff RBAC, audit logs, and clinic settings` | `src/features/admin/StaffPage.tsx`, `src/features/audit/AuditLogsPage.tsx`, `src/features/admin/SettingsPage.tsx` |
| 17 | Tests | `test: add RBAC, medication, dispensing, and billing regression tests` | `src/__tests__/erpLogic.test.ts` |
| 18 | Documentation | `docs: add project overview, architecture, audit, and roadmap docs` | `README.md`, `AGENTS.md`, `docs/**` |
