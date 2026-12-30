# Project Overview — Nexmool Clinic ERP

## 1. Summary

**Nexmool Clinic ERP** is a frontend-only TypeScript + React application modeling an integrated **Outpatient Clinic Management ERP** for independent 1–2 doctor clinics. It connects front-desk reception, physician consultations, pharmacy batch dispensing, billing/refunds, and a patient self-service portal through a single synchronized in-memory Redux Toolkit store.

> **Scope Notice:** Per current repository implementation, there is **no backend server, no database, and no external messaging/payment gateway**. All data originates from fictional seed records in `src/data/seedData.ts`, and all notifications are marked `simulated: true`.

---

## 2. Problem Statement

Independent outpatient clinics frequently run on disconnected paper registers, spreadsheets, and ad-hoc phone calls across four distinct actors:

1. **Clinic Admin** — Needs financial collection visibility, stock alerts, staff access control, and audit trails.
2. **Doctor** — Needs a live waiting queue, allergy visibility, unfabricated vitals, fast EMR signing, and safe prescription revisions.
3. **Compounder / Reception** — Needs patient registration, token generation, billing, FEFO dispensing, and stock management without being able to modify doctor-signed clinical records.
4. **Patient** — Needs clear medication schedules, refill warnings, printable prescriptions, lab/imaging reports, and itemized receipts.

---

## 3. Target Users & Current Status

| Persona | Default Route | Status in Current Repo |
| --- | --- | --- |
| Super Admin (`super_admin`) | `/admin` | Implemented (shares `/admin` UI; no dedicated login card) |
| Clinic Admin (`admin`) | `/admin` | Implemented (demo login card) |
| Doctor (`doctor`) | `/doctor` | Implemented (demo login card) |
| Compounder / Reception (`compounder`) | `/compounder` | Implemented (demo login card) |
| Patient (`patient`) | `/portal` | Implemented (demo login card for Rahul Sharma, `pat-101`) |

---

## 4. Key Principles Enforced in Code

- **Strict TypeScript** (`tsc -b --noEmit` zero errors).
- **Defense-in-depth RBAC (frontend scope):** `resource:action:scope` enforced on routes, UI controls, and Redux reducers.
- **Medication safety separation:** Course duration, expected supply depletion, actual remaining units (`null` when unconfirmed), and patient-reported adherence (`null` when unreported) are kept strictly separate.
- **No auto-renewal & no assumed consumption:** Delivering a reminder never marks a dose taken; low supply only triggers clinician review.
- **FEFO inventory integrity:** Batch stock is deducted only on `dispensePrescription` using non-expired, non-quarantined batches sorted by earliest expiry date.
- **Single-source financial reconciliation:** `getInvoiceLedgerSummary()` derives net collected, refundable amount, balance due, and status from immutable payment and refund arrays.
- **No real patient data:** All seed records are fictional (`Rahul Sharma` end-to-end demo journey).

---

## 5. Related Documents

- [ARCHITECTURE.md](./ARCHITECTURE.md)
- [SYSTEM_DESIGN.md](./SYSTEM_DESIGN.md)
- [MODULES_AND_FEATURES.md](./MODULES_AND_FEATURES.md)
- [KNOWN_LIMITATIONS.md](./KNOWN_LIMITATIONS.md)
