# Future Roadmap — Nexmool Clinic ERP

> **Note:** Everything listed below is **planned/proposed future work**, not implemented in the current repository.

## Phase 1 — Code Quality & Resilience (Frontend)
- Add global React `ErrorBoundary` around `<RouterProvider>` in `src/App.tsx`.
- Add ESLint + Prettier configuration and `lint` script in `package.json`.
- Add component tests (React Testing Library + jsdom) and Playwright E2E smoke tests.
- Split `clinicSlice.ts` (1,496 lines) into domain slices or API-backed RTK Query endpoints.
- Configure `build.rollupOptions.output.manualChunks` to clear Vite's >500 kB chunk warning.

## Phase 2 — Backend & Real Persistence
- Build authenticated backend API (Node/Express/Fastify/tRPC or equivalent).
- Model schema in **PostgreSQL** with migrations, foreign keys, indexes, and transactional dispensing.
- Move all 42 `resource:action:scope` RBAC checks and patient ownership enforcement to server middleware.
- Replace in-memory `auditLogs` with an append-only database audit table.

## Phase 3 — External Integrations
- Integrate encrypted S3-compatible object storage for real PDF/imaging uploads with signed URLs.
- Connect verified WhatsApp Business API / SMS gateway with job queue and deterministic reminder idempotency keys (`createReminderKey`).
- Integrate payment gateway (Razorpay/Stripe) with signed server webhooks.

## Phase 4 — Compliance & Production Operations
- Add HttpOnly secure cookies, MFA, session timeout, and password rotation.
- Configure monitoring (Sentry), structured logs, uptime checks, automated daily DB backups, and disaster recovery drills.
- Complete healthcare privacy & legal compliance review prior to onboarding real clinics.
