# Security and Reliability Analysis — Nexmool Clinic ERP

> **Important:** This is an honest, code-grounded assessment of the **frontend-only demo repository**. Protected routes and Redux guards are **not** a production security boundary.

---

## 1. Security Findings Table

| Finding | Severity | Evidence | Impact | Recommended Fix |
| --- | --- | --- | --- | --- |
| **No backend authentication or authorization** | Critical (for production) | `src/features/auth/authSlice.ts`, `src/permissions/permissions.ts` | Any user with browser DevTools can switch roles or inspect all seeded data | Move auth, session cookies, and RBAC enforcement to a trusted server API |
| **No password / MFA / session expiry** | Critical (for production) | `LoginPage.tsx` uses one-click `loginByRole` | Zero identity verification | Implement OAuth2/OIDC or salted password auth + HttpOnly cookies + MFA |
| **In-memory audit logs** | High (for production) | `clinicSlice.ts` stores `auditLogs` in Redux array | Logs vanish on reload and can be altered client-side | Persist to append-only server audit table with DB-level immutability |
| **No global React ErrorBoundary** | Medium | `src/main.tsx` and `src/App.tsx` lack an ErrorBoundary | Any uncaught render error can unmount the entire SPA | Wrap `<RouterProvider>` in an ErrorBoundary with friendly recovery UI |
| **No ESLint / security linting script** | Low | `package.json` has no `lint` script | Static code hygiene issues aren't caught automatically | Add ESLint + TypeScript ESLint + React Hooks rules |
| **Demo seed data bundled in client JS** | Info (expected in demo) | `src/data/seedData.ts` | Safe only because all records are fictional | Never place real patient PHI/PII in frontend seed files |
| **Simulated notifications & payments** | Info (expected in demo) | `simulated: true` in `NotificationItem`, demo payment refs | Must not be mistaken for real gateway confirmations | Replace with verified server webhooks & approved WhatsApp/SMS APIs |
| **Client-side file upload metadata only** | Info (expected in demo) | `PatientDocument` has no binary upload/virus scan | Real file uploads will require strict MIME/size validation & scanning | Store uploads in encrypted object storage with signed URLs |

---

## 2. Positive Controls Already Verified in Code

- **Reducer-level RBAC + ownership guards:** Unauthorized actions and cross-patient edits inside `clinicSlice.ts` fail closed and log `RBAC_DENIED` (tested in `erpLogic.test.ts`).
- **Deactivated account lock:** `ProtectedRoute` checks live `clinic.staff` state so disabling a staff member immediately blocks route access.
- **No `dangerouslySetInnerHTML`:** Standard React escaping applies across all rendered text.
- **No secrets or `.env` credentials** committed in the repository.
- **Fail-closed Patient Portal:** Missing `user.patientId` never falls back to another patient.
- **FEFO & billing guards:** Expired batch dispensing, duplicate batch numbers, future-dose early confirmation, overpayment, and invalid refunds are all rejected.

---

## 3. Reliability Risks

1. **No persistence:** Browser refresh loses all created patients, appointments, EMR notes, prescriptions, payments, and audit logs.
2. **Client clock dependency:** Expiry checks (`isBatchExpired`), follow-up aging (`getDerivedFollowUpStatus`), and future-dose checks (`isFutureDoseDate`) rely on the user's local system date when no `referenceDate` is passed.
3. **Chunk size warning:** `AreaChart` (`406 kB`) and `index` (`667 kB`) exceed Vite's default 500 kB minified chunk warning threshold.
