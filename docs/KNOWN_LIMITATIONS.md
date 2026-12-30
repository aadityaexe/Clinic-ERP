# Known Limitations — Nexmool Clinic ERP

Every limitation below is verified against the current repository:

1. **Frontend-only / no persistence:** Zero backend API, zero database, zero localStorage/sessionStorage persistence. Refreshing the browser resets all changes to `src/data/seedData.ts`.
2. **Client-side auth & RBAC only:** One-click demo role login (`loginByRole`) with no password, OAuth, MFA, or server-side authorization boundary.
3. **Simulated notifications:** All notifications and WhatsApp previews carry `simulated: true` and are never delivered externally.
4. **Simulated payments:** `recordPayment` creates local payment records without a payment gateway or webhook verification.
5. **No real file uploads:** `PatientDocument` stores metadata only; no binary upload, virus scan, or object storage exists.
6. **In-memory audit trail:** `auditLogs` can be cleared on refresh and are not tamper-proof.
7. **No global React ErrorBoundary:** Uncaught rendering errors in a route component are not caught by a fallback boundary.
8. **No ESLint/Prettier or E2E suite:** Only `tsc -b --noEmit` and Vitest (`19` unit/regression tests in Node environment) are configured.
9. **Client clock dependency:** Expiry checks, follow-up aging, and future-dose guards use the browser's local date when no explicit reference date is supplied.
10. **No `super_admin` login card:** The `super_admin` role is defined in `ROLE_CONFIG`, while `LoginPage.tsx` exposes cards for `admin`, `doctor`, `compounder`, and `patient`.
11. **Single large slice:** `src/features/clinic/clinicSlice.ts` is 1,496 lines; future scaling will benefit from splitting by domain slice or RTK Query.
12. **Static `REVENUE_CHART_DATA`:** The weekly revenue chart in `AdminDashboard.tsx` uses a seed array rather than live invoice date aggregation.
