import React from 'react';
import { Link, Navigate } from 'react-router-dom';
import { ShieldAlert, UserX } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { logout } from '@/features/auth/authSlice';
import { hasPermission, ROLE_CONFIG, type Permission } from '@/permissions/permissions';
import { Card, Button } from '@/components/common';

export const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const user = useAppSelector((s) => s.auth.currentUser);
  const staffRecord = useAppSelector((s) =>
    user ? s.clinic.staff.find((st) => st.id === user.id) : undefined
  );
  const dispatch = useAppDispatch();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // F02: Single source of truth check — block access immediately if account is deactivated.
  if (staffRecord && !staffRecord.active) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg-primary p-6">
        <Card className="mx-auto max-w-md text-center space-y-4" padding="lg">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-status-danger-bg text-status-danger">
            <UserX className="h-6 w-6" />
          </div>
          <h1 className="font-display text-xl font-bold text-ink-950">Account Deactivated</h1>
          <p className="text-sm text-text-secondary">
            The account for <strong className="text-ink-950">{user.name}</strong> has been disabled. Contact a clinic administrator to restore access.
          </p>
          <Button variant="primary" onClick={() => dispatch(logout())}>
            Return to Sign In
          </Button>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
};

export interface PermissionGuardProps {
  permission: Permission;
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export const PermissionGuard: React.FC<PermissionGuardProps> = ({
  permission,
  children,
  fallback,
}) => {
  const user = useAppSelector((s) => s.auth.currentUser);
  if (!user || !hasPermission(user.role, permission)) {
    if (fallback !== undefined) return <>{fallback}</>;
    const home = user ? ROLE_CONFIG[user.role].defaultRoute : '/login';
    return (
      <div className="py-12">
        <Card className="mx-auto max-w-lg text-center" padding="lg">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-status-warning-bg text-status-warning">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h2 className="font-display text-xl font-bold text-ink-950">Access Restricted</h2>
          <p className="mt-2 text-sm text-text-secondary">
            Your current role (<strong className="text-ink-950">{user ? ROLE_CONFIG[user.role].label : 'Guest'}</strong>) does not have the{' '}
            <code className="rounded bg-ink-100 px-1.5 py-0.5 text-xs">{permission}</code> permission.
          </p>
          <div className="mt-6">
            <Link
              to={home}
              className="inline-flex h-10 items-center justify-center rounded-full bg-ink-950 px-5 text-sm font-medium text-white transition-colors hover:bg-ink-800"
            >
              Return to my workspace
            </Link>
          </div>
        </Card>
      </div>
    );
  }
  return <>{children}</>;
};
