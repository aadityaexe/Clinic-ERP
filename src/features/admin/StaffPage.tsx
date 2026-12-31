import React, { useState } from 'react';
import { Edit3, KeyRound, Plus, ShieldCheck } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import {
  addStaffMember,
  resetStaffPassword,
  toggleStaffActive,
  updateStaffMember,
} from '@/features/clinic/clinicSlice';
import { ROLE_CONFIG } from '@/permissions/permissions';
import { usePermission } from '@/permissions/usePermission';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, Input, Modal, Select } from '@/components/common';
import { formatDateTime, generateId, getInitials } from '@/utils/formatters';
import type { UserAccount, UserRole } from '@/types/domain';

export const StaffPage: React.FC = () => {
  const { staff } = useAppSelector((s) => s.clinic);
  const { actor, can } = usePermission();
  const dispatch = useAppDispatch();

  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<UserAccount | null>(null);
  const [resetNotice, setResetNotice] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: '',
    email: '',
    role: 'doctor' as UserRole,
    title: '',
    department: 'General Medicine',
    phone: '',
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) {
      setFormError('Name and email are required.');
      return;
    }
    setFormError(null);
    dispatch(
      addStaffMember({
        actor,
        member: {
          id: generateId('usr').toLowerCase(),
          name: form.name.trim(),
          email: form.email.trim().toLowerCase(),
          role: form.role,
          title: form.title.trim() || ROLE_CONFIG[form.role].label,
          department: form.department.trim() || undefined,
          phone: form.phone.trim() || '+91 98000 00000',
          avatarColor: form.role === 'doctor' ? 'bg-mint-300 text-ink-950' : 'bg-ink-950 text-mint-300',
          active: true,
          lastLoginAt: new Date().toISOString(),
        },
      })
    );
    setForm({ name: '', email: '', role: 'doctor', title: '', department: 'General Medicine', phone: '' });
    setAddOpen(false);
  };

  const handleEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || !form.name.trim()) {
      setFormError('Name is required.');
      return;
    }
    setFormError(null);
    dispatch(
      updateStaffMember({
        id: editTarget.id,
        actor,
        patch: {
          name: form.name.trim(),
          role: form.role,
          title: form.title.trim() || editTarget.title,
          department: form.department.trim() || undefined,
          phone: form.phone.trim() || editTarget.phone,
        },
      })
    );
    setEditTarget(null);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Access Control"
        title="Staff & RBAC"
        description="Manage clinic team accounts and inspect the granular resource:action:scope permission matrix."
        actions={
          can('staff:write:clinic') && (
            <Button
              variant="primary"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => {
                setForm({ name: '', email: '', role: 'doctor', title: '', department: 'General Medicine', phone: '' });
                setFormError(null);
                setAddOpen(true);
              }}
            >
              Add Staff
            </Button>
          )
        }
      />

      {resetNotice && (
        <div role="status" className="rounded-xl border border-mint-200 bg-mint-50 px-3.5 py-2 text-xs font-medium text-mint-700">
          ✓ {resetNotice}
        </div>
      )}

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
                {member.passwordResetAt && (
                  <div className="text-caption text-status-warning mt-0.5">
                    Reset triggered: {formatDateTime(member.passwordResetAt)}
                  </div>
                )}
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border-subtle">
              <div className="flex items-center gap-1.5">
                <Badge tone="dark">{ROLE_CONFIG[member.role].label}</Badge>
                <Badge tone={member.active ? 'mint' : 'danger'} dot>
                  {member.active ? 'Active' : 'Disabled'}
                </Badge>
              </div>
              {can('staff:write:clinic') && (
                <div className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                    onClick={() => {
                      setEditTarget(member);
                      setForm({
                        name: member.name,
                        email: member.email,
                        role: member.role,
                        title: member.title,
                        department: member.department ?? '',
                        phone: member.phone,
                      });
                      setFormError(null);
                    }}
                  >
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    leftIcon={<KeyRound className="h-3.5 w-3.5" />}
                    onClick={() => {
                      dispatch(resetStaffPassword({ id: member.id, actor }));
                      setResetNotice(
                        `Simulated password reset recorded for ${member.name} (${member.email}). No real email sent in demo mode.`
                      );
                      setTimeout(() => setResetNotice(null), 5000);
                    }}
                  >
                    Reset
                  </Button>
                  {member.id !== actor.id && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => dispatch(toggleStaffActive({ id: member.id, actor }))}
                    >
                      {member.active ? 'Disable' : 'Enable'}
                    </Button>
                  )}
                </div>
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

      {/* Add Staff Modal */}
      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Staff Account"
        description="Creates a demo clinic account in session state (no backend password storage)."
        footer={
          <>
            <Button variant="ghost" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button type="submit" form="add-staff-form" variant="primary">Add Account</Button>
          </>
        }
      >
        <form id="add-staff-form" onSubmit={handleAdd} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {formError && (
            <div role="alert" className="sm:col-span-2 rounded-xl bg-status-danger-bg px-3 py-2 text-xs font-medium text-status-danger">
              {formError}
            </div>
          )}
          <Input label="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Input label="Email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <Select
            label="Role"
            value={form.role}
            options={(['admin', 'doctor', 'super_admin'] as UserRole[]).map((r) => ({
              value: r,
              label: ROLE_CONFIG[r].label,
            }))}
            onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
          />
          <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <Input label="Designation / Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <Input label="Department" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
        </form>
      </Modal>

      {/* Edit Staff Modal */}
      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title={`Edit Staff · ${editTarget?.name ?? ''}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button type="submit" form="edit-staff-form" variant="primary">Save Changes</Button>
          </>
        }
      >
        <form id="edit-staff-form" onSubmit={handleEdit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {formError && (
            <div role="alert" className="sm:col-span-2 rounded-xl bg-status-danger-bg px-3 py-2 text-xs font-medium text-status-danger">
              {formError}
            </div>
          )}
          <Input label="Full Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <Select
            label="Role"
            value={form.role}
            options={(['admin', 'doctor', 'super_admin', 'patient'] as UserRole[]).map((r) => ({
              value: r,
              label: ROLE_CONFIG[r].label,
            }))}
            onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })}
          />
          <Input label="Designation / Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
          <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <div className="sm:col-span-2">
            <Input label="Department" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
          </div>
        </form>
      </Modal>
    </div>
  );
};
