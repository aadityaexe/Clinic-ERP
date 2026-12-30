# Architecture — Nexmool Clinic ERP

## 1. High-Level Architecture

Nexmool Clinic ERP is a **single-page React application (SPA)** with zero backend services. All state, authorization checks, business invariants, and audit logging execute client-side inside Redux Toolkit.

```mermaid
flowchart TB
    Browser["Browser (React 19 SPA)"]

    subgraph Entry["Bootstrap (src/main.tsx)"]
        Strict["StrictMode"]
        ReduxProvider["Redux Provider (store)"]
        Motion["MotionConfig (reducedMotion='user')"]
        App["App (RouterProvider)"]
    end

    subgraph Routing["Routing & Access (src/app/router.tsx)"]
        Root["RootLayout (Scroll-to-Top)"]
        Public["Public Routes (/, /login)"]
        Protected["ProtectedRoute (auth + active check)"]
        Perm["PermissionGuard (hasPermission)"]
    end

    subgraph Layout["Shell & Shared UI"]
        Shell["AppShell (Sidebar, Glass Header, Search, Popovers)"]
        Common["Shared Primitives (Card, Button, Badge, Input, Modal, Tabs)"]
    end

    subgraph Features["20 Lazy-Loaded Feature Modules"]
        Dash["Admin / Doctor / Compounder / Patient Portal"]
        Clin["Patients, Appointments, Queue, Consultations, Rx, Medications"]
        Ops["Billing, Inventory, Follow-ups, Notifications"]
        Gov["Reports, Staff, Audit Logs, Settings"]
    end

    subgraph Store["Redux Toolkit Store (src/app/store.ts)"]
        AuthSlice["authSlice (currentUser, sessionActive)"]
        ClinicSlice["clinicSlice (26 reducers + RBAC + Audit)"]
        Selectors["selectors.ts (pure derived helpers)"]
        Utils["medicationMath.ts / invoiceMath.ts / formatters.ts"]
        Seed["seedData.ts (Fictional Initial State)"]
    end

    Browser --> Strict --> ReduxProvider --> Motion --> App
    App --> Root
    Root --> Public
    Root --> Protected --> Perm --> Shell --> Features
    Features --> Common
    Features -->|dispatch| AuthSlice
    Features -->|dispatch| ClinicSlice
    Features -->|select| Selectors
    ClinicSlice --> Utils
    Seed --> AuthSlice
    Seed --> ClinicSlice
```

---

## 2. Application Entry Points & Bootstrap Sequence

1. **`index.html`** — Loads Google Fonts (`Plus Jakarta Sans` + `Inter`), sets `<title>`, and mounts `<div id="root">`.
2. **`src/main.tsx`** — Wraps `<App />` in:
   - `<StrictMode>`
   - `<Provider store={store}>` (`src/app/store.ts`)
   - `<MotionConfig reducedMotion="user">` (Framer Motion honors OS reduced-motion setting)
   - Imports global Tailwind v4 stylesheet `src/index.css`
3. **`src/App.tsx`** — Renders `<RouterProvider router={router} />`.
4. **`src/app/router.tsx`** — Uses `createBrowserRouter` with:
   - `RootLayout` component enforcing `window.history.scrollRestoration = 'manual'` and instant scroll-to-top (`behavior: 'instant'`) on every `pathname` change (while preserving `#hash` anchor scrolling).
   - `React.lazy` + `Suspense` code splitting for all 20 authenticated feature routes.
   - Public routes: `/` (`HomePage`) and `/login` (`LoginPage`).
   - Protected routes nested inside `<ProtectedRoute><AppShell /></ProtectedRoute>`.
   - Catch-all `*` routes rendering `NotFoundPage`.

---

## 3. State Ownership & Data Flow

| Slice | File | Owns | Persistence |
| --- | --- | --- | --- |
| `auth` | `src/features/auth/authSlice.ts` | `currentUser`, `sessionActive`, `sessionStartedAt`, `loginError` | In-memory only (resets on reload) |
| `clinic` | `src/features/clinic/clinicSlice.ts` | `settings`, `staff`, `patients`, `appointments`, `queue`, `consultations`, `prescriptions`, `fulfillmentLedger`, `medicationSchedules`, `invoices`, `inventory`, `suppliers`, `stockMovements`, `followUps`, `notifications`, `auditLogs`, `lastError` | In-memory only (resets on reload or `resetDemoData`) |

**Unidirectional Data Flow:**
1. Component reads state via `useAppSelector` (`src/app/hooks.ts`) and pure helpers in `src/features/clinic/selectors.ts`.
2. Component checks UI action visibility with `can(permission)` (`src/permissions/usePermission.ts`).
3. Component dispatches a typed action passing `actor` metadata (`{ id, name, role, patientId? }`).
4. `clinicSlice` reducer verifies permission + ownership + domain invariants.
5. On failure: leaves state unchanged, sets `state.lastError` (shown in `AppShell` alert banner), and records `RBAC_DENIED` where applicable.
6. On success: mutates draft state cleanly (Immer), clears `lastError`, and appends an `AuditLog` entry.

---

## 4. Notable Architectural Decisions & Trade-offs

| Decision | Benefit | Trade-off |
| --- | --- | --- |
| In-memory Redux Toolkit store | Zero setup, instant cross-role updates during demo | All edits vanish on full browser refresh |
| Reducer-level RBAC + audit logging | Prevents UI-only bypass bugs inside the demo | Still **not** a server security boundary |
| Pure math utilities (`medicationMath`, `invoiceMath`) | Deterministic, unit-tested calculations reused across slices & UI | No DB constraints yet |
| Lazy-loaded route chunks | Fast initial load; isolated feature bundles | `AreaChart` (`406 kB`) and `index` (`667 kB`) chunks trigger Vite's >500 kB warning |
| No global React ErrorBoundary | Minimal boilerplate | Uncaught runtime render errors would unmount the app (documented in [SECURITY_AND_RELIABILITY.md](./SECURITY_AND_RELIABILITY.md)) |
| Custom `:root` `--space-*` tokens | Prevents Tailwind v4 `@theme --spacing-*` from overriding `max-w-*` utilities | Developers use standard Tailwind classes aligned to 8-pt grid |
