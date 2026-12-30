# Responsive Design Audit & Implementation Log — Nexmool Clinic ERP

**Date:** 31 December 2026  
**Target Viewports:** `1920×1080`, `1440×900`, `1280×800`, `1024×768`, `768×1024`, `430×932`, `390×844`, `360×800`, `320×740`.

## Identified Issues & Fixes

| # | Area / File | Issue | Priority | Fix Implemented |
| --- | --- | --- | --- | --- |
| R1 | `AppShell.tsx` | Notification popover `w-80` risks overflowing at `320px–360px`. | P1 | Constrained to `w-[calc(100vw-2rem)] sm:w-96 max-w-[384px]`. |
| R2 | `AppShell.tsx` | Global search (`w-72`) competes with breadcrumbs at `768px`. | P1 | Switched to `hidden lg:block w-56 xl:w-72`. |
| R3 | `AppShell.tsx` | Root layout lacked `overflow-x-hidden` guard. | P2 | Added `overflow-x-hidden` to root flex shell and comfortable `h-10 w-10` mobile menu button. |
| R4 | `Modal.tsx` | `max-h-[90vh]` can clip behind mobile browser bars / keyboards. | P1 | Upgraded to `max-h-[92dvh]`, `rounded-2xl sm:rounded-3xl`, tighter outer padding `p-2.5 sm:p-6`. |
| R5 | `Tabs.tsx` | Multi-tab strips can wrap noisily on `320px–390px`. | P2 | Added `max-w-full overflow-x-auto no-scrollbar` smooth horizontal tab rail on mobile. |
| R6 | `PatientsPage.tsx` | Status filter pills lacked `flex-wrap`; table required horizontal scroll on phones. | P1 | Wrapped status pills + added dedicated **mobile record cards** (`md:hidden`) alongside desktop table (`hidden md:block`). |
| R7 | `BillingPage.tsx` | Invoice table required sideways scroll on mobile to reach Pay / Refund buttons. | P1 | Added dedicated **mobile invoice cards** (`md:hidden`) alongside desktop table (`hidden md:block`). |
| R8 | `InventoryPage.tsx` | Stock table required sideways scroll on mobile to reach Restock actions. | P1 | Added dedicated **mobile medicine cards** (`md:hidden`) alongside desktop table (`hidden md:block`). |
| R9 | `PatientPortalPage.tsx` | Nested 2-col medication cards inside 8-col container are cramped at `1024px`. | P2 | Changed grid to `grid-cols-1 xl:grid-cols-2`. |
| R10 | `ConsultationsPage.tsx` & `PatientDetailPage.tsx` | 5-col vitals grid is tight on `768px` tablet portrait. | P2 | Changed to `grid-cols-2 sm:grid-cols-3 lg:grid-cols-5`. |

## Verification Note

No Playwright / browser automation runner is installed in this workspace, so verification is performed via static breakpoint inspection, `npm run typecheck`, `npm test`, and `npm run build`. Rendered multi-viewport screenshots should be checked manually in DevTools.
