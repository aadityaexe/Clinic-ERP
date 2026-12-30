# Developer Setup — Nexmool Clinic ERP

All commands below are verified directly against [package.json](../package.json).

## 1. Prerequisites

- **Node.js** 18+ (LTS recommended)
- **npm** 9+ (bundled with Node.js)
- **Git** (on Windows, ensure `C:\Program Files\Git\cmd` is on `PATH` if running from PowerShell)

No database, Docker container, or backend server is required for this repository.

## 2. Installation

```bash
npm install
```

## 3. Environment Configuration

This project currently requires **no environment variables** and has no `.env` or `.env.example` file. All data is seeded locally from `src/data/seedData.ts`.

## 4. Development & Verification Commands

| Command | Underlying Script | Purpose |
| --- | --- | --- |
| `npm run dev` | `vite` | Start local development server with HMR |
| `npm run typecheck` | `tsc -b --noEmit` | Run strict TypeScript check (zero emit) |
| `npm test` | `vitest run` | Run all 19 unit & regression tests once |
| `npm run test:watch` | `vitest` | Run Vitest in interactive watch mode |
| `npm run build` | `tsc -b && vite build` | Type-check and build production bundle to `dist/` |
| `npm run preview` | `vite preview` | Serve `dist/` locally to verify production build |

> **Note:** No `lint` (ESLint) or `format` (Prettier) script is currently configured in `package.json`.

## 5. Logging In Locally

1. Start the app with `npm run dev`.
2. Open the printed URL (default `http://localhost:5173`).
3. Click **Open Demo** to go to `/login`.
4. Choose any persona (`Clinic Admin`, `Doctor`, `Compounder / Reception`, or `Patient`).
5. Switch roles anytime using the **Demo Role** panel at the bottom of the sidebar, or click **Reset** to restore seed data.
