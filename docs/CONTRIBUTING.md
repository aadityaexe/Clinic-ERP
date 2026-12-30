# Contributing Guide — Nexmool Clinic ERP

## 1. Before You Change Code

1. Read [AGENTS.md](../AGENTS.md) and [docs/ARCHITECTURE.md](./ARCHITECTURE.md).
2. Run baseline checks:
   ```bash
   npm run typecheck && npm test
   ```

## 2. Engineering Rules (Must Follow)

- **TypeScript strict mode:** `npm run typecheck` must pass with zero errors.
- **RBAC (`resource:action:scope`):**
  - Define new permissions in `src/permissions/permissions.ts`.
  - Protect routes with `PermissionGuard`, UI controls with `can()`, and state mutations inside `clinicSlice.ts` (recording `RBAC_DENIED` when blocked).
  - Never allow `compounder` or `patient` roles to modify doctor-authorized prescriptions or signed consultations.
- **Medication & Inventory Safety:**
  - Keep course duration, expected supply depletion, actual remaining units (`null` when unconfirmed), and adherence separate (`src/utils/medicationMath.ts`).
  - Never auto-renew prescriptions or assume consumption from reminder delivery.
  - Deduct batch quantities **only** inside `dispensePrescription` using non-expired batches.
- **Design System ([DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md)):**
  - Follow the 8-point grid (`--space-*` tokens in `:root`, never `--spacing-*` in `@theme`).
  - Use **only** the four semantic typography classes: `text-display`, `text-heading`, `text-body`, `text-caption`.
  - Always compose classes with `cn()` from `src/utils/cn.ts`.
  - Apply glass effects selectively; keep dense clinical tables and forms solid and readable.
- **No real patient data:** Only add fictional data to `src/data/seedData.ts`.

## 3. Adding a New Feature

1. Add TypeScript types in `src/types/domain.ts`.
2. Add reducer/action + guard + audit log in `src/features/clinic/clinicSlice.ts`.
3. Add unit tests in `src/__tests__/erpLogic.test.ts`.
4. Create the UI under `src/features/<module>/` reusing `src/components/common/`.
5. Lazy-load the route in `src/app/router.tsx` and register it in `src/components/layout/navigation.tsx`.

## 4. Pull Request Verification Checklist

- [ ] `npm run typecheck` passes (0 errors)
- [ ] `npm test` passes (all tests green)
- [ ] `npm run build` succeeds
- [ ] New permissions enforced at route, UI, and reducer layers
- [ ] Related docs updated if architecture, workflows, or tokens changed
