import { Suspense, lazy, useLayoutEffect } from 'react';
import { createBrowserRouter, Outlet, useLocation } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { NotFoundPage } from '@/components/layout/NotFoundPage';
import { ProtectedRoute, PermissionGuard } from '@/auth/PermissionGuard';
import { LoginPage } from '@/features/auth/LoginPage';
import { HomePage } from '@/features/home/HomePage';

function RootLayout() {
  const { pathname, hash } = useLocation();

  useLayoutEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
  }, []);

  useLayoutEffect(() => {
    if (hash) {
      const target = document.querySelector(hash);
      if (target) {
        target.scrollIntoView({ behavior: 'auto' });
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  }, [pathname, hash]);

  return <Outlet />;
}

// F36: Lazy-load feature routes to split the initial bundle.
const AdminDashboard = lazy(() =>
  import('@/features/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const DoctorDashboard = lazy(() =>
  import('@/features/doctor/DoctorDashboard').then((m) => ({ default: m.DoctorDashboard }))
);
const CompounderDashboard = lazy(() =>
  import('@/features/compounder/CompounderDashboard').then((m) => ({
    default: m.CompounderDashboard,
  }))
);
const PatientPortalPage = lazy(() =>
  import('@/features/patientPortal/PatientPortalPage').then((m) => ({
    default: m.PatientPortalPage,
  }))
);
const PatientPortalDetailPage = lazy(() =>
  import('@/features/patientPortal/PatientPortalDetailPage').then((m) => ({
    default: m.PatientPortalDetailPage,
  }))
);
const PatientsPage = lazy(() =>
  import('@/features/patients/PatientsPage').then((m) => ({ default: m.PatientsPage }))
);
const PatientDetailPage = lazy(() =>
  import('@/features/patients/PatientDetailPage').then((m) => ({
    default: m.PatientDetailPage,
  }))
);
const AppointmentsPage = lazy(() =>
  import('@/features/appointments/AppointmentsPage').then((m) => ({
    default: m.AppointmentsPage,
  }))
);
const QueuePage = lazy(() =>
  import('@/features/queue/QueuePage').then((m) => ({ default: m.QueuePage }))
);
const ConsultationsPage = lazy(() =>
  import('@/features/consultations/ConsultationsPage').then((m) => ({
    default: m.ConsultationsPage,
  }))
);
const PrescriptionsPage = lazy(() =>
  import('@/features/prescriptions/PrescriptionsPage').then((m) => ({
    default: m.PrescriptionsPage,
  }))
);
const MedicationsPage = lazy(() =>
  import('@/features/medications/MedicationsPage').then((m) => ({ default: m.MedicationsPage }))
);
const BillingPage = lazy(() =>
  import('@/features/billing/BillingPage').then((m) => ({ default: m.BillingPage }))
);
const InventoryPage = lazy(() =>
  import('@/features/inventory/InventoryPage').then((m) => ({ default: m.InventoryPage }))
);
const FollowUpsPage = lazy(() =>
  import('@/features/followups/FollowUpsPage').then((m) => ({ default: m.FollowUpsPage }))
);
const NotificationsPage = lazy(() =>
  import('@/features/notifications/NotificationsPage').then((m) => ({
    default: m.NotificationsPage,
  }))
);
const ReportsPage = lazy(() =>
  import('@/features/reports/ReportsPage').then((m) => ({ default: m.ReportsPage }))
);
const StaffPage = lazy(() =>
  import('@/features/admin/StaffPage').then((m) => ({ default: m.StaffPage }))
);
const AuditLogsPage = lazy(() =>
  import('@/features/audit/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage }))
);
const SettingsPage = lazy(() =>
  import('@/features/admin/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);

function RouteFallback() {
  return (
    <div className="flex min-h-[40vh] items-center justify-center text-sm text-text-muted">
      Loading workspace…
    </div>
  );
}

const wrap = (node: React.ReactNode) => (
  <Suspense fallback={<RouteFallback />}>{node}</Suspense>
);

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      {
        path: '/',
        element: <HomePage />,
      },
      {
        path: '/login',
        element: <LoginPage />,
      },
      {
        path: '/',
        element: (
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        ),
        children: [
      {
        path: 'admin',
        element: (
          // F03: Explicitly restrict /admin to admin/super_admin via dashboard:admin:clinic.
          <PermissionGuard permission="dashboard:admin:clinic">
            {wrap(<AdminDashboard />)}
          </PermissionGuard>
        ),
      },
      {
        path: 'doctor',
        element: (
          <PermissionGuard permission="consultations:write:clinic">
            {wrap(<DoctorDashboard />)}
          </PermissionGuard>
        ),
      },
      {
        path: 'compounder',
        element: (
          <PermissionGuard permission="prescriptions:dispense:clinic">
            {wrap(<CompounderDashboard />)}
          </PermissionGuard>
        ),
      },
      {
        path: 'portal',
        element: (
          <PermissionGuard permission="dashboard:read:own">
            {wrap(<PatientPortalPage />)}
          </PermissionGuard>
        ),
      },
      {
        path: 'portal/:section',
        element: (
          <PermissionGuard permission="dashboard:read:own">
            {wrap(<PatientPortalPage />)}
          </PermissionGuard>
        ),
      },
      {
        path: 'portal/:section/:itemId',
        element: (
          <PermissionGuard permission="dashboard:read:own">
            {wrap(<PatientPortalDetailPage />)}
          </PermissionGuard>
        ),
      },
      {
        path: 'patients',
        element: (
          <PermissionGuard permission="patients:read:clinic">
            {wrap(<PatientsPage />)}
          </PermissionGuard>
        ),
      },
      {
        path: 'patients/:id',
        element: (
          <PermissionGuard permission="patients:read:clinic">
            {wrap(<PatientDetailPage />)}
          </PermissionGuard>
        ),
      },
      {
        path: 'appointments',
        element: (
          <PermissionGuard permission="appointments:read:clinic">
            {wrap(<AppointmentsPage />)}
          </PermissionGuard>
        ),
      },
      {
        path: 'queue',
        element: (
          <PermissionGuard permission="queue:read:clinic">
            {wrap(<QueuePage />)}
          </PermissionGuard>
        ),
      },
      {
        path: 'consultations',
        element: (
          <PermissionGuard permission="consultations:read:clinic">
            {wrap(<ConsultationsPage />)}
          </PermissionGuard>
        ),
      },
      {
        path: 'prescriptions',
        element: (
          <PermissionGuard permission="prescriptions:read:clinic">
            {wrap(<PrescriptionsPage />)}
          </PermissionGuard>
        ),
      },
      {
        path: 'medications',
        element: (
          <PermissionGuard permission="medications:read:clinic">
            {wrap(<MedicationsPage />)}
          </PermissionGuard>
        ),
      },
      {
        path: 'billing',
        element: (
          <PermissionGuard permission="billing:read:clinic">
            {wrap(<BillingPage />)}
          </PermissionGuard>
        ),
      },
      {
        path: 'inventory',
        element: (
          <PermissionGuard permission="inventory:read:clinic">
            {wrap(<InventoryPage />)}
          </PermissionGuard>
        ),
      },
      {
        path: 'followups',
        element: (
          <PermissionGuard permission="followups:read:clinic">
            {wrap(<FollowUpsPage />)}
          </PermissionGuard>
        ),
      },
      {
        path: 'notifications',
        element: (
          <PermissionGuard permission="notifications:read:own">
            {wrap(<NotificationsPage />)}
          </PermissionGuard>
        ),
      },
      {
        path: 'reports',
        element: (
          <PermissionGuard permission="reports:read:clinic">
            {wrap(<ReportsPage />)}
          </PermissionGuard>
        ),
      },
      {
        path: 'staff',
        element: (
          <PermissionGuard permission="staff:read:clinic">
            {wrap(<StaffPage />)}
          </PermissionGuard>
        ),
      },
      {
        path: 'audit',
        element: (
          <PermissionGuard permission="audit:read:clinic">
            {wrap(<AuditLogsPage />)}
          </PermissionGuard>
        ),
      },
      {
        path: 'settings',
        element: (
          <PermissionGuard permission="settings:read:clinic">
            {wrap(<SettingsPage />)}
          </PermissionGuard>
        ),
      },
      {
        path: '*',
        element: <NotFoundPage />,
      },
    ],
  },
  {
    path: '*',
    element: <NotFoundPage />,
  },
    ],
  },
]);
