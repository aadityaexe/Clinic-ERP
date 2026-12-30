import type { UserRole } from '@/types/domain';

/**
 * Granular RBAC permission format: resource:action:scope
 * Examples:
 * - dashboard:admin:clinic (admin/super_admin only — prevents doctors/compounders opening /admin)
 * - patients:update:own (patient updating own contact info)
 * - medications:report:own (patient self-reporting own dose taken/skipped)
 */
export type Permission =
  | 'dashboard:admin:clinic'
  | 'dashboard:read:clinic'
  | 'dashboard:read:own'
  | 'patients:read:clinic'
  | 'patients:read:own'
  | 'patients:write:clinic'
  | 'patients:update:own'
  | 'appointments:read:clinic'
  | 'appointments:read:own'
  | 'appointments:write:clinic'
  | 'appointments:request:own'
  | 'queue:read:clinic'
  | 'queue:write:clinic'
  | 'consultations:read:clinic'
  | 'consultations:write:clinic'
  | 'prescriptions:read:clinic'
  | 'prescriptions:read:own'
  | 'prescriptions:write:clinic'
  | 'prescriptions:dispense:clinic'
  | 'medications:read:clinic'
  | 'medications:read:own'
  | 'medications:write:own'
  | 'medications:report:own'
  | 'medications:review:clinic'
  | 'billing:read:clinic'
  | 'billing:read:own'
  | 'billing:write:clinic'
  | 'billing:refund:clinic'
  | 'payments:intent:own'
  | 'inventory:read:clinic'
  | 'inventory:write:clinic'
  | 'followups:read:clinic'
  | 'followups:read:own'
  | 'followups:write:clinic'
  | 'followups:request:own'
  | 'notifications:read:own'
  | 'notifications:send:clinic'
  | 'reports:read:clinic'
  | 'staff:read:clinic'
  | 'staff:write:clinic'
  | 'audit:read:clinic'
  | 'settings:read:clinic'
  | 'settings:write:clinic';

export interface RoleDefinition {
  role: UserRole;
  label: string;
  description: string;
  defaultRoute: string;
  permissions: Permission[];
}

export const ROLE_CONFIG: Record<UserRole, RoleDefinition> = {
  super_admin: {
    role: 'super_admin',
    label: 'Super Admin',
    description: 'Technical deployment administrator with platform-wide access.',
    defaultRoute: '/admin',
    permissions: [
      'dashboard:admin:clinic',
      'dashboard:read:clinic',
      'patients:read:clinic',
      'patients:write:clinic',
      'appointments:read:clinic',
      'appointments:write:clinic',
      'queue:read:clinic',
      'queue:write:clinic',
      'consultations:read:clinic',
      'prescriptions:read:clinic',
      'medications:read:clinic',
      'billing:read:clinic',
      'inventory:read:clinic',
      'inventory:write:clinic',
      'followups:read:clinic',
      'notifications:read:own',
      'notifications:send:clinic',
      'reports:read:clinic',
      'staff:read:clinic',
      'staff:write:clinic',
      'audit:read:clinic',
      'settings:read:clinic',
      'settings:write:clinic',
    ],
  },
  admin: {
    role: 'admin',
    label: 'Clinic Admin',
    description: 'Full operational visibility, staff & role management, financials, and audit logs.',
    defaultRoute: '/admin',
    permissions: [
      'dashboard:admin:clinic',
      'dashboard:read:clinic',
      'patients:read:clinic',
      'patients:write:clinic',
      'appointments:read:clinic',
      'appointments:write:clinic',
      'queue:read:clinic',
      'queue:write:clinic',
      'consultations:read:clinic',
      'prescriptions:read:clinic',
      'medications:read:clinic',
      'medications:review:clinic',
      'billing:read:clinic',
      'billing:write:clinic',
      'billing:refund:clinic',
      'inventory:read:clinic',
      'inventory:write:clinic',
      'followups:read:clinic',
      'followups:write:clinic',
      'notifications:read:own',
      'notifications:send:clinic',
      'reports:read:clinic',
      'staff:read:clinic',
      'staff:write:clinic',
      'audit:read:clinic',
      'settings:read:clinic',
      'settings:write:clinic',
    ],
  },
  doctor: {
    role: 'doctor',
    label: 'Doctor',
    description: 'Clinical care, EMR, diagnosis, prescriptions, revisions, and medication monitoring.',
    defaultRoute: '/doctor',
    permissions: [
      'dashboard:read:clinic',
      'patients:read:clinic',
      'patients:write:clinic',
      'appointments:read:clinic',
      'appointments:write:clinic',
      'queue:read:clinic',
      'queue:write:clinic',
      'consultations:read:clinic',
      'consultations:write:clinic',
      'prescriptions:read:clinic',
      'prescriptions:write:clinic',
      'medications:read:clinic',
      'medications:review:clinic',
      'followups:read:clinic',
      'followups:write:clinic',
      'notifications:read:own',
      'reports:read:clinic',
    ],
  },
  compounder: {
    role: 'compounder',
    label: 'Compounder / Reception',
    description:
      'Registration, appointments, queue check-in, billing, dispensing & inventory. Cannot alter clinical notes or prescriptions.',
    defaultRoute: '/compounder',
    permissions: [
      'dashboard:read:clinic',
      'patients:read:clinic',
      'patients:write:clinic',
      'appointments:read:clinic',
      'appointments:write:clinic',
      'queue:read:clinic',
      'queue:write:clinic',
      'prescriptions:read:clinic',
      'prescriptions:dispense:clinic',
      'billing:read:clinic',
      'billing:write:clinic',
      'inventory:read:clinic',
      'inventory:write:clinic',
      'followups:read:clinic',
      'followups:write:clinic',
      'notifications:read:own',
      'notifications:send:clinic',
    ],
  },
  patient: {
    role: 'patient',
    label: 'Patient',
    description: 'Self-service portal for own records, prescriptions, dose reminders, and bills.',
    defaultRoute: '/portal',
    permissions: [
      'dashboard:read:own',
      'patients:read:own',
      'patients:update:own',
      'appointments:read:own',
      'appointments:request:own',
      'prescriptions:read:own',
      'medications:read:own',
      'medications:write:own',
      'medications:report:own',
      'billing:read:own',
      'payments:intent:own',
      'followups:read:own',
      'followups:request:own',
      'notifications:read:own',
    ],
  },
};

export function hasPermission(role: UserRole | undefined, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_CONFIG[role]?.permissions.includes(permission) ?? false;
}

export function hasAnyPermission(role: UserRole | undefined, permissions: Permission[]): boolean {
  if (!role) return false;
  return permissions.some((p) => hasPermission(role, p));
}
