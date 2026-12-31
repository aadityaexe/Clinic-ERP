# Queue & Token Workflow — Nexmool Clinic ERP

## End-to-End Outpatient Flow

```text
Patient Arrives
  → Search existing patient OR register new patient
  → Check in scheduled appointment OR add walk-in (no fake appointment created)
  → Token generated (unique per doctor + service date) → Status: Waiting
  → Doctor clicks "Call Next Patient" (or manual Call) → Status: Called
  → Doctor starts consultation → Status: In Consultation (max 1 active per doctor)
  → Full-page Consultation Desk (Overview, EMR History, Old Rx, Reports, Follow-ups)
  → Doctor marks consultation complete → Status: Completed (token preserved in history)
```

## Key Operational Principles

1. **Walk-in without fake appointments:** Walk-in entries set `visitType: 'Walk-in'` and leave `appointmentId` undefined.
2. **Separate Rx and Completion:** Saving a prescription never marks the queue entry as `Completed`.
3. **Predictable ordering:** `Emergency` → `Urgent` → `Senior` → `Normal`, then FIFO by ascending `tokenNumber`.
4. **Cross-module consistency:** All views (`QueuePage`, `DoctorDashboard`, `AppointmentsPage`, `AdminDashboard`) read directly from the single Redux `state.clinic.queue` slice.
5. **Demo vs Production Boundary:** Frontend token generation and locking are demo-safe for single-tab use. Production multi-device deployments require atomic server-side transactions.
