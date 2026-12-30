# User Roles and Permissions — Nexmool Clinic ERP

Source of truth: [src/permissions/permissions.ts](../src/permissions/permissions.ts) and [src/permissions/usePermission.ts](../src/permissions/usePermission.ts).

> **Security Boundary Notice:** All RBAC checks currently execute in the **frontend browser** (route guards, UI visibility, and Redux reducers). Frontend authorization is **not** a real security boundary — a production deployment **must** re-enforce every permission and ownership check on a trusted backend API.

---

## 1. Roles

| Role Key | Display Label | Default Route | Description |
| --- | --- | --- | --- |
| `super_admin` | Super Admin | `/admin` | Technical deployment administrator with platform-wide access |
| `admin` | Clinic Admin | `/admin` | Operational visibility, staff & role management, financials, refunds, and audit logs |
| `doctor` | Doctor | `/doctor` | Clinical care, EMR, diagnosis, prescriptions, revisions, and medication monitoring |
| `compounder` | Compounder / Reception | `/compounder` | Registration, appointments, queue check-in, billing, dispensing & inventory (no EMR/Rx edits) |
| `patient` | Patient | `/portal` | Self-service portal for own records, prescriptions, dose reminders, and bills |

---

## 2. Complete Permission Matrix (42 Permissions)

| Permission (`resource:action:scope`) | `super_admin` | `admin` | `doctor` | `compounder` | `patient` |
| --- | :---: | :---: | :---: | :---: | :---: |
| `dashboard:admin:clinic` | Yes | Yes | — | — | — |
| `dashboard:read:clinic` | Yes | Yes | Yes | Yes | — |
| `dashboard:read:own` | — | — | — | — | Yes |
| `patients:read:clinic` | Yes | Yes | Yes | Yes | — |
| `patients:read:own` | — | — | — | — | Yes |
| `patients:write:clinic` | Yes | Yes | Yes | Yes | — |
| `patients:update:own` | — | — | — | — | Yes |
| `appointments:read:clinic` | Yes | Yes | Yes | Yes | — |
| `appointments:read:own` | — | — | — | — | Yes |
| `appointments:write:clinic` | Yes | Yes | Yes | Yes | — |
| `appointments:request:own` | — | — | — | — | Yes |
| `queue:read:clinic` | Yes | Yes | Yes | Yes | — |
| `queue:write:clinic` | Yes | Yes | Yes | Yes | — |
| `consultations:read:clinic` | Yes | Yes | Yes | — | — |
| `consultations:write:clinic` | — | — | Yes | — | — |
| `prescriptions:read:clinic` | Yes | Yes | Yes | Yes | — |
| `prescriptions:read:own` | — | — | — | — | Yes |
| `prescriptions:write:clinic` | — | — | Yes | — | — |
| `prescriptions:dispense:clinic` | — | — | — | Yes | — |
| `medications:read:clinic` | Yes | Yes | Yes | — | — |
| `medications:read:own` | — | — | — | — | Yes |
| `medications:write:own` | — | — | — | — | Yes |
| `medications:report:own` | — | — | — | — | Yes |
| `medications:review:clinic` | — | Yes | Yes | — | — |
| `billing:read:clinic` | Yes | Yes | — | Yes | — |
| `billing:read:own` | — | — | — | — | Yes |
| `billing:write:clinic` | — | Yes | — | Yes | — |
| `billing:refund:clinic` | — | Yes | — | — | — |
| `payments:intent:own` | — | — | — | — | Yes |
| `inventory:read:clinic` | Yes | Yes | — | Yes | — |
| `inventory:write:clinic` | Yes | Yes | — | Yes | — |
| `followups:read:clinic` | Yes | Yes | Yes | Yes | — |
| `followups:read:own` | — | — | — | — | Yes |
| `followups:write:clinic` | — | Yes | Yes | Yes | — |
| `followups:request:own` | — | — | — | — | Yes |
| `notifications:read:own` | Yes | Yes | Yes | Yes | Yes |
| `notifications:send:clinic` | Yes | Yes | — | Yes | — |
| `reports:read:clinic` | Yes | Yes | Yes | — | — |
| `staff:read:clinic` | Yes | Yes | — | — | — |
| `staff:write:clinic` | Yes | Yes | — | — | — |
| `audit:read:clinic` | Yes | Yes | — | — | — |
| `settings:read:clinic` | Yes | Yes | — | — | — |
| `settings:write:clinic` | Yes | Yes | — | — | — |

---

## 3. Three Enforcement Layers

1. **Route Layer (`src/auth/PermissionGuard.tsx`):**
   - `ProtectedRoute` redirects unauthenticated users to `/login` and blocks deactivated accounts immediately by checking `clinic.staff`.
   - `PermissionGuard` renders an **Access Restricted** screen showing the missing permission string when `hasPermission(user.role, permission)` is `false`.
2. **UI Layer (`src/permissions/usePermission.ts` & `src/components/layout/navigation.tsx`):**
   - Sidebar navigation filters `NAV_ITEMS` by `roles` and `permission`.
   - Feature pages gate buttons/tabs with `can('resource:action:scope')`.
3. **Reducer Layer (`src/features/clinic/clinicSlice.ts`):**
   - Mutations validate `hasPermission(actor.role, permission)` and patient ownership (`actor.patientId === targetPatientId`).
   - Unauthorized attempts abort cleanly, set `state.lastError`, and prepend an `RBAC_DENIED` entry to `auditLogs`.
