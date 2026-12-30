# Folder Structure — Nexmool Clinic ERP

Total inspected source files in `src/`: **56** (`39` `.tsx`, `16` `.ts`, `1` `.css`).

```text
Clinic ERP/
├── index.html                        # HTML shell, Google Fonts (Plus Jakarta Sans, Inter)
├── package.json                      # Dependencies & npm scripts
├── tsconfig.json                     # TypeScript project references root
├── tsconfig.app.json                 # Strict app TS config
├── tsconfig.node.json                # Node/Vite TS config
├── vite.config.ts                    # Vite + Tailwind v4 plugin + Vitest config + '@' alias
├── vercel.json                       # SPA fallback rewrite to /index.html
├── AGENTS.md                         # Engineering rules & architecture constraints
├── README.md                         # Repository landing guide
├── public/
│   └── favicon.svg                   # Brand favicon
├── docs/                             # Documentation suite (see docs/INDEX.md)
└── src/
    ├── main.tsx                      # React bootstrap, Redux Provider, MotionConfig
    ├── App.tsx                       # RouterProvider entry
    ├── index.css                     # Tailwind v4 @theme, :root tokens, glass/ambient/print CSS
    ├── vite-env.d.ts                 # Vite client types
    ├── __tests__/
    │   └── erpLogic.test.ts          # 19 Vitest unit & regression tests
    ├── app/
    │   ├── hooks.ts                  # Typed useAppDispatch & useAppSelector
    │   ├── router.tsx                # Route table, lazy imports, RootLayout scroll-to-top
    │   └── store.ts                  # configureStore({ auth, clinic })
    ├── auth/
    │   └── PermissionGuard.tsx       # ProtectedRoute & PermissionGuard components
    ├── permissions/
    │   ├── permissions.ts            # Permission union (42), ROLE_CONFIG (5 roles), helpers
    │   └── usePermission.ts          # usePermission() hook returning { user, actor, can, canAny }
    ├── types/
    │   └── domain.ts                 # All TypeScript domain interfaces (353 lines)
    ├── data/
    │   └── seedData.ts               # Fictional dataset centered on Rahul Sharma journey
    ├── utils/
    │   ├── cn.ts                     # clsx + extendTailwindMerge (4-tier typography safe)
    │   ├── formatters.ts             # Currency, date/time, age, initials, ID helpers
    │   ├── invoiceMath.ts            # calculateInvoiceTotals & getInvoiceLedgerSummary
    │   └── medicationMath.ts         # Dose occurrence, quantity, refill & adherence math
    ├── components/
    │   ├── common/                   # Reusable design-system primitives (10 files)
    │   │   ├── Badge.tsx
    │   │   ├── BrandLogo.tsx
    │   │   ├── Button.tsx
    │   │   ├── Card.tsx
    │   │   ├── EmptyState.tsx
    │   │   ├── Input.tsx             # Input, Textarea, Select, SearchField
    │   │   ├── MetricCard.tsx
    │   │   ├── Modal.tsx
    │   │   ├── Tabs.tsx
    │   │   └── index.ts              # Barrel export
    │   └── layout/                   # Application shell & chrome (4 files)
    │       ├── AppShell.tsx          # Sidebar, glass topbar, global search, notification popover
    │       ├── NotFoundPage.tsx      # 404 fallback
    │       ├── PageHeader.tsx        # Eyebrow, Display title, description, actions slot
    │       └── navigation.tsx        # NAV_ITEMS grouped by Workspace/Clinical/Operations/Governance
    └── features/                     # Domain feature modules (26 files across 19 folders)
        ├── admin/                    # AdminDashboard.tsx, StaffPage.tsx, SettingsPage.tsx
        ├── appointments/             # AppointmentsPage.tsx
        ├── audit/                    # AuditLogsPage.tsx
        ├── auth/                     # authSlice.ts, LoginPage.tsx
        ├── billing/                  # BillingPage.tsx
        ├── clinic/                   # clinicSlice.ts (1,496 lines), selectors.ts (120 lines)
        ├── compounder/               # CompounderDashboard.tsx
        ├── consultations/            # ConsultationsPage.tsx
        ├── doctor/                   # DoctorDashboard.tsx
        ├── followups/                # FollowUpsPage.tsx
        ├── home/                     # HomePage.tsx (public marketing/demo landing page)
        ├── inventory/                # InventoryPage.tsx
        ├── medications/              # MedicationsPage.tsx
        ├── notifications/            # NotificationsPage.tsx
        ├── patientPortal/            # PatientPortalPage.tsx, PatientPortalDetailPage.tsx
        ├── patients/                 # PatientsPage.tsx, PatientDetailPage.tsx
        ├── prescriptions/            # PrescriptionsPage.tsx
        ├── queue/                    # QueuePage.tsx
        └── reports/                  # ReportsPage.tsx
```

## Where to Add New Functionality

| Task | Where to Add |
| --- | --- |
| New domain entity or field | `src/types/domain.ts`, then `src/data/seedData.ts` |
| New state mutation / guard | `src/features/clinic/clinicSlice.ts` + export action |
| New derived read logic | `src/features/clinic/selectors.ts` |
| New permission string | `src/permissions/permissions.ts` (`Permission` + `ROLE_CONFIG`) |
| New UI primitive | `src/components/common/` + export in `index.ts` |
| New route / page | `src/features/<domain>/`, lazy-import in `src/app/router.tsx`, add link to `src/components/layout/navigation.tsx` |
| New business-logic test | `src/__tests__/erpLogic.test.ts` (or sibling `*.test.ts`) |
