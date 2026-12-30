import { useAppSelector } from '@/app/hooks';
import { hasAnyPermission, hasPermission, type Permission } from '@/permissions/permissions';

export function usePermission() {
  const user = useAppSelector((s) => s.auth.currentUser);
  return {
    user,
    role: user?.role,
    can: (permission: Permission) => hasPermission(user?.role, permission),
    canAny: (permissions: Permission[]) => hasAnyPermission(user?.role, permissions),
    actor: user
      ? { id: user.id, name: user.name, role: user.role }
      : { id: 'anon', name: 'Guest', role: 'patient' as const },
  };
}
