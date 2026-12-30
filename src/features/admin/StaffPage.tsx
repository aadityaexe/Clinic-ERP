import React from 'react';
import { ShieldCheck } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { toggleStaffActive } from '@/features/clinic/clinicSlice';
import { ROLE_CONFIG } from '@/permissions/permissions';
import { usePermission } from '@/permissions/usePermission';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card } from '@/components/common';
import { getInitials } from '@/utils/formatters';

export const StaffPage: React.FC = () => {
  const { staff } = useAppSelector((s) => s.clinic);
  const { actor, can } = usePermission();
  const dispatch = useAppDispatch();

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Access Control"
        title="Staff & RBAC"
        description="Manage clinic team accounts and inspect the granular resource:action:scope permission matrix."
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {staff.map((member) => (
          <Card key={member.id} padding="md" className="space-y-4">
            <div className="flex items-start gap-3">
              <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-sm font-bold ${member.avatarColor}`}>
                {getInitials(member.name)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-sm text-ink-950 truncate">{member.name}</div>
                <div className="text-xs text-text-secondary truncate">{member.title}</div>
                <div className="text-caption text-text-muted truncate">{member.email}</div>
              </div>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-border-subtle">
              <div className="flex items-center gap-1.5">
                <Badge tone="dark">{ROLE_CONFIG[member.role].label}</Badge>
                <Badge tone={member.active ? 'mint' : 'danger'} dot>
                  {member.active ? 'Active' : 'Disabled'}
                </Badge>
              </div>
              {can('staff:write:clinic') && member.id !== actor.id && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => dispatch(toggleStaffActive({ id: member.id, actor }))}
                >
                  {member.active ? 'Disable' : 'Enable'}
                </Button>
              )}
            </div>
          </Card>
        ))}
      </div>

      {/* Role Matrix Summary */}
      <Card padding="lg" className="space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-mint-700" />
          <h2 className="font-display text-lg font-bold text-ink-950">Granular Permission Summary</h2>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
          {Object.values(ROLE_CONFIG).map((rc) => (
            <div key={rc.role} className="rounded-2xl border border-border-subtle bg-bg-primary/60 p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm text-ink-950">{rc.label}</span>
                <Badge tone="mint">{rc.permissions.length} perms</Badge>
              </div>
              <p className="text-xs text-text-secondary leading-relaxed">{rc.description}</p>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
