# Queue State Machine — Nexmool Clinic ERP

Implemented centrally in `src/utils/queueStateMachine.ts` and enforced in `src/features/clinic/clinicSlice.ts`.

## Statuses

| Status | Meaning | Terminal? |
|---|---|---|
| `Waiting` | Checked in and waiting to be called | No |
| `Called` | Called by doctor / front desk; ready to enter room | No |
| `In Consultation` | Active consultation in progress (max 1 per doctor/date) | No |
| `Skipped` | Temporarily skipped with reason | No |
| `No Show` | Did not attend when called (reason required) | No (explicit reactivation only) |
| `Completed` | Consultation finished; preserved in history | Yes |
| `Cancelled` | Queue entry cancelled with reason; preserved in history | Yes |

## Allowed Transitions

| From | Allowed Targets |
|---|---|
| `Waiting` | `Called`, `Skipped`, `No Show`, `Cancelled` |
| `Called` | `In Consultation`, `Waiting`, `Skipped`, `No Show`, `Cancelled` |
| `In Consultation` | `Completed` |
| `Skipped` | `Waiting`, `Called`, `No Show`, `Cancelled` |
| `No Show` | `Waiting` (explicit authorized reactivation) |
| `Completed` | *(none)* |
| `Cancelled` | *(none)* |

## Role Rules

- **Patient:** Blocked from all queue status mutations (`RBAC_DENIED` logged).
- **Admin / Super Admin:** Check in appointments, add walk-ins, call, skip, mark no-show, cancel, reactivate. Cannot move entries to `In Consultation` or `Completed`.
- **Doctor:** All front-desk calling actions for own queue, plus `In Consultation` and `Completed` (blocked from claiming another doctor's assigned patient).
