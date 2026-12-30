# RBAC Architecture

## Permission Format

Every permission uses the `resource:action:scope` convention in `src/permissions/permissions.ts`:

- `clinic` scope: clinic-wide operational records
- `own` scope: strictly restricted to the authenticated user's own patient record

## Key Enforcement Layers

1. **Navigation filtering (`AppShell.tsx`)** — Sidebar items render only when the active role holds the required permission.
2. **Route guards (`PermissionGuard.tsx`)** — Unauthorized route visits display a structured Access Restricted screen.
3. **Action-level guards (`usePermission().can(...)`)** — Mutating controls hide or disable without permission.
4. **Reducer-level guards (`clinicSlice.ts`)** — Unauthorized attempts to create consultations or revise prescriptions are rejected and logged as `RBAC_DENIED` audit events.

> For production backend deployment, every rule mirrored here **must** be enforced server-side with authenticated sessions and database-level tenant isolation.
