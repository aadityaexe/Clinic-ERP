# API Documentation — Nexmool Clinic ERP

## Status: No Backend or HTTP API Implemented

This repository is a **frontend-only React SPA**. There are:
- **No REST/GraphQL/tRPC endpoints**
- **No Express/Fastify/NestJS/Django backend**
- **No webhooks, rate limiters, or live external integrations**
- **No environment-configured API base URLs**

All data operations go through Redux Toolkit actions in [src/features/clinic/clinicSlice.ts](../src/features/clinic/clinicSlice.ts) and [src/features/auth/authSlice.ts](../src/features/auth/authSlice.ts).

---

## Frontend Data-Access Boundary (Action Catalog)

### Auth Slice (`src/features/auth/authSlice.ts`)
| Action | Purpose |
| --- | --- |
| `loginAsUser(UserAccount)` | Sets session if `active === true` |
| `loginByRole(UserRole)` | Finds first active seeded user for role |
| `clearLoginError()` | Clears login error banner |
| `logout()` | Clears session state |

### Clinic Slice (`src/features/clinic/clinicSlice.ts`)
| Domain | Actions |
| --- | --- |
| **Errors** | `clearClinicError` |
| **Patients** | `addPatient`, `updatePatient`, `addPatientDocument` |
| **Appointments & Queue** | `addAppointment`, `updateAppointmentStatus`, `updateQueueStatus` |
| **Consultations** | `addConsultation` |
| **Prescriptions** | `createPrescription`, `revisePrescription`, `dispensePrescription` |
| **Medications** | `logDoseConfirmation`, `markRefillReviewed` |
| **Billing** | `createInvoice`, `recordPayment`, `refundInvoice` |
| **Inventory** | `addStockPurchase` |
| **Follow-ups** | `addFollowUp`, `updateFollowUpStatus` |
| **Notifications** | `markNotificationRead`, `markAllNotificationsRead`, `sendPatientReminderPreview`, `sendSimulatedNotification` |
| **Governance** | `toggleStaffActive`, `updateSettings`, `recordAuditEvent`, `resetDemoData` |

---

## Future External Integrations (Not Yet Implemented)

- **Authentication:** OAuth2/OIDC or HttpOnly session cookie API
- **Persistence:** PostgreSQL REST/tRPC API mirroring the actions above
- **Messaging:** WhatsApp Business API / SMS provider
- **Payments:** Razorpay / Stripe checkout + signed webhook verification
- **File Storage:** S3-compatible encrypted bucket with signed download URLs
