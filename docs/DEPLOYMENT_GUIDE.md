# Deployment Guide — Nexmool Clinic ERP

## 1. Current Deployment Capability (Static SPA)

This repository builds into a static client-side bundle in `dist/`.

- **Hosting Config:** [vercel.json](../vercel.json) rewrites all routes (`/(.*)`) to `/index.html` so React Router deep links (`/admin`, `/patients/pat-101`, `/portal/medications`) work cleanly on refresh.
- **Build Command:** `npm run build` (`tsc -b && vite build`)
- **Output Directory:** `dist`
- **Environment Variables Required:** None (current frontend-only demo)

### Deploying to Vercel

1. Connect the repository to Vercel.
2. Confirm settings:
   - Framework Preset: **Vite**
   - Build Command: `npm run build`
   - Output Directory: `dist`
3. Deploy — `vercel.json` handles SPA fallback routing automatically.

### Previewing Production Build Locally

```bash
npm run build && npm run preview
```

---

## 2. Production Operations Checklist (Not Yet Implemented)

Before using this system with **real patients**, deploy the following infrastructure outside this frontend repo:

- [ ] Dedicated backend API with server-side RBAC and authentication (HttpOnly cookies + MFA)
- [ ] Managed PostgreSQL database with automated daily backups and point-in-time recovery
- [ ] Encrypted object storage (S3/R2/GCS) for real lab/imaging uploads
- [ ] Approved WhatsApp Business API / SMS gateway replacing `simulated: true`
- [ ] Payment gateway with verified server-side webhooks
- [ ] Error monitoring (e.g., Sentry), structured server logs, and uptime health checks
- [ ] Custom domain with HTTPS/TLS and security headers (CSP, HSTS, X-Frame-Options)
- [ ] Compliance/legal review for healthcare data privacy in target jurisdiction
