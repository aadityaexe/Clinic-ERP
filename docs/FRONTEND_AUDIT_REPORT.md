# Nexmool Clinic ERP — Frontend Audit Report

Audit date: 30 December 2026. Scope: analysis only; fictional frontend demo. Source, configuration, dependencies and existing build output were not changed. This report is the requested deliverable.

## 1. Executive Summary

**Overall frontend health: 43/100 against readiness for a real small-clinic client.** The application is a coherent, interactive demonstration, not a production clinic system. Its strongest foundations are strict TypeScript, shared UI primitives, a centralized permission vocabulary, connected Redux records, and explicit simulation labels. Its most serious weaknesses are incomplete authorization enforcement, unsafe clinical defaults, non-transactional dispensing, incomplete medication scheduling, and inconsistent financial calculations.

**61 findings: 43 existing implementation/tooling issues (F01–F43) and 18 missing capability groups (G01–G18).** Feature gaps are counted once per group, not once per field or screen. Repeated references elsewhere in this report are not additional findings. There are **zero confirmed P0 incidents in the fictional, local demo scope**. This is not clearance to deploy: several P1 findings are release blockers. Separately, npm reports **two critical-severity affected package entries**, one high and one moderate; package severity is not evidence of an exploitable production application vulnerability.

The score is an engineering judgment, not a Lighthouse result or certification:

| Dimension | Score | Weight | Basis |
|---|---:|---:|---|
| Functional integrity | 45 | 25% | Many local actions work; important state invariants fail |
| Authorization and data isolation | 25 | 20% | Route guards exist; shared views and most reducers bypass narrower permissions |
| Architecture and maintainability | 60 | 15% | Useful feature folders and types; broad selectors and large components |
| UI usability and accessibility | 55 | 15% | Consistent tokens; contrast, focus and keyboard problems; visual rendering unverified |
| Performance | 55 | 10% | Build succeeds; all routes in one large bundle |
| Verification and tooling | 35 | 10% | Ten passing logic tests; no component/E2E coverage or CI workflow found |
| Production integration | 10 | 5% | Intentionally absent API, identity and persistence |

Weighted result: 43/100. The production-integration deduction reflects the requested client-readiness assessment, not a breach of the original frontend-only delivery scope.

Verification performed:

| Check | Result |
|---|---|
| Source coverage | All 50 files under `src` read, including the declaration file; all 21 page/dashboard components, router, shared UI, seeds, reducers, types, utilities, tests and project configuration inspected |
| `npm run typecheck` | Passed, zero errors |
| `npm test` | Passed: 10 tests in one file, Vitest 3.2.7 |
| Production compilation | Typecheck plus `npm exec -- vite build --outDir node_modules/.tmp/frontend-audit-build` passed; existing `dist` preserved |
| Build measurement | JS 1,228.96 kB / 349.16 kB gzip; CSS 58.95 kB / 9.90 kB gzip; Vite large-chunk warning |
| Extra unused-symbol check | `tsc -p tsconfig.app.json --noEmit --noUnusedLocals --noUnusedParameters` reports unused React import at `src/app/router.tsx:1`; this is additional checking, not a failure of configured typecheck |
| Reducer experiments | Ten isolated, in-memory probes reproduced state defects; no application data or test files changed |
| Dependency registry | `npm audit --json` and `npm outdated --json --fetch-retries=0 --fetch-timeout=15000` completed; no install/update/fix performed |
| Import graph | Static import/re-export graph: no runtime cycle found; no orphan runtime source file found |
| Browser/visual coverage | No browser automation tool or installed Playwright runner available; no rendered interaction, screenshot, print, screen-reader or viewport pass claimed |
| Reference image | Attachment directory contained only the pasted request. Reference-image compliance cannot be verified |

Initial sandbox runs of Vitest and npm registry checks failed due to filesystem/network access. Authorized reruns succeeded; these initial failures are environmental, not product defects. Build artifacts and normal TypeScript caches were generated under `node_modules/.tmp`. Environment: Node 24.11.1, npm 11.6.2. No backend was present or examined.

## 2. Project Overview

The entry point is `src/main.tsx:9`: StrictMode → Redux Provider → MotionConfig with `reducedMotion="user"` → RouterProvider. `src/app/store.ts:5` registers two slices: `auth` and `clinic`. The latter initializes all clinic entities from `src/data/seedData.ts`; mutations are synchronous and session-local. Reloading recreates the fixtures and logs the user out. There is no Axios, fetch service, RTK Query API, async thunk, authentication endpoint, persistence layer, upload service or external messaging/payment integration.

The actual stack is React 19, React Router 7, Redux Toolkit 2, TypeScript 5.9, Vite 6, Tailwind 4 through the Vite plugin, Framer Motion 12, Lucide, Recharts, date-fns and Zod. Exact lockfile versions and upgrade observations are in section 12. A standalone Tailwind config is unnecessary here: tokens live in the CSS `@theme` block.

Five roles exist: admin, doctor, compounder, patient and super_admin. Four appear in the login and role switcher. A super-admin fixture and permissions exist, but no normal login selector exposes that role. The second doctor is likewise seeded but `loginByRole` selects the first matching doctor.

The fixture set contains six patients, six accounts, seven appointments, four queue entries, three consultations, two prescriptions, three medication schedules, four invoices, seven inventory items, two suppliers, four follow-ups and five notifications. Seeds are fictional. Relative dates are evaluated at module initialization, while some identifiers, registrations and expiries are fixed.

## 3. Repository Structure Analysis

| Area | Assessment |
|---|---|
| `src/features/` | Clear domain folders, but almost all mutation logic resides in one 723-line clinic slice |
| `src/components/common/` | Eight reusable primitives plus barrel; Input also exports Select, Textarea and SearchField |
| `src/components/layout/` | Shared shell/header/navigation; shell combines sidebar, search, identity switching, breadcrumb resolution and notifications |
| `src/auth/` and `src/features/auth/` | Guards and auth state/page are split intentionally but naming should be documented; ProtectedRoute is exported from PermissionGuard.tsx, not a separate file |
| `src/permissions/` | Strong vocabulary and centralized role matrix; inconsistent use at data/action boundaries |
| `src/types/`, `src/utils/`, `src/data/` | Useful typed domain and medication helper; no API contracts or independent domain command layer |
| `src/__tests__/` | One logic test file, no rendered UI tests |
| `docs/` | Four existing architecture/design/roadmap documents; some completion and immutability claims exceed implementation |
| `.github/`, `.claude/`, `.cursor/` | No files returned by recursive file listing; no CI workflow found |
| Assets/environment | No source image asset tree, `.env` or environment contract found. Lucide SVGs and CSS visuals are used; Google Fonts loaded in index.html |

Largest responsibility concentrations: PatientPortalPage 908 lines, clinicSlice 723, PatientPortalDetailPage 511, PrescriptionsPage 460, PatientDetailPage 459, AppShell 456 and InventoryPage 433. The 1,204-line fixture file is large because it contains data; splitting it is lower value than fixing behavior.

No duplicate component files or runtime import cycles were found. The graph excludes `domain.ts` because it is type-only, and the test file because it is not in the application entry graph; neither is unused. Runtime reachability includes barrel re-exports. All declared runtime dependencies have source usage. `@types/node` supports the Vite config; no dependency is demonstrated unnecessary. Dead modal branches and unused public exports are covered by F35, rather than falsely classifying whole files as unused.

## 4. Module-by-Module Assessment

Statuses below describe inspected implementation, not browser certification. **No module is backend integrated.** “Local working path” means handlers/reducers are connected; bugs and missing paths keep the overall module partial.

| Module / route | Implemented behavior and status | Gaps and issue references |
|---|---|---|
| Authentication `/login` | Mock role selection, navigation and local logout | No credentials/password visibility/recovery/loading/expiry flow; disabled staff still sign in. F01–F02; G01 |
| RBAC, all protected routes | PermissionGuard plus filtered navigation; doctor-only creation/revision reducers log denial | Shared read surfaces, actor trust, ownership and action coverage incomplete. F03–F06 |
| Admin `/admin` | Local patient/revenue/stock/audit metrics; hardcoded chart and trends | Today count includes future visits; broader roles can enter directly. F03, F13, F19, F24; G13 |
| Doctor `/doctor` | Queue transitions, patient links, chart spotlight and Rx/EMR shortcuts | No doctor/day filter; Start Consult changes status without opening EMR; multiple active consultations. F15–F16; G05–G07 |
| Compounder `/compounder` | Dispense queue, invoice summary and operational links | Registration/payment links require another click to open the actual form; dispensing unsafe; no linked checkout. F07–F08, F15; G10 |
| Patients `/patients` | Zod registration, local search/status filters, chart links | Staff editing, duplicate resolution and useful optional demographics missing. F22, F25; G02–G03 |
| Patient chart `/patients/:id` | Demographics, allergy flags, EMR/Rx/medication/billing tabs; document metadata creation | Tab read permissions missing; no actual document upload/download; context lost at clinical shortcuts. F03, F15; G02, G04 |
| Appointments `/appointments` | All/today/upcoming list; booking, walk-in type, check-in and scheduled cancellation | No calendar/availability, rescheduling or no-show action; weak dates/slot validation. F17; G05 |
| Queue `/queue` | Waiting/in-consultation/completed columns; Call and Complete update appointment state | Called state has no column; no day/doctor scope or active-visit limit. F16; G06 |
| Consultations `/consultations` | Complaint, symptoms, vitals, diagnosis, exam, treatment, investigations and signed creation | Fabricated defaults; no draft/amendment; newly created notes omit appointment linkage and do not schedule follow-up. F14–F15; G07 |
| Prescriptions `/prescriptions` | Catalogue select, frequency/duration/meal line builder, issue, instruction revision, print modal, dispense | Fixed route/unit; cannot remove/edit draft lines or clinically revise medicines; history lacks full snapshots. F07–F10, F32; G08 |
| Medications `/medications` | Separate course/supply/remaining/adherence displays, confirmations and review flag | Remaining supply assumed before handover; one-day scheduling; misleading adherence/completion; staff can log patient doses. F04, F11–F13; G09 |
| Billing `/billing` | Single-line invoice, Cash/UPI/Card records, partial payment, full refund | Overpayment, refund/dues ambiguity, ignored tax, missing staff receipt and itemized checkout. F18–F20; G10 |
| Inventory `/inventory` | Catalogue/nearest expiry/stock rows, purchase batch entry, movements and supplier list | Generated manufacturer facts, no full batch detail/CRUD/adjustment/return workflow; unsafe dispense selection. F07, F21; G11 |
| Follow-ups `/followups` | Add record, show stored status, mark completed; patient requests visible | No acceptance-to-appointment conversion; due state does not age; EMR follow-up disconnected. F23; G12 |
| Notifications `/notifications` | Clearly simulated send, visible records and read actions | Role/recipient filtering and global mark-read defective; no preferences, delivery/failure lifecycle. F05, F29; G14 |
| Reports `/reports` | Local totals/average invoice and fixed six-day throughput chart | No date/doctor filter, export, payment-method reconciliation or real historical series. F19, F24; G13 |
| Staff `/staff` | List, active toggle and role summaries | Disable ineffective for authentication; no invite, account CRUD or role assignment. F02; G15 |
| Audit `/audit` | Searchable session audit rows | Most denied commands not recorded; no durable integrity or read/access events. F04, F39; G01 |
| Settings `/settings` | Session save of clinic identity/contact/hours/fee; visible saved feedback | No validation; operating hours not connected to booking; tax setting not editable here. F17, F20, F26 |
| Portal overview `/portal` | Own-record filtering, cards, profile update and follow-up request | Fallback identity; upcoming count includes cancelled/past; unsupported write permissions. F04, F06, F24 |
| Portal sections `/portal/:section` | `medications`, `visits`, `prescriptions`, `reports`, `billing`; real local navigation/actions | Reports are metadata, payments simulated, medication list not limited to today; missing self-service booking lifecycle. F11–F13, F23; G04–G05 |
| Portal details `/portal/:section/:itemId` | Medication, prescription, document and invoice details; ownership filters on lookup; print and demo payments | Breadcrumb leaks and fallback identity; item instructions omitted; print scope unverified. F06, F09, F32 |

Major workflow traces:

1. **Register → book → check in:** Patient registration inserts a patient; booking inserts an appointment; check-in creates a queue row only if one does not already exist. There is no automatic navigation with the new patient selected. Slots are not validated against availability.
2. **Call → consult → prescribe:** Queue status changes correctly propagate selected statuses to appointments. Consultation creation and prescription creation are separate forms defaulting to the first patient. Neither new form retains the originating encounter. Signing a note does not complete its queue entry or create a follow-up record.
3. **Issue → supply → adherence:** Issue immediately creates medication schedules and sets remaining units to prescribed quantity. Dispense separately deducts stock. Dose confirmations reduce patient supply only for Taken; delivery itself does not reduce it. That good invariant is undermined by assumed initial supply and incomplete schedules.
4. **Invoice → payment → refund:** Records update synchronously, but money is accepted without balance bounds. Refund changes a status and aggregate without a refund ledger or consistent net/balance policy.
5. **Patient follow-up request:** A Requested follow-up enters the shared list. Staff can mark it completed; no accept/reject/reschedule/appointment-link step exists.

## 5. UI/UX Audit

The code implements much of the requested design vocabulary: white/soft gray canvas, mint accents, dark feature cards, Plus Jakarta Sans headings, DM Sans body text, rounded panels, consistent Lucide icons and restrained transitions. Shared Button/Card/Badge/PageHeader components establish a recognizable system. Operational screens appropriately use tables in patients, billing, inventory and audit rather than forcing every dataset into a landing-page composition.

Reference-image fidelity and whether rendered pages feel premium cannot be scored without the missing reference and browser views. Source-based improvement areas are F25–F33 and F42–F43: oversized padding on dense screens, 10–12px secondary text, low contrast, inconsistent status treatment, missing feedback, fragile overlay behavior and mobile width pressure. Keep the mint/ink identity; prioritize reading speed and reliable actions over additional decoration.

Static interaction inventory:

| Controls | Inspected effect | Qualification |
|---|---|---|
| Login cards, role switch, logout, reset | Dispatch auth/reset actions and navigate | Deliberately simulated; reset immediate; F01–F02 |
| Sidebar, breadcrumbs, dashboard shortcuts | Real route links | Broad dashboard permission and metadata lookup leaks; some links only open list pages |
| Global search, patient search/status, audit search | Query/state filtering | Repeated global query while already on patient route goes stale; F25 |
| Register, book, sign EMR/Rx, add line, revise | Real synchronous mutations | Silent validation and unsafe defaults; no draft line correction |
| Check In, Cancel, Call, Complete | Status mutations | No reschedule/no-show controls; no state-machine validation |
| Dose confirm/missed/skip, mark reviewed | Schedule mutations | Scope, future-dose, source-of-report and review semantics incomplete |
| Create invoice, record payment, refund, portal pay | Financial mutations | Fake settlement clearly labeled in portal; no external processing |
| Purchase/restock, regenerate batch, expiry presets | Form changes and stock addition | Auto-filled manufacturer facts unsafe; F21 |
| Follow-up create/complete/request | Follow-up mutations | No appointment creation or acceptance workflow |
| Notification card/read-all/send | Notification mutations | Read-all affects all recipients; main cards lack keyboard activation |
| Staff toggle, settings save | Clinic state updates | Staff status has no auth effect; only settings has explicit success feedback |
| Document add/details | Metadata creation/display | No file picker, bytes, URL, download or upload validation exists |
| Print/Save PDF | Calls browser `window.print()` | Browser PDF destination, not PDF generation service; print result requires rendered verification |
| Four legacy portal modals | Close-only setters; no open path | Unreachable remnants, not broken currently visible buttons; F35 |

No general class of visible buttons with empty handlers was found. A wired handler is not proof of correct behavior; the report distinguishes connected local actions, broken semantics and absent controls.

## 6. Functional Completeness

All pages use **mock data**, and most modules are **partially implemented**. Reports contain **hardcoded data** in addition to local derived values. Document storage is **UI/metadata only**. The auth entry point is a **fully connected demo role picker**, not implemented authentication. Real login, persistence, payments, notifications and file storage are **missing by original scope** and necessary for a production phase. The main known **broken** behaviors are catalogued below. Browser behavior is **requires verification**, not “fully implemented.”

The following register is the canonical source for the 43 existing findings. Each record specifies category, affected module/files/lines, evidence, three impact types, recommendation, priority and complexity. Line ranges refer to the audited snapshot. “Runtime probe” means an isolated reducer invocation against cloned fictional data, not a browser exploit.

### F01 — Demo identity is not a production authentication/session boundary

- **Category / module:** Security and integration / Auth, application-wide.
- **Files / evidence:** `src/features/auth/authSlice.ts:21–37`, `LoginPage.tsx:67–70`, `src/app/store.ts:5–10`, `AppShell.tsx:217–255`. Any offered role can be selected; currentUser alone gates entry; sessionStartedAt has no expiration consumer; all records ship to the browser. Logout is inside the demoMode block.
- **Impact:** User: no private durable workspace. Business: cannot admit real records or use the build as client production. Technical: local identity, client-owned state and resettable logs provide no server trust boundary.
- **Recommendation:** Preserve this as an explicitly isolated demo. Before production, implement G01; keep logout available independently of demo mode and remove role selection from production builds.
- **Priority / complexity:** P1 / Very Large for production identity/data boundary; intentional demo limitation, not an observed breach.

### F02 — Disabling an account does not disable access

- **Category / module:** Authorization / Staff and Auth.
- **Files / evidence:** `clinicSlice.ts:639–650`, `authSlice.ts:26–32`, `PermissionGuard.tsx:9–14`. Toggle changes clinic.staff; login reads SEED_USERS, while guards neither consult staff.active nor invalidate a current session.
- **Impact:** User: “Disabled” account still works. Business: offboarding control gives false assurance. Technical: two divergent account copies.
- **Recommendation:** Use one authoritative account status, reject disabled login, revoke active sessions and re-evaluate permissions after changes; test role switch after disabling.
- **Priority / complexity:** P1 / Medium.

### F03 — Shared pages expose records beyond narrower resource permissions

- **Category / module:** Authorization / Dashboard and Patient chart.
- **Files / evidence:** `router.tsx:42–46,98–102`; `permissions.ts:123–172`; `AdminDashboard.tsx:29–41,188–220`; `PatientDetailPage.tsx:60–63,162–168,242–384`. Doctor and compounder possess dashboard:read:clinic, so direct `/admin` shows audit and financial data. A compounder can open Visits & EMR through the patient chart despite lacking consultations:read:clinic; a doctor can view chart billing despite lacking billing:read:clinic.
- **Impact:** User: restricted data visible through legitimate UI paths. Business: least-privilege promises fail. Technical: route and subresource policies disagree.
- **Recommendation:** Guard each resource projection/tab and dashboard panel, and use an explicit admin dashboard policy. Test direct URLs for every role. Server response scoping remains mandatory.
- **Priority / complexity:** P1 / Medium; production release blocker.

### F04 — Most mutations have neither permission nor ownership guards

- **Category / module:** Authorization / Clinic reducer, medications, portal.
- **Files / evidence:** `clinicSlice.ts:114–228,376–667`; doctor guards exist only at 236, 269 and 343. `MedicationsPage.tsx:126–163` exposes confirmations to clinic readers without can(). Portal calls updatePatient, addFollowUp and recordPayment without corresponding own-write policies. Probes accepted patient dispensing and Rahul's actor confirming Fatima's dose, producing normal audit events rather than RBAC_DENIED.
- **Impact:** User: other records can be changed; staff reports are represented as adherence. Business: unreliable permissions and audit. Technical: caller-supplied actor is trusted; action and row scope are unchecked.
- **Recommendation:** Define explicit own-profile/request/payment-intent policies, allowlist editable fields, resolve actor from authenticated context, enforce can() and ownership on every domain command, and audit denial. Separate patient self-report from staff observation. Backend must enforce equivalent rules independently.
- **Priority / complexity:** P1 / Large; production release blocker.

### F05 — Notification audience and read state are not per recipient

- **Category / module:** Authorization and correctness / Notifications.
- **Files / evidence:** `NotificationsPage.tsx:27–34,59`, `AppShell.tsx:59–67,390–395`, `clinicSlice.ts:605–612`. Role match is OR-ed with recipientUserId, allowing other users of the same role to match a targeted alert. Mark All Read updates every notification; runtime probe leaves zero unread globally. Admin page and header use different visibility rules.
- **Impact:** User: alerts may leak or disappear for another recipient. Business: missed operational follow-up. Technical: one boolean represents multiple recipients and duplicated predicates drift.
- **Recommendation:** When user ID is specified require that identity; otherwise apply broadcast rules. Store recipient-scoped read receipts and share one visibility selector. Pass authorized scope to read commands.
- **Priority / complexity:** P1 / Medium.

### F06 — Missing patient identity fails open and breadcrumbs bypass item ownership

- **Category / module:** Authorization / Portal and shell.
- **Files / evidence:** `PatientPortalPage.tsx:69–76`, `PatientPortalDetailPage.tsx:33–34`, `AppShell.tsx:71–98`. Missing patientId defaults to pat-101. Detail lookups correctly check ownership, but shell breadcrumbs resolve medication/Rx/invoice IDs against the entire store before the detail page denies them.
- **Impact:** User: mislinked account can see Rahul's data; foreign item labels can appear in breadcrumbs. Business: privacy boundary incomplete. Technical: identity fallbacks and unscoped selectors.
- **Recommendation:** Fail closed on missing linkage; scope breadcrumb resolution to the same authorized record lookup as the page. Verify with a second patient account and foreign item IDs.
- **Priority / complexity:** P1 / Medium.

### F07 — Dispensing marks complete despite shortages and uses expired stock

- **Category / module:** Inventory integrity / Dispensing.
- **Files / evidence:** `clinicSlice.ts:376–420`; `PrescriptionsPage.tsx:189–197`; `CompounderDashboard.tsx:126–132`. Status is set before stock checks; missing medicines are silently skipped; batches are consumed in array order with no expiry check. Probe: five ordered, one available → one deducted, prescription Dispensed. Expired batch probe: 64 → 59 units.
- **Impact:** User: UI claims medicines supplied when they were not, or permits expired supply. Business: dispensing and stock records cannot be trusted. Technical: no atomic preflight, FEFO selection or fulfillment ledger.
- **Recommendation:** Validate all requested quantities, eligibility and expiry before mutation; show selected batches and shortages; record actual handed-over quantities. Support partial fulfillment explicitly or reject atomically. Deduct inventory only on confirmed handover.
- **Priority / complexity:** P1 / Large; release blocker even for workflow acceptance.

### F08 — Instruction revision enables dispensing the same quantity twice

- **Category / module:** Inventory integrity / Rx revision and dispensing.
- **Files / evidence:** `clinicSlice.ts:355–358,382–384`; `PrescriptionsPage.tsx:176–197`. Revision replaces Dispensed with Revised; the only idempotency check tests status === Dispensed. Probe: med-1 stock 64 → 59 after dispense → 54 after note revision and second dispense.
- **Impact:** User: duplicate handover possible. Business: stock loss and duplicated clinical supply. Technical: order revision and fulfillment share one status field.
- **Recommendation:** Keep immutable fulfillment records and remaining authorized quantities independent of order version. A note-only amendment must never reopen dispensing.
- **Priority / complexity:** P1 / Medium; release blocker.

### F09 — Prescription builder fixes route and dosage and loses item instructions in views

- **Category / module:** Clinical correctness / Prescriptions and portal.
- **Files / evidence:** `PrescriptionsPage.tsx:39–64,281–337,417–447`; `PatientPortalDetailPage.tsx:273–297`; `seedData.ts:623–640,683–715`. Every catalogue selection becomes Oral, one inventory unit per intake; the catalogue includes an inhaler. There is no editable dose/route/start time or per-item instruction field. Existing item.instructions such as bedtime/SOS limits are not rendered in the main printed table or portal detail.
- **Impact:** User: incomplete or incorrect administration information. Business: clinical workflow cannot be accepted safely. Technical: stock unit and administered dose are conflated.
- **Recommendation:** Add unit-aware editable route/dose/instructions and validated quantities; show all ordered instructions consistently on patient, staff and print views. Display allergy context; do not invent clinical recommendations.
- **Priority / complexity:** P1 / Large.

### F10 — Revision history is descriptive text, not recoverable prior prescriptions

- **Category / module:** Clinical auditability / Prescriptions.
- **Files / evidence:** `domain.ts:127–133`, `clinicSlice.ts:336–373`. The old instructions are overwritten; revisions store only reason/name/new note, not a complete previous order. UI can only revise specialInstructions, although documentation promises full immutable history.
- **Impact:** User: cannot inspect or correct a prior medicine plan. Business: weak traceability of signed orders. Technical: original state cannot be reconstructed reliably.
- **Recommendation:** Version the complete signed order with actor/time/reason and explicit supersession; preserve fulfillment separately. Provide read-only historical comparison and controlled clinical amendments.
- **Priority / complexity:** P1 / Large.

### F11 — Actual remaining supply is assumed at prescription issue

- **Category / module:** Medication safety / Schedules.
- **Files / evidence:** `clinicSlice.ts:283–312,388–411`. actualRemainingUnits is initialized to item.totalQuantity before dispensing; dispensing does not reconcile patient supply. Probe: a new Active, undispensed five-day prescription creates actualRemainingUnits = 5.
- **Impact:** User: patient sees stock they may not possess. Business: refill estimates become misleading. Technical: prescribed quantity is incorrectly used as observed supply.
- **Recommendation:** Represent supply as unknown/unconfirmed until a handover or patient reconciliation; retain prescribed, dispensed, expected and patient-reported balances separately. Label adherence-derived remaining stock as an estimate unless independently reconciled.
- **Priority / complexity:** P1 / Large; release blocker.

### F12 — Medication schedules stop after one day and ignore calendar eligibility

- **Category / module:** Medication correctness / Scheduling and dose confirmation.
- **Files / evidence:** `clinicSlice.ts:285–311,424–448`, `medicationMath.ts:5–12,42–47`, `PatientPortalPage.tsx:235–289,387–399`. New schedules generate only start-date logs. QOD/WEEKLY share a time map with daily dosing; there is no recurring date generator or missed-dose aging. Future seeded logs are confirmable, and “Today's” schedule renders all logs. For non-unit doses, ceil(rate × units × days) can disagree with discrete weekly/alternate-day dose events.
- **Impact:** User: no full course schedule; future doses can be recorded early. Business: reminders/adherence claims exceed functionality. Technical: no calendar model, clock boundary or deduplication enforcement beyond a key string.
- **Recommendation:** Generate eligible dated occurrences for the prescribed interval and pattern, with explicit SOS logging, time zone and late/early reporting rules. Idempotently record events without equating reminder delivery with ingestion.
- **Priority / complexity:** P1 / Large.

### F13 — Adherence, completion and refill indicators disagree

- **Category / module:** Clinical metrics / Medication screens and dashboards.
- **Files / evidence:** `medicationMath.ts:75–105,111–114`; `MedicationsPage.tsx:34–58`; `AdminDashboard.tsx:41`; `DoctorDashboard.tsx:29`; `PatientPortalPage.tsx:100–103,349–350`. No observations returns 100%; skipped/pending events are omitted; completed courses render On Track; dashboard “refill” checks units <= 3 rather than days of supply. SOS review can remain true after course end. The course-end boundary is not documented as inclusive or exclusive.
- **Impact:** User: apparently perfect adherence and conflicting alerts. Business: monitoring loses credibility. Technical: inconsistent selectors and ambiguous time semantics.
- **Recommendation:** Show “No reports yet”; distinguish unknown, skipped, missed and confirmed. Use one status/estimate selector and display its completed/as-needed states. Specify course-end rules and test boundary dates/future starts.
- **Priority / complexity:** P1 / Medium.

### F14 — Signing an EMR silently inserts unmeasured vitals

- **Category / module:** Clinical data integrity / Consultations.
- **Files / evidence:** `ConsultationsPage.tsx:17–30,44–52,64–72`. Vitals default to plausible normal measurements; blank/non-numeric values are replaced with 76, 98.6, 98 and 70, while height is always 170. Subsequent forms retain prior vital values.
- **Impact:** User: fabricated clinical facts enter signed notes. Business: records are unsuitable for clinical use. Technical: invalid/missing values are indistinguishable from measurements.
- **Recommendation:** Start measurements empty/unknown; require explicit entry or an attributed prior measurement; validate units/ranges without silently substituting. Show a signing review and clear form state per encounter.
- **Priority / complexity:** P1 / Medium; release blocker.

### F15 — Patient and encounter context is lost across clinical shortcuts

- **Category / module:** Workflow integrity / Chart, doctor, EMR, Rx.
- **Files / evidence:** `PatientDetailPage.tsx:127–144`, `DoctorDashboard.tsx:150–160,227–235`, `ConsultationsPage.tsx:18,38–60`, `PrescriptionsPage.tsx:28,75–84`. Links go to generic lists; forms default to patients[0]. New consultations omit appointmentId; new prescriptions omit consultationId; signing leaves queue state unchanged.
- **Impact:** User: repeated selection and wrong-patient risk. Business: slow, disconnected visit workflow. Technical: optional relationships defeat end-to-end traceability.
- **Recommendation:** Carry patient/appointment/consultation IDs in route or explicit encounter state; pin a visible patient banner; create contextual actions and a deliberate completion step.
- **Priority / complexity:** P1 / Large.

### F16 — Queue lacks daily/doctor isolation and allows simultaneous active visits

- **Category / module:** Operational correctness / Queue and doctor workspace.
- **Files / evidence:** `clinicSlice.ts:180–218`, `QueuePage.tsx:10–14,31`, `DoctorDashboard.tsx:26–28,99–101`, `domain.ts:71–79`. Tokens use maximum of all queue rows; rows lack a session date; doctor dashboard reads all doctors. Two entries for usr-doc-1 can be In Consultation simultaneously (runtime probe). Called is a domain state but has no board column.
- **Impact:** User: ambiguous current patient and token order. Business: reception and doctor flow diverge. Technical: no transition constraints or per-doctor session key.
- **Recommendation:** Scope by clinic date/doctor, allocate unique session tokens, prevent incompatible active transitions, define Called behavior and synchronize cancellation/completion with appointments.
- **Priority / complexity:** P1 / Medium.

### F17 — Booking accepts incomplete or conflicting slots

- **Category / module:** Validation / Appointments.
- **Files / evidence:** `AppointmentsPage.tsx:17,37–53,199–209`, `clinicSlice.ts:160–178`. Only reason is checked; no past-date/time, active-doctor, empty-date, duplicate-slot or operating-hours rule exists. Upcoming includes any future status.
- **Impact:** User: invalid or double bookings. Business: scheduling collisions and reception rework. Technical: unconstrained appointment creation/status transitions.
- **Recommendation:** Validate dates, active doctor and slot availability in one domain operation, then surface field errors; distinguish future scheduled visits from cancelled/no-show history. Server must own concurrency checks.
- **Priority / complexity:** P1 / Medium.

### F18 — Payment records can exceed the invoice or be replayed

- **Category / module:** Financial integrity / Billing.
- **Files / evidence:** `BillingPage.tsx:31–48`, `clinicSlice.ts:490–509`. UI checks only positive amount; reducer accepts negative/non-finite/excess amounts and duplicate payment IDs. Runtime probe records 1,000 against a 600 invoice.
- **Impact:** User: incorrect balances/receipts. Business: reconciliation and collection errors. Technical: no monetary constraints or idempotency.
- **Recommendation:** Validate finite positive minor-unit amounts against remaining payable value, reject duplicate references, and return actionable errors. Real portal payment success must come from verified server settlement, not a browser dispatch.
- **Priority / complexity:** P1 / Medium; release blocker.

### F19 — Refunds have no consistent ledger or balance policy

- **Category / module:** Financial correctness / Billing, dashboards and portal.
- **Files / evidence:** `clinicSlice.ts:512–528`, `BillingPage.tsx:24–29,126,167–180`, `PatientPortalPage.tsx:104–106,665–667`. Refund leaves paidAmount unchanged, sets Refunded, and display subtracts refund again from due. Probe: total 934, paid 600, refunded 600 → due 0. Collected remains gross. Staff payment blocks Refunded, portal payment does not.
- **Impact:** User: contradictory payable amounts. Business: unreliable cash/revenue totals. Technical: refund, credit/cancellation and payment reversal are conflated.
- **Recommendation:** Agree a ledger model for payment refund versus credit/void, store each refund with amount/reason/reference, bound it to refundable funds and derive all totals centrally. Add an amount/reason confirmation rather than one-click full reversal.
- **Priority / complexity:** P1 / Large; release blocker.

### F20 — Invoice totals, precision and receipts are incomplete

- **Category / module:** Financial UX / Billing and printable invoice.
- **Files / evidence:** `BillingPage.tsx:54–81`, `formatters.ts:3–8`, `PatientPortalDetailPage.tsx:401–481`, `seedData.ts:919–949`. New invoices store taxPercent but totalAmount remains input amount; currency rounds to whole rupees. Seed invoice inv-602 has a discount of 40 but receipt omits the discount breakdown and patient identity; refund amounts also omitted.
- **Impact:** User: line items need not visibly reconcile to the total. Business: payment disputes and unusable receipts. Technical: duplicated amounts lack one calculation contract.
- **Recommendation:** Derive totals from lines, discounts and configured tax using an agreed rounding policy; display paise where relevant, patient identity, adjustments and refund history. No jurisdiction-specific tax compliance is asserted by this audit.
- **Priority / complexity:** P1 / Medium.

### F21 — Purchase form invents manufacturer batch and expiry values

- **Category / module:** Inventory data integrity / Purchases.
- **Files / evidence:** `InventoryPage.tsx:12–17,35–58,89–105,347–359`, `clinicSlice.ts:532–553`. Batch number and expiry are synthesized, with +6m/+1y/+2y shortcuts; only batch text and positive quantity are required. Duplicate batch IDs, expired/blank expiry and supplier linkage are not validated; stock totals include expired quantities.
- **Impact:** User: plausible defaults may be mistaken for package facts. Business: traceability/expiry controls unreliable. Technical: receipt records can be fictitious or inconsistent.
- **Recommendation:** Keep batch and expiry blank until transcribed/scanned from the received package. Separate suggested reorder quantity from confirmed receipt facts. Validate batch uniqueness, expiry, units and supplier; distinguish usable, expired and quarantined stock.
- **Priority / complexity:** P1 / Medium.

### F22 — Registration requires unnecessary data and defaults unknown demographics

- **Category / module:** Forms and data quality / Patients.
- **Files / evidence:** `PatientsPage.tsx:21–29,42–54,73–106,298–301`. Email is mandatory, phone is only length-checked, DOB defaults to 1994-05-10, blood group to O+ with no unknown choice; whitespace is validated before trimming. Future DOB is not rejected.
- **Impact:** User: patients without email face friction and unknown values become false facts. Business: slower registration and poor registry quality. Technical: schema does not reflect optional/unknown data.
- **Recommendation:** Make clinical unknowns explicit, use empty defaults, normalize before validation, allow optional email, validate date and contact shape, and introduce duplicate warnings without treating shared family phone as an automatic duplicate.
- **Priority / complexity:** P2 / Medium.

### F23 — Follow-up dates do not create an actionable scheduling workflow

- **Category / module:** Workflow correctness / Follow-ups, EMR and portal.
- **Files / evidence:** `clinicSlice.ts:231–260,576–601`, `FollowUpsPage.tsx:27–41,78–88,97–106`, `PatientPortalPage.tsx:148–166`. EMR/Rx dates are separate from followUps. New follow-up always says Upcoming, including today's/past dates. Requested records can only be completed through staff UI; no acceptance/appointment link.
- **Impact:** User: a promised review may never appear as a booking. Business: missed recalls. Technical: duplicated dates and frozen status labels.
- **Recommendation:** Distinguish requested, accepted/booked, completed and declined; derive due/overdue from clinic date; link follow-up to encounter and optional appointment with explicit staff acceptance.
- **Priority / complexity:** P1 / Medium.

### F24 — Dashboard and report labels overstate their data

- **Category / module:** Analytics correctness / Dashboards and Reports.
- **Files / evidence:** `AdminDashboard.tsx:69–85,104–111`; `ReportsPage.tsx:19,30–45`; `DoctorDashboard.tsx:64–66`; `PatientPortalPage.tsx:349–368`; `seedData.ts:1197–1204`. Appointments Today counts all seven appointments rather than today's five. Trend values are literal. Six-day charts never respond to transactions. Active prescriptions/medications count all records; upcoming visits excludes only Completed.
- **Impact:** User: misleading totals and trends. Business: bad operational decisions. Technical: disconnected fixture series and inconsistent selectors.
- **Recommendation:** Derive clearly scoped metrics from shared selectors and dated events; label fixture charts individually until replaced. Exclude cancelled/past/completed records according to metric definition; avoid a footfall title when only revenue is plotted.
- **Priority / complexity:** P2 / Medium.

### F25 — Repeated global search on the patient page does not update its query

- **Category / module:** Navigation and search / Shell and Patients.
- **Files / evidence:** `AppShell.tsx:111–118,441–447`; `PatientsPage.tsx:35–37`. Navigation changes `?q=`, but query is read only by the useState initializer; the outlet wrapper key is pathname only, so a second query on the same route does not remount the page.
- **Impact:** User: visible results can disagree with requested search and URL. Business: lookup delays and mistaken “patient missing” conclusions. Technical: unsynchronized URL/local state.
- **Recommendation:** Use searchParams as the source of truth or explicitly synchronize it; test repeated submissions and back/forward navigation. Retain direct patient links.
- **Priority / complexity:** P2 / Small.

### F26 — Modal footer submissions bypass native constraints and fail silently

- **Category / module:** Forms and feedback / Shared modal and operational forms.
- **Files / evidence:** `Modal.tsx:82–85`, `Button.tsx:45`, `PrescriptionsPage.tsx:257,261,302–308`, `AppointmentsPage.tsx:180,186`, `BillingPage.tsx:203,207`. Footer buttons call form handlers directly as type=button outside the form, bypassing native min/max/email constraints. Most handlers simply return on invalid input; successful actions generally close the modal without confirmation. Settings accepts negative fees/empty identity fields.
- **Impact:** User: unclear failures or invalid records. Business: repeated entry and support burden. Technical: duplicated validation spread between handlers, markup and reducers.
- **Recommendation:** Connect footer submit buttons to form IDs, validate normalized data through domain schemas as well as UI, show inline errors and an error summary, and announce success. Disable pending submissions once async operations exist; do not add fake spinners to synchronous demo actions.
- **Priority / complexity:** P2 / Medium.

### F27 — Dialogs and mobile navigation do not manage focus

- **Category / module:** Accessibility / Modal and shell overlays.
- **Files / evidence:** `Modal.tsx:32–89`, `AppShell.tsx:269–289,354–380`. Modal has dialog role/name and Escape listener but no initial focus, focus containment/restore, background inertness or scroll lock. Drawer lacks dialog semantics, Escape handling and focus containment. Popover lacks expanded/control state.
- **Impact:** User: keyboard and screen-reader users can interact behind overlays or lose position. Business: core forms inaccessible to some users. Technical: aria-modal promises behavior the component does not implement.
- **Recommendation:** Implement a tested dialog primitive with focus lifecycle, inert background and appropriate description linkage; apply equivalent drawer behavior and explicit popover dismissal semantics. Verify WCAG focus order and keyboard operation in browser.
- **Priority / complexity:** P1 / Medium.

### F28 — Form errors and search controls lack accessible relationships

- **Category / module:** Accessibility / Shared fields.
- **Files / evidence:** `Input.tsx:13,21–35,49,68,83,107,118–133`. Errors/hints lack IDs and aria-describedby; invalid fields lack aria-invalid; IDs derive from labels and can collide when repeated. Search inputs rely on placeholders rather than an explicit label. Settings saved text lacks live status semantics.
- **Impact:** User: assistive technology misses context and validation feedback. Business: form completion failures. Technical: visual semantics are not represented programmatically.
- **Recommendation:** Use stable unique IDs, explicit labels, described-by error/hint links and invalid/status announcements; focus first invalid field after submission.
- **Priority / complexity:** P2 / Small.

### F29 — Keyboard semantics are incomplete for cards, tabs and links

- **Category / module:** Accessibility / Notifications and common navigation.
- **Files / evidence:** `NotificationsPage.tsx:73–78`, `Card.tsx:31`, `Tabs.tsx:19–40`, `PatientsPage.tsx:238–242`, `PermissionGuard.tsx:44–46`. Clickable notification divs have no keyboard activation. Tabs lack roving focus, arrow keys and associated panels. Links commonly wrap a real Button, creating nested interactive elements. No skip-to-main link found; charts lack equivalent data tables.
- **Impact:** User: actions/data harder or impossible to reach consistently by keyboard. Business: accessibility and training costs. Technical: ad hoc interaction semantics.
- **Recommendation:** Use semantic buttons for read actions, a link-styled Button variant for navigation, complete tab behavior or ordinary navigation controls, a skip link, and chart summaries/data tables. Do not treat missing table captions alone as an automatic WCAG failure; verify table context and header association.
- **Priority / complexity:** P2 / Medium.

### F30 — Shared color tokens fail small-text contrast

- **Category / module:** Accessibility / Design tokens, badges and header.
- **Files / evidence:** `index.css:38,41–42`, `Badge.tsx:15`, `AppShell.tsx:362`. Calculated sRGB ratios: muted #7c8780 on white 3.73:1; on #f6f7f6 3.47:1; success #11915d on #e8fbf2 3.73:1; white on mint #1eb474 2.68:1. These are used for small text, below 4.5:1.
- **Impact:** User: secondary information/status counts difficult to read. Business: readability/accessibility failure across many screens. Technical: token-level issue propagates broadly.
- **Recommendation:** Darken semantic text/status colors or adjust surfaces; retain pale mint for non-text decoration. Verify all states and composited opacity colors in rendered UI.
- **Priority / complexity:** P2 / Small.

### F31 — Responsive layouts contain narrow-width pressure points

- **Category / module:** Responsive UX / Shell, charts, tables and forms.
- **Files / evidence:** `AppShell.tsx:264,295,305,335,380`, `PatientsPage.tsx:149–164,177`, `Modal.tsx:64,84`, `PageHeader.tsx:21,42`, `PatientPortalPage.tsx:383–402`. Fixed 288px search competes with breadcrumbs at tablet widths; status chips do not wrap; notification popover has fixed width; modal footer has no wrap; nested two-column medication cards sit in an eight-column panel even at 1024px.
- **Impact:** User: likely crowding/horizontal travel on smaller devices. Business: slower mobile reception/patient use. Technical: viewport breakpoints do not account for actual container width.
- **Recommendation:** Apply the viewport verification matrix in section 10, flexible header/search and popover width limits, wrapped footer/chips and container-aware grids. Tables already scroll locally; preserve that fallback. These are source-based risks, not measured overflow claims.
- **Priority / complexity:** P2 / Medium.

### F32 — Print scope does not isolate the requested document

- **Category / module:** Printing / Prescription and portal output.
- **Files / evidence:** `PrescriptionsPage.tsx:377–460`, `Modal.tsx:45,64,82–85`, `index.css:89–104`, `AppShell.tsx:293`. window.print prints the page; only .no-print elements are hidden. Modal backdrop/chrome and underlying prescription list are not excluded; fixed positioning and max-height/overflow remain. Desktop left padding is not reset for print.
- **Impact:** User: risk of clipped or extra content on paper/PDF. Business: unusable prescriptions/receipts. Technical: screen layout reused without print isolation.
- **Recommendation:** Render a dedicated authorized print document, hide all other content, reset width/position/overflow and paginate. Include complete dose instructions and demo watermark. Validate A4 output with long prescriptions. Actual print output requires browser verification.
- **Priority / complexity:** P1 / Medium.

### F33 — Empty and recovery states are inconsistent

- **Category / module:** UX and resilience / Router and list modules.
- **Files / evidence:** `router.tsx:27–215`, `AppointmentsPage.tsx:109–168`, `PrescriptionsPage.tsx:136–245`, `MedicationsPage.tsx:24–191`, `NotificationsPage.tsx:71–98`, `AuditLogsPage.tsx:53–73`. Several empty arrays produce blank content; unknown URLs redirect to login; root always redirects there. No custom route errorElement or application error boundary exists.
- **Impact:** User: blank lists and unexplained login jumps. Business: difficult support and recovery. Technical: React Router default error UI is the only route error fallback.
- **Recommendation:** Use shared empty states, role-aware home redirect, a real 404 and recoverable error boundary. Add loading/retry states with API integration, rather than claiming absent network spinners are a present synchronous bug.
- **Priority / complexity:** P2 / Medium.

### F34 — Broad state subscriptions and large components couple unrelated workflows

- **Category / module:** Architecture and performance / Redux and feature pages.
- **Files / evidence:** `clinicSlice.ts:44–78,109–692`, `PatientPortalPage.tsx:45–908`, `PatientPortalDetailPage.tsx:20–511`, `AppShell.tsx:25–456`; many pages select `(s) => s.clinic`. Every clinic mutation/audit append changes this reference, notifying otherwise unrelated page subscribers; nested find/filter lookups repeat.
- **Impact:** User: scaling risk as records grow. Business: changes require wide regression coverage. Technical: presentation, commands and derived state are tightly coupled.
- **Recommendation:** Extract domain commands/selectors and portal subpages, subscribe to needed collections, index relations by ID where useful and profile before adding memoization. Split slice responsibilities without sacrificing atomic multi-entity operations. No measured frame-time claim is made.
- **Priority / complexity:** P2 / Large.

### F35 — Dead portal modal code and duplicated projections invite drift

- **Category / module:** Maintainability / Portal and shared domain views.
- **Files / evidence:** `PatientPortalPage.tsx:81–84,678–780,838–881`. Four setters only receive null; visible detail links route to separate pages. Duplicate receipt/Rx/medication projections exist in portal detail, chart and staff pages. `loginAsUser` and `recordAuditEvent` exports have no UI callers; router React import fails optional unused check.
- **Impact:** User: inconsistent displayed details between screens. Business: more maintenance per feature. Technical: unreachable branches and repeated financial/notification/refill formulas.
- **Recommendation:** After approval, remove verified unreachable modal branches; share presentation and selectors without merging role-specific capabilities. Review unused exported actions before removal. No entire source file is proven unused.
- **Priority / complexity:** P2 / Medium.

### F36 — All routes and charting code load in one large initial bundle

- **Category / module:** Performance / Router and build.
- **Files / evidence:** `router.tsx:5–25` eagerly imports all pages. Build emits one 1,228.96 kB JavaScript file, 349.16 kB gzip, plus 58.95 kB CSS. Recharts is used only in admin/reports but is in the shared entry graph.
- **Impact:** User: avoidable first-load cost, especially mobile. Business: slower first use. Technical: no route boundaries for loading or chunk isolation.
- **Recommendation:** Lazy-load protected feature routes and charts with appropriate fallback/error states; measure output afterward. Add bundle analysis only to identify actual contributors; the audit does not attribute exact byte counts to libraries. Preserve useful date-fns/Lucide tree shaking.
- **Priority / complexity:** P2 / Medium.

### F37 — Registry reports vulnerable dependencies requiring scoped remediation

- **Category / module:** Dependency security / Build/test tooling and validation.
- **Files / evidence:** `package.json:19–40`, `package-lock.json` package entries; live npm audit reports @vitest/mocker moderate, tinypool critical, vitest critical (including inherited impact), zod high. See section 12 for advisory links and reachability limits.
- **Impact:** User: no demonstrated production exploit in inspected UI. Business: dependency maintenance and CI risk. Technical: known affected version ranges remain locked.
- **Recommendation:** Review patched compatible toolchain/Zod versions and migration tests; prioritize environments exposing test servers or processing untrusted input. Do not use npm audit fix --force blindly or interpret four package entries as four independent exploits.
- **Priority / complexity:** P1 / Medium; exploitability requires environment verification.

### F38 — Passing tests cover only a narrow happy-path subset

- **Category / module:** Quality engineering / Test and delivery pipeline.
- **Files / evidence:** `src/__tests__/erpLogic.test.ts:15–116`, `vite.config.ts:12–15`, `package.json:7–13`; no workflow found under `.github`. Ten node-environment tests cover matrix examples, simple arithmetic, one denial and two mutations. No rendered route/role tests, UI/keyboard/E2E tests, lint/format scripts or coverage threshold exists.
- **Impact:** User: major regressions remain undetected. Business: unreliable acceptance signal. Technical: “10/10” does not establish broad safety or workflow coverage.
- **Recommendation:** Add adversarial domain tests from section 15, permission matrices across views/actions, then RTL/user-event and Playwright with accessibility checks. CI should run typecheck, tests, build and scoped dependency scan; establish formatting/lint rules gradually.
- **Priority / complexity:** P1 / Medium.

### F39 — Product/documentation claims overstate guarantees

- **Category / module:** Product accuracy / Documentation, audit and clinical copy.
- **Files / evidence:** `AdminDashboard.tsx:193` says tamper-evident; `clinicSlice.ts:689–690` resets logs; `PatientPortalDetailPage.tsx:297,353` says digitally signed and describes an encrypted PDF/DICOM production viewer; `docs/09-project-management/IMPLEMENTATION_ROADMAP.md:5–13` marks broad phases Done. No cryptographic signature mechanism, attachment viewer or durable audit service exists. README full-history claims conflict with F10.
- **Impact:** User: may misunderstand demo assurance. Business: acceptance and scope disputes. Technical: docs stop being a reliable contract.
- **Recommendation:** Say “demo clinician sign-off,” “session audit log” and “metadata-only.” Mark future services as proposed and qualify completion per workflow; preserve explicit simulation notices. No compliance/signature certification is made here.
- **Priority / complexity:** P2 / Small.

### F40 — Identifiers, dates and reducer effects lack stable contracts

- **Category / module:** Data architecture / Utilities, forms and reducers.
- **Files / evidence:** `formatters.ts:47–50`, `PatientsPage.tsx:89,106`, `PrescriptionsPage.tsx:77`, `BillingPage.tsx:63`, `clinicSlice.ts:95–97,183,193`, `seedData.ts:21–29`. IDs combine a four-digit clock suffix with four random digits; display numbers use array length and fixed 2026. Local date-fns dates mix with UTC slice dates; time/random generation inside reducers makes replay nondeterministic. Seed dates/reset remain anchored to initial module load.
- **Impact:** User: potential ID/date mismatches over longer use. Business: poor portability to real records. Technical: no uniqueness/concurrency or clinic-day contract.
- **Recommendation:** Generate command IDs/timestamps outside reducers, use authoritative server numbering in production, define clinic time zone/date boundaries and an injectable demo clock. Test midnight, reload/reset and year rollover; no collision was observed in this audit.
- **Priority / complexity:** P2 / Medium.

### F41 — Seed relationships do not consistently model the advertised journey

- **Category / module:** Demo data quality / Seed data.
- **Files / evidence:** `seedData.ts:643–885,1068–1118`. rx-402 starts today but its linked Glycomet schedule starts 27 days earlier; rx-401 is undispensed while a schedule already logs consumption; some prescription items have no schedule. The inventory alert says two low-stock items although three meet thresholds at this snapshot. Seeded audit claims an allergy check without an implemented check.
- **Impact:** User: demonstrations show inconsistent course/stock stories. Business: misleading acceptance scenarios. Technical: fixtures conceal missing transitions and weaken tests.
- **Recommendation:** Build deterministic coherent fixtures from scenario builders, explicitly represent external supply/historical orders and assert referential/quantity/date consistency. Clinical content has not been assessed for treatment appropriateness.
- **Priority / complexity:** P2 / Medium.

### F42 — Reduced-motion coverage stops at Framer Motion

- **Category / module:** Accessibility polish / Global styles and navigation.
- **Files / evidence:** `main.tsx:12`, `index.css:64`, `PatientPortalPage.tsx:346,356,365,373`, `Button.tsx:64`. MotionConfig correctly honors user preference for motion components, but CSS smooth scrolling, hover translations/transitions and spinner animation have no corresponding media override.
- **Impact:** User: residual movement despite preference. Business: incomplete accessibility polish. Technical: CSS and JS motion policies diverge.
- **Recommendation:** Add a prefers-reduced-motion CSS policy and verify charts as well. This alone is not claimed to prove an AA violation; it is a user-preference/accessibility improvement.
- **Priority / complexity:** P3 / Small.

### F43 — Dense operational screens inherit presentation-heavy spacing and small secondary text

- **Category / module:** Visual usability / Common components and operational lists.
- **Files / evidence:** `Card.tsx:18–20,33`, `PageHeader.tsx:21,32–36`, `MetricCard.tsx:34,39,64`; repeated 10–12px text in medication, invoice and inventory rows. Large rounded cards/padding are reused for long record lists; status tones are mapped independently, e.g. portal refunded invoices use danger while staff uses neutral.
- **Impact:** User: more scrolling and inconsistent meaning. Business: slower high-frequency work. Technical: no compact density option or shared status presentation.
- **Recommendation:** Retain brand tokens, add a compact operational density and common status map, use readable secondary text and prioritize patient/action content. Validate visual hierarchy with actual screenshots before cosmetic redesign.
- **Priority / complexity:** P3 / Medium.

## 7. RBAC and Frontend Security

The permission model is centralized in declaration but scattered in enforcement. Good controls: protected app shell, granular route wrappers, menu filtering, and three guarded clinical reducers with denial auditing. No reducer for updating an existing signed consultation exists, so ordinary compounder/patient flows cannot edit a signed note; do not misreport a nonexistent edit action. Prescription issue/revision checks likewise block explicit non-doctor roles. These positives do not compensate for caller-controlled identity, unguarded other mutations or shared-page reads (F01–F06).

No `dangerouslySetInnerHTML`, eval, dynamic script insertion, token localStorage/sessionStorage, API secret or real credential was found in source. React text rendering is used. Demo emails/names are fixtures, not passwords. There is no actual file upload, so no current upload validator exists to assess. Redirect destinations are internal role routes and encoded search parameters; no external redirect target was found. Google Fonts is an external network dependency. Redux development tooling and the bundled store contain the entire fictional dataset; UI hiding is not data isolation.

Backend verification requirements, **not verified**: authenticated identity/clinic/patient scope on every read/write; field allowlists; account revocation; transaction/idempotency controls for stock/payment; durable authorization-denial and clinical amendment audit; safe document storage/download authorization; server-verified settlement; session cookie/CSRF policy appropriate to chosen architecture; rate limiting; retention/backup/recovery; deployment TLS/security headers/CSP. No claim of regulatory compliance or server-side security follows from this frontend audit.

## 8. Architecture Assessment

React uses typed functional components and local form state appropriately. Typed Redux hooks and domain interfaces are useful. The main architectural problem is shared responsibilities, not excessive prop drilling: pages directly read whole clinic state, construct domain objects and dispatch multi-domain mutations. Derived balance/refill/status/notification logic is repeated. There is no asynchronous resource state because no API exists.

Recommended target: keep the current feature folders and shared UI; introduce validated domain commands and narrow selectors first, with transaction boundaries for dispensing/payment. Extract encounter, patient identity and authorization context. Separate remote/server state from transient UI state when adding an API. RTK Query is available within the existing toolkit and is a reasonable starting point; Axios is not required merely because the original prompt mentioned it. Define request cancellation, stable query keys, loading/error/retry behavior, conflict responses and invalidation as part of G01.

Router nesting is sensible, but route imports are eager, root/unknown redirects lose useful context and section routes accept arbitrary values. Portal unknown sections silently show overview. Error recovery, validated route parameters and context-preserving links should be added. Avoid a wholesale rewrite or microfrontend split for a one-to-two-doctor clinic.

## 9. Performance Assessment

The measured initial bundle is the principal confirmed performance issue (F36). Production build processed 2,784 modules and completed in about 11 seconds on this machine; build time is not a user runtime metric. No LCP/INP/CLS, Lighthouse, CPU profile or memory measurement was collected.

Source-supported scaling risks (F34): broad clinic subscriptions, linear relationship lookup inside maps, unbounded lists and audit logs, and all medication logs rendered at once. Six demo patients cannot establish a real performance bottleneck. Add pagination/search at the data boundary before virtualization; profile representative data volumes and use memoized selectors only where repeated computations/subscriptions justify them. Chart lazy loading has clearer immediate value than blanket useMemo/useCallback.

No heavy raster images or video assets were found, so image compression is not a present priority. Fonts request several weights with display=swap and preconnect; assess self-hosting/subsetting if offline reliability/privacy requirements justify it. There are no API requests to duplicate or cancel today. Framer animations are short and MotionConfig exists; CSS preference gaps are F42.

## 10. Responsive Design

All six requested widths were inspected through breakpoint/layout rules, **not rendered or certified**. Default Tailwind thresholds are relevant: sm 640, md 768, lg 1024, xl 1280. Fixed sidebar begins at 1024 and occupies 256px. Main padding is 32px per side at lg, 24px at sm, 16px below sm.

| Width | Source-predicted available main content | Observations / required rendered check |
|---|---:|---|
| 1440 desktop | About 1120px | Four metric columns; verify long names, money values, multi-line titles and chart labels |
| 1280 laptop | About 960px | Four metrics still active; 32px inner card padding reduces usable width; verify overflow and title/action competition |
| 1024 landscape tablet | About 704px | Sidebar activates while 3-column queue / 12-column dashboards activate. Nested portal medication cards particularly narrow; staff rows/badges need testing |
| 768 tablet | About 720px | Drawer replaces sidebar but 288px global search and breadcrumbs remain visible together; check header crowding. Five-column vital grid remains active |
| 390 mobile | About 358px | Single-column primary grids; 760/780px tables scroll locally; modal content approximately 310px after overlay/body padding. Check footer and filter wrapping |
| 360 small mobile | About 328px | Modal content approximately 280px; fixed 320px notification panel leaves little margin; nowrap badges, tabs and action groups need long-content tests |

Tables deliberately scroll horizontally; this is not automatically a reflow failure for genuine two-dimensional data. Add a scroll affordance and keep key patient/action columns easy to find. Do not claim the “Responsive Table / Cards” comment in PatientsPage means a mobile card view exists—it renders one table at all widths. Modals have max-height and a scrollable body, but keyboard viewport, footer reachability, background scrolling and focus need device verification. Check touch targets individually: shared small buttons are 32px high and medication icons 24px, so blanket claims that all fail WCAG's 24px minimum would be incorrect. Expiry shortcut pills are smaller and require spacing/target checks; larger practical targets are advisable for patient use.

## 11. Accessibility

Target: [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/). Source review found clear small-text contrast failures (F30), keyboard-inaccessible notification div actions (F29), and missing form relationships (F28). Focus lifecycle/overlay behavior (F27) requires rendered keyboard verification. These relate primarily to contrast 1.4.3, relationships 1.3.1, keyboard 2.1.1, focus order 2.4.3, labels/instructions 3.3.2 and name/role/value 4.1.2. Status announcements should be assessed against 4.1.3.

Positives: document language and viewport are present, main/nav landmarks exist, most form labels are associated, many icon buttons have labels, buttons provide visible focus rings, statuses usually include text, dialogs have names and Escape support, and MotionConfig respects reduced motion. Do not replace these with a new visual system before addressing the shared primitive defects.

Acceptance checks: keyboard-only login → navigation → modal submit → close/restore; tab arrow navigation; notification read without pointer; screen-reader error and success announcements; 200%/400% zoom and text spacing; focus visibility under sticky header; high contrast and reduced motion; chart equivalent data; all six viewport widths. No automated axe or screen-reader pass has been run.

## 12. Dependency Audit

Declared ranges differ from resolved versions. The table uses the lockfile and installed-version output; “current” here means resolved, not the lower bound in README.

| Dependency | Declared | Resolved | Registry latest when newer | Assessment |
|---|---|---|---|---|
| @reduxjs/toolkit | ^2.6.1 | 2.17.0 | — | Used; keep |
| clsx | ^2.1.1 | 2.1.1 | — | Used by cn; complements tailwind-merge |
| date-fns | ^4.1.0 | 4.4.0 | — | Used throughout |
| framer-motion | ^12.4.10 | 12.43.0 | 15.0.4 | Used; migration optional after correctness fixes |
| lucide-react | ^0.475.0 | 0.475.0 | 1.97.0 | Used; icon upgrade not a business priority |
| react | ^19.0.0 | 19.3.1 | — | Used |
| react-dom | ^19.0.0 | 19.3.1 | — | Used |
| react-redux | ^9.2.0 | 9.3.3 | — | Used |
| react-router-dom | ^7.2.0 | 7.18.8 | — | Used |
| recharts | ^2.15.1 | 2.15.4 | 3.11.3 | Used in two pages; lazy-load before replacing |
| tailwind-merge | ^3.0.2 | 3.7.3 | — | Used by cn |
| zod | ^3.24.2 | 3.25.76 | 4.6.7 | Used for patient schema; advisory and major upgrade review |
| @tailwindcss/vite | ^4.0.9 | 4.3.5 | — | Required for current integration |
| @types/node | ^22.13.4 | 22.20.8 | 26.6.12 | Align with chosen supported Node target, not latest blindly |
| @types/react | ^19.0.10 | 19.3.4 | — | Used |
| @types/react-dom | ^19.0.4 | 19.3.0 | — | Used |
| @vitejs/plugin-react | ^4.3.4 | 4.7.0 | 6.4.0 | Coordinate with Vite/Node compatibility |
| tailwindcss | ^4.0.9 | 4.3.5 | — | Used; no missing v3 config |
| typescript | ^5.7.3 | 5.9.3 | 7.1.2 | Strict build passes; staged compiler migration |
| vite | ^6.2.0 | 6.4.6 | 8.4.6 | Coordinate toolchain update |
| vitest | ^3.0.7 | 3.2.7 | 5.1.2 | Existing useful tests; advisory review |

Nine packages are behind registry latest; npm reports each already at its wanted version for the declared range. These are upgrade candidates, not proof that all nine are insecure. Registry checks are point-in-time results. No install or lockfile mutation was performed.

Vulnerability scan: four affected package entries, not four unique vulnerabilities or four production exploits:

| Package entry | npm severity | Applicability and action |
|---|---|---|
| @vitest/mocker | Moderate | Development dependency; mock registration/redirect issues. Current tests use node environment, not a configured browser test server. Review patched Vitest stack. [Redirect advisory](https://github.com/advisories/GHSA-82fw-gwwq-j7x9), [registration advisory](https://github.com/advisories/GHSA-qxg6-89mg-rqv8) |
| tinypool | Critical | Test-worker dependency; advisories describe prototype-pollution gadgets. No originating prototype-pollution path or production runtime reachability established here. [Worker options advisory](https://github.com/advisories/GHSA-5gmw-xhrv-c9v3), [run options advisory](https://github.com/advisories/GHSA-85c8-ppgw-ccpr) |
| vitest | Critical | Includes inherited tinypool impact and direct mocker-related advisory; do not double-count inherited issues. npm suggests 5.1.2, a major change requiring validation |
| zod | High | Runtime dependency; oversized constrained collection issue. Inspected schema validates scalar patient fields, so the vulnerable collection path was not demonstrated. Review migration to patched 4.6.6+ and validation behavior. [Zod advisory](https://github.com/advisories/GHSA-mrhx-c7xc-m3w5) |

Tooling recommendations, not installations:

| Tool | Value and timing |
|---|---|
| Vitest | Already installed; expand domain invariants and denial coverage now |
| React Testing Library + user-event + jsdom | Form, role and keyboard component tests after shared primitives are fixed |
| Playwright + @axe-core/playwright | End-to-end role journeys, six viewport widths, print and automated accessibility checks |
| ESLint with TypeScript/React Hooks/accessibility rules | Catch hook/unused/semantic regressions; introduce scoped baseline rather than massive unrelated cleanup |
| Prettier | Stable formatting once team agrees; no audit-time reformat |
| MSW | Useful when API contracts/loading/error paths exist; unnecessary for current synchronous state |
| Bundle analyzer | Temporary profiling for route/chart split; not a runtime dependency |
| CI dependency scanning | Lockfile audit, reviewed advisories, scheduled update review; do not automatically force majors |
| TypeScript | Keep strict; consider noUnused checks once baseline cleaned; add schema/runtime validation at external boundaries |

No missing dependency prevents the current frontend from building. No duplicate competing state, HTTP, icon or chart library was found. Absence of Axios is not a defect without an API requirement.

## 13. Missing Features

These **18 capability groups** are additions, distinct from fixes to existing behavior. Each entry includes intended behavior, beneficiaries, evidence of the absent/partial capability, impacts, dependencies and delivery scale. Optional future features are not represented as contractual requirements of the original demo.

| ID / category / module / priority / complexity | Capability, source evidence and proposed behavior | User / business / technical impact; dependencies |
|---|---|---|
| **G01 — Integration / Auth and data / P1 / Very Large** | Production identity, persistence and synchronization. `authSlice.ts:21–37`, `store.ts:5–10`, `clinicSlice.ts:62–78`: only local state. Add secure sign-in/session expiry/recovery, server-scoped CRUD, asynchronous loading/errors, concurrent-update handling and durable audit/backup contracts. Keep fixtures as a separate adapter | All roles gain durable shared work; client can operate beyond one tab; requires backend/auth/storage contracts, F03–F04 policies and failure tests. Password visibility belongs here if password login is chosen |
| **G02 — Patient management / Registry / P1 / Medium** | Staff demographic/profile editing and inactive status workflow. `PatientDetailPage.tsx:126–169`, `PatientsPage.tsx:71–124`; updatePatient is only used by portal contact editing. Provide permission-scoped edit with before/after review and immutable audit | Reception corrects mistakes; improves record quality; allowlisted patch schema and F04/F22 needed |
| **G03 — Data quality / Registry / P2 / Medium** | Duplicate suggestions and controlled merge. `PatientsPage.tsx:73–111` always inserts; no duplicate candidate UI. Suggest name/DOB/phone matches and allow staff to confirm distinct family members; merge only with review and stable references | Reception avoids fragmented histories; reduces repeated registration; needs identity rules, G02, relationship remapping and audit. No automatic phone-only merge |
| **G04 — Documents / Patient chart and portal / P1 / Large** | Actual PDF/image upload, authorized preview and download. `PatientDetailPage.tsx:66–80`, `domain.ts:19–27`: metadata only. Add file selection/progress/failed upload, type/size checks, safe server validation/storage and access-controlled viewer | Doctor/patient can use real reports; eliminates metadata masquerading as files; requires G01 storage and authorization. DICOM/PACS is deferred |
| **G05 — Scheduling / Appointments and portal / P1 / Large** | Doctor day/week calendar, availability, rescheduling, no-show and patient booking-request lifecycle. `AppointmentsPage.tsx:91–168` is a list with check-in/cancel only. Add slot rules and conflict feedback; request → accept/reject → scheduled visit | Front desk/patients reduce calls and collisions; needs F17, G01 concurrency and doctor schedules. Keep calendar simple for two doctors |
| **G06 — Queue efficiency / Doctor and compounder / P2 / Medium** | Quick walk-in/check-in and per-doctor token/ETA view. `QueuePage.tsx:21–102`, `CompounderDashboard.tsx:40–47` lack contextual intake/ETA. Registration can continue directly into booking/check-in; expose privacy-safe waiting position after reliable queue timing exists | Reception fewer clicks; patients understand waits; depends F15–F16/G05 and timestamped transitions. ETA must be labeled estimated |
| **G07 — Clinical productivity / EMR / P1 / Large** | Encounter workspace with draft save, unsaved-change protection, review/sign and signed-note amendment. `ConsultationsPage.tsx:33–72` immediately signs; no draft/update action. Show chart/allergies alongside a patient-pinned note and allow clinician-owned templates | Doctors avoid re-entry and accidental wrong-patient notes; clinic gains traceable amendments; needs F14–F15, G01 persistence and version control |
| **G08 — Prescribing productivity / Rx / P1 / Large** | Searchable medicines, editable/removable draft lines, clinician-managed templates/favorites, per-item routes/doses and full clinical revision. `PrescriptionsPage.tsx:281–337` offers native select and add-only lines. Display allergy/duplicate-medicine context and require review before signing | Doctors write accurate orders faster; pharmacy receives actionable instructions; needs F08–F10 and unit/catalogue model. Automated interaction recommendations require a separately validated data source, not ad hoc rules |
| **G09 — Medication follow-through / Patient and doctor / P1 / Large** | Full-course calendar, supply reconciliation, dose correction/history, stop/completion and refill-review outcomes. `MedicationSchedule` in `domain.ts:163–180` has no dispense-item linkage or stop event; UI only shows logs and a review boolean. Preserve report origin and uncertainty; never auto-renew | Patients manage schedules; doctors see trustworthy follow-through; differentiates product if reliable. Depends F11–F13, fulfillment model and explicit clinical rules |
| **G10 — Checkout / Billing and pharmacy / P1 / Large** | Itemized encounter/pharmacy invoice, discounts/tax breakdown, staff receipt print, payment reference entry and structured partial refunds. `BillingPage.tsx:54–85` creates only one consultation line; `clinicSlice.ts:376–420` does not create bill lines. Convert actual dispense lines to reviewed charges without changing stock on invoicing | Compounder reduces duplicate entry; admin can reconcile revenue; requires F07–F08, F18–F20 and ledger policy. Online gateway is optional after reliable manual collection |
| **G11 — Stock operations / Inventory / P1 / Large** | Medicine/supplier CRUD, all-batch drilldown, purchase history and reasoned adjustment/return/quarantine. `InventoryPage.tsx:142–275` shows nearest batch and supplier read-only; movement type includes Adjustment/Return but no action exists. Use auditable separate stock-event commands | Pharmacy maintains usable stock and traceability; reduces expiry loss; requires F07/F21 and clarification of AGENTS rule currently limiting deductions to dispense. Do not silently add negative-stock adjustment paths |
| **G12 — Recall operations / Follow-ups / P2 / Medium** | Filtered recall worklist, contact outcome and request acceptance linked to appointment. `FollowUpsPage.tsx:63–111` only lists/completes. Add due/overdue/doctor filters, attempted-contact notes and book action | Reception/doctor avoid missed review; improves continuity; depends F23/G05 and notification preferences |
| **G13 — Admin visibility / Reporting / P2 / Medium** | Date/doctor/payment-method reports, net collections, dues aging, no-show/wait-time and simple CSV export. `ReportsPage.tsx:9–49` has four totals and fixed chart. Derive auditable daily reconciliation rather than adding more decorative charts | Admin sees operational bottlenecks; clinic reconciles cash; requires F18–F24 and G01 dated events. Export must be permission-scoped and spreadsheet-safe |
| **G14 — Patient communication / Notifications / P2 / Large** | Preferences/consent, appointment/follow-up reminders and delivery/failed/retry states. `domain.ts:270–280` stores only read/simulated; `NotificationsPage.tsx:36–48` is manual local send. Use queued/sent/delivered/failed distinctly; preserve demo simulation mode | Patients receive useful reminders; clinic reduces no-shows; requires G01 provider contract, F05 audience rules and opt-out handling. Reminder delivery never confirms a dose |
| **G15 — Team operations / Staff / P2 / Medium** | Staff invite/create/edit, explicit role assignment and permission explanation. `StaffPage.tsx:24–74` offers only toggle and count summary. Use safe defaults and display actual capabilities; separate patient accounts from staff view | Admin can onboard/offboard a small team; reduces support dependence; requires F02/F04/G01 and audit. Custom permission-builder UI can wait |
| **G16 — Onboarding / Admin data portability / P2 / Medium** | Reviewed CSV patient/catalogue import and authorized export. No import/export service or control in patient/inventory/report modules. Preview field mapping, validation and duplicate candidates; provide row errors and downloadable results | Clinic can migrate existing registers; faster adoption; needs G01–G03/G11, ownership rules and robust validation. Backend backup/restore remains part of G01, not browser localStorage |
| **G17 — Patient usability / Portal / P2 / Medium** | Patient-friendly dose language, selected local-language labels, contact/help and accessibility acceptance. `PatientPortalPage.tsx:226–227`, `PatientPortalDetailPage.tsx:95–97,279` expose OD/BD/SOS without explanations. Render clinician-approved plain-language instructions with locale formatting | Patients better understand orders; reduces reception calls; depends F09/F27–F30 and client-approved translations. Do not machine-invent dose instructions |
| **G18 — Reliability / Offline and operational recovery / P3 / Large** | Explicit connection-loss/retry and downtime workflow; no service worker or recovery layer exists. Start with connection state, retry-safe requests and a documented downtime process; consider encrypted offline drafts only if the clinic validates a strong need | Staff can recover from connectivity loss; clinic avoids duplicate work; requires G01/idempotency and security design. Full offline synchronization is postponed, not required for demo completion |

Competitor-informed gap analysis (researched public product pages on the audit date; advertised capabilities only, not tested accounts, verified screens, quality or security guarantees):

| Reference | Publicly advertised relevant capabilities | Appropriate Nexmool response |
|---|---|---|
| MocDoc | Appointment/check-in management, outpatient case sheets, prescription, billing, reports and patient portal. [Clinic product page](https://mocdoc.com/clinic-management-software) | Build connected encounter flow, scheduling and usable record access: G04–G08, G10, G13 |
| Practo Ray | Appointment management, patient records, billing and follow-up; doctor timings and differentiated calendars are described in its help guide. [Getting started](https://help.practo.com/practo-ray/getting-started/getting-started-with-ray/) | Reliable calendar and receipt basics before adding dashboards: G05, G10, G14 |
| Clinicea | Configurable clinical workflows, automated follow-ups and patient portal access to shared records/results/bills. [Feature overview](https://clinicea.com/features) | Limited clinician-owned templates and controlled document sharing: G04, G07–G08, G12 |
| DocPulse | Integrated calendar, queue, patient management, billing/payments and pharmacy for clinics. [Clinic solution](https://docpulse.com/solutions/clinic-management-software-system/) | Close transitions between reception, doctor and dispensing; do not copy hospital modules: G05–G11 |
| OPDly | Per-doctor tokens, unified reception queue, patient waiting link and consultation access from queue. [Queue product page](https://opdly.com/features/opd-queue-management) | First enforce one active visit per doctor; then add patient-pinned queue actions and optional waiting estimates: F16, G06 |

The strongest practical differentiation is trustworthy separation of prescribed course, actual supply, expected depletion and patient-reported adherence, combined with a fast encounter-to-dispense workflow. The current implementation has the vocabulary but not yet the invariants to deliver that advantage. Avoid claiming competitive superiority before testing real clinic workflows.

## 14. Recommended Improvements

Top ten implementation outcomes, ordered by risk and dependency:

1. Enforce resource/ownership policies across shared views and every command; remove fallback patient identity (F03–F06).
2. Make dispensing atomic, expiry-aware and idempotent across revisions (F07–F08).
3. Remove fabricated clinical observations and fixed administration assumptions (F09, F14).
4. Separate prescribed/dispensed/reported quantities and implement dated schedules with honest metrics (F11–F13).
5. Pin patient and encounter context from queue through EMR, prescription and checkout (F15–F17).
6. Introduce one validated ledger for invoice, payment, refunds, tax and receipts (F18–F20).
7. Preserve full signed-order versions and explicit amendments (F10, G07–G08).
8. Fix shared dialogs, forms, keyboard behavior, contrast and print isolation (F26–F32).
9. Expand invariant/role tests and CI, review dependency advisories, and lazy-load routes (F36–F38).
10. Add production identity/API/persistence only behind agreed domain contracts and acceptance gates (F01–F02, G01).

These outcomes intentionally precede optional features. Existing primitive reuse, Tailwind tokens, feature folders, Redux Toolkit, typed hooks, simulated notifications and no-auto-renewal intent should remain.

## 15. Critical Bugs

No P0 incident is confirmed in this fictional local scope. “Critical” here means high-impact acceptance/release blockers, classified P1 under the requested priority scale. Production risk would need reassessment if real data were introduced.

| Finding | Reproduction / observed result | Required invariant |
|---|---|---|
| F03 | Source trace: doctor/compounder direct `/admin`; compounder chart EMR tab; doctor chart billing | Access must obey each displayed resource's permission, regardless of entry route |
| F04 | Reducer probe: patient actor dispenses rx-401 → Dispensed; patient usr-pat-1 confirms ms-503 belonging to pat-104 → remaining 3 to 2 | Unauthorized/foreign-row command leaves domain state unchanged and records RBAC_DENIED |
| F07 | Clone fixture, set med-1 quantity to 1, dispense five-unit order → status Dispensed, only one unit movement | Reject full dispense or explicitly record partial fulfillment; never silently complete |
| F07 | Clone fixture, set batch expiry to 2000-01-01 → quantity 64 to 59 on dispense | Expired stock is ineligible |
| F08 | Dispense rx-401, revise note as doctor, dispense again → med-1 quantity 64 to 54 | Note revision cannot renew fulfilled quantities |
| F11–F12 | Create five-day OD Rx → one log and five “actual” units before dispensing | Full dated course and independently confirmed supply |
| F14 | Source trace: blank/invalid heart rate is saved as 76 and height always 170 | Unknown stays unknown; signing cannot manufacture observations |
| F16 | Set que-2 In Consultation while que-1 active for same doctor → two active rows | Enforce chosen doctor/room concurrency policy |
| F18 | Record 1,000 against inv-604 total 600 → paidAmount 1,000 | Reject excess unless an explicit credit/advance workflow exists |
| F19 | Refund 600 on inv-601 total 934/paid 600 → display due 0 and gross paid remains 600 | Refund/credit/void policy must reconcile balance and net cash consistently |
| F05 | markAllNotificationsRead → every role's alerts become read | Only authorized recipient read state changes |

Probes used the existing TypeScript compiler's in-memory transpilation and direct reducer calls with cloned fixtures. They did not alter source, persist test cases, interact with real patients or test a backend. Additional source-derived issues have evidence in section 6; visual/print defects remain expressly unverified in a browser.

## 16. Technical Debt

Primary debt is behavioral coupling: the 723-line slice combines clinic settings, stock, payments, signed records, notifications and audit; pages know domain construction rules; financial and medication projections repeat. F34–F35 cover the canonical debt findings. Mutable arrays are acceptable at demo scale, but relationship indexing and transaction boundaries are needed before real datasets and multi-user APIs.

Prioritize removal of unreachable portal branches, shared authorization/selectors and complete domain commands over folder reshuffling. Keep cross-entity transactions explicit. Do not normalize every small settings object, introduce an event bus, add global state for every form, replace Redux without evidence, or memoize every component. Version models and runtime schemas matter more than speculative abstraction.

Documentation debt (F39) and fixture debt (F41) must be addressed alongside tests: a passing test asserting 100% adherence for no observations encodes the present design, not necessarily the intended product truth. Update expected behavior only after agreeing the new metric contract.

## 17. Implementation Roadmap

Complexities are relative engineering scope, not promised delivery dates. Fixes require user approval after this analysis-only report. Dependencies below determine sequencing; several lanes may proceed independently once contracts are agreed.

### Immediate fixes

| Priority | Issue | Recommended change | Module | Complexity | Dependencies |
|---|---|---|---|---|---|
| P1 | F03–F06 | Resource-scoped reads, actor/ownership command guards, recipient state, fail-closed identity | RBAC / portal | Large | Agree permission/action matrix |
| P1 | F07–F08 | Stock preflight, expiry eligibility, fulfillment ledger and idempotency | Dispensing | Large | F04; agree partial-fulfillment policy |
| P1 | F09, F14 | Remove fixed route/dose and fabricated vital defaults; render item instructions | Clinical | Medium–Large | Validate unknown/unit semantics with clinician |
| P1 | F18–F20 | Central ledger, bounded payment/refund and accurate receipt totals | Billing | Large | Agree refund versus credit policy |
| P1 | F37–F38 | Add regression checks for reproduced bugs; review vulnerable toolchain/Zod | Quality | Medium | Version compatibility review; no forced major upgrade |
| P2 | F39 | Correct demo/immutability/signature/production claims | Copy/docs | Small | None |

### Short-term improvements

| Priority | Issue | Recommended change | Module | Complexity | Dependencies |
|---|---|---|---|---|---|
| P1 | F10–F13 | Full Rx snapshots, supply reconciliation, calendar occurrences and shared estimates | Rx / medication | Large | Dispensing and clinical contracts |
| P1 | F15–F17, F23 | Patient-pinned encounter, scoped queue and valid booking/recall transitions | Doctor / reception | Large | Authorization and identity model |
| P1 | F21 | Real package facts and validated receipt entry | Inventory | Medium | Stock model |
| P1/P2 | F26–F33 | Form errors, accessible overlays/controls, contrast, print and recovery | Shared UI | Medium | Browser/component test setup |
| P2 | F22, F24–F25 | Better registration, truthful metrics and URL-synchronized search | Patients / reports | Medium | Agreed business metric definitions |
| P2 | F34–F36, F40–F41 | Narrow selectors, remove dead code, lazy routes and deterministic fixtures | Architecture | Large | Regression suite; preserve transaction invariants |
| P3 | F42–F43 | CSS reduced motion and compact operational density | Design | Small–Medium | Rendered screenshots and accessibility verification |

### Major feature development

| Priority | Issue | Recommended change | Module | Complexity | Dependencies |
|---|---|---|---|---|---|
| P1 | F01–F02, G01 | Production auth/session, scoped API, persistence, concurrency and durable audit | Platform | Very Large | Stable domain contracts and authorization tests |
| P1 | G02, G04 | Staff patient editing and real document storage/viewing | Patients | Large | G01; field/storage policies |
| P1 | G05, G07–G08 | Calendar, encounter drafts/signing and complete prescription editor | Clinical | Large | G01; F09–F17 |
| P1 | G09–G11 | Course follow-through, linked checkout, inventory maintenance | Medication / operations | Large | G01; fulfillment and ledger fixes |
| P2 | G03, G12–G16 | Duplicate review, recalls, reports, consented communication, staff onboarding and migration | Operations | Large | G01–G02/G05/G10–G11; provider contracts for messaging |

### Long-term enhancements

| Priority | Issue | Recommended change | Module | Complexity | Dependencies |
|---|---|---|---|---|---|
| P2 | G06 | Optional privacy-safe patient queue position/estimated wait | Queue | Medium | Reliable timestamped queue, G05 and communication policy |
| P2 | G17 | Local-language patient experience and usability studies | Portal | Medium | Complete instructions and accessibility fixes |
| P3 | G18 | Offline drafts only if validated need; otherwise basic downtime process | Reliability | Large | Secure production API, idempotency, recovery/conflict design |

Release gates: all P1 correctness findings resolved or explicitly excluded from the released feature set; no real records before G01 server enforcement; role/ownership tests across all routes/actions; coherent invoice and inventory reconciliation; clinician-approved inputs/printouts; browser checks at six widths; keyboard and assistive-technology testing; dependency advisories reviewed in deployment context. These are recommended future acceptance gates, not additional tasks performed during this audit.

## 18. Final Recommendations

Retain the existing application as a labeled fictional demo and use it to agree workflows with the client. It is a useful foundation, but broad “Done” labels should be replaced by explicit acceptance criteria. First fix permissions, clinical inputs, dispensing, schedules and money; then improve encounter continuity, shared UI accessibility and testing. Introduce real services only after those contracts are defined.

For a one-to-two-doctor clinic, prioritize fast patient lookup, walk-in booking/check-in, a patient-pinned consultation, clear prescription instructions, reliable dispensing, accurate manual collections/receipts and a simple recall list. These provide more value than extra dashboards.

Postpone full offline synchronization, automated AI clinical advice, advanced predictive analytics, a custom permission designer, extensive telephony/CRM, multi-branch administration and complex insurance workflows until demand is demonstrated. Do not add inpatient beds/wards, operating theatre management, blood bank, ICU, hospital procurement hierarchy or PACS/DICOM infrastructure for this client scope. A real PDF/image report viewer is sufficient initially.

Leave useful foundations alone: React/TypeScript, Redux Toolkit, centralized permission vocabulary, feature folders, shared primitives, mint/ink tokens, explicit simulated notifications and the prohibition on automatic prescription renewal. Approval for implementation should be based on this report and a selected roadmap phase. **No fixes or features were implemented during this audit.**
