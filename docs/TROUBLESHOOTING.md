# Troubleshooting — Nexmool Clinic ERP

Verified fixes for common issues encountered in this repository.

## 1. Narrow 1-Word-Per-Line Text Columns (`max-w-xl` / `max-w-md`)
- **Cause:** Defining custom `--spacing-xl: 32px` or `--spacing-md: 16px` inside Tailwind v4 `@theme` overrides Tailwind's `max-w-xl`, `max-w-md`, and `max-w-2xl` container utilities.
- **Fix:** Keep custom 8-point grid variables in `:root` as `--space-xs`..`--space-4xl` in [src/index.css](../src/index.css) (already fixed in commit `31c86b8`).

## 2. Invisible Button Text (`text-white` Stripped by `cn()`)
- **Cause:** Plain `tailwind-merge` does not recognize custom typography utilities (`text-display`, `text-heading`, `text-body`, `text-caption`) as `font-size`, so it treats them as color classes and removes `text-white`.
- **Fix:** Use `extendTailwindMerge` in [src/utils/cn.ts](../src/utils/cn.ts) registering `['display', 'heading', 'body', 'caption']` under `font-size` (already fixed in commit `31c86b8`).

## 3. Page Opens Mid-Scroll After Route Navigation
- **Cause:** Browser scroll restoration plus `scroll-behavior: smooth` on `html`.
- **Fix:** `RootLayout` in [src/app/router.tsx](../src/app/router.tsx) sets `window.history.scrollRestoration = 'manual'` and calls `window.scrollTo({ top: 0, left: 0, behavior: 'instant' })` on `pathname` changes (already fixed in commit `74fa417`).

## 4. `git` Not Found in PowerShell
- **Cause:** Git binary directory is not on the shell `PATH`.
- **Fix:** Run `& "C:\Program Files\Git\cmd\git.exe" <args>` or add `C:\Program Files\Git\cmd` to your Windows `PATH`.

## 5. Changes Disappear After Refresh
- **Cause:** Expected behavior — all state is in-memory Redux Toolkit state initialized from `src/data/seedData.ts`.

## 6. Vite Chunk Size Warning (>500 kB)
- **Cause:** `AreaChart` (`406 kB`) and `index` (`667 kB`) chunks are large after minification.
- **Fix:** Informational warning only; build succeeds. Can be reduced later using `build.rollupOptions.output.manualChunks`.
