# Technology Stack — Nexmool Clinic ERP

All versions below are verified directly from [package.json](../package.json).

## Runtime Dependencies

| Technology | Version Spec | Purpose | Where Used | Essential? |
| --- | --- | --- | --- | --- |
| `react` | `^19.0.0` | Core UI rendering | Entire `src/` tree | Essential |
| `react-dom` | `^19.0.0` | Browser DOM mounting | `src/main.tsx` | Essential |
| `@reduxjs/toolkit` | `^2.6.1` | Store, slices, Immer-backed reducers | `src/app/store.ts`, `authSlice.ts`, `clinicSlice.ts` | Essential |
| `react-redux` | `^9.2.0` | React bindings (`Provider`, hooks) | `src/main.tsx`, `src/app/hooks.ts` | Essential |
| `react-router-dom` | `^7.2.0` | Client-side routing & lazy route loading | `src/app/router.tsx`, `AppShell.tsx`, pages | Essential |
| `framer-motion` | `^12.4.10` | Route transitions, modals, mobile drawer | `src/main.tsx`, `AppShell.tsx`, `Modal.tsx`, `LoginPage.tsx`, `HomePage.tsx` | Optional (UX polish) |
| `lucide-react` | `^0.475.0` | UI icon library | All layout and feature components | Essential (UI) |
| `recharts` | `^2.15.1` | Charts & analytics visualization | `AdminDashboard.tsx`, `ReportsPage.tsx` | Essential (Analytics) |
| `date-fns` | `^4.1.0` | Calendar math, formatting, ISO parsing | `medicationMath.ts`, `selectors.ts`, `clinicSlice.ts`, `formatters.ts` | Essential |
| `zod` | `^3.24.2` | Schema validation dependency | Listed in `package.json` | Optional / check usage |
| `clsx` | `^2.1.1` | Conditional className joining | `src/utils/cn.ts` | Essential (UI) |
| `tailwind-merge` | `^3.0.2` | Conflict-free Tailwind class merging | `src/utils/cn.ts` (`extendTailwindMerge`) | Essential (UI) |

## Dev Dependencies

| Technology | Version Spec | Purpose | Where Used | Essential? |
| --- | --- | --- | --- | --- |
| `vite` | `^6.2.0` | Dev server & production bundler | `vite.config.ts`, `package.json` scripts | Essential |
| `@vitejs/plugin-react` | `^4.3.4` | React Fast Refresh & JSX transform | `vite.config.ts` | Essential |
| `tailwindcss` | `^4.0.9` | Utility-first CSS framework (v4) | `src/index.css` | Essential |
| `@tailwindcss/vite` | `^4.0.9` | Tailwind CSS v4 Vite integration | `vite.config.ts` | Essential |
| `typescript` | `^5.7.3` | Static type checking (`strict`) | `tsconfig*.json`, `npm run typecheck` | Essential |
| `vitest` | `^3.0.7` | Unit & regression test runner | `vite.config.ts`, `src/__tests__/erpLogic.test.ts` | Essential (QA) |
| `@types/node` | `^22.13.4` | Node path types in Vite config | `vite.config.ts` | Dev |
| `@types/react` | `^19.0.10` | React TypeScript definitions | Type checking | Dev |
| `@types/react-dom` | `^19.0.4` | React DOM TypeScript definitions | Type checking | Dev |

## External Browser Assets

- **Google Fonts** loaded via `<link>` in [index.html](../index.html):
  - `Plus Jakarta Sans` (weights 500, 600, 700, 800) for display/headings
  - `Inter` (weights 400, 500, 600, 700) for body/UI/captions

## Build & Tooling Absence Notes

- **No ESLint or Prettier** configured in `package.json`.
- **No backend runtime, ORM, or database client** installed.
- **No Playwright/Cypress** E2E framework installed.
