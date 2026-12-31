import React, { useState } from 'react';
import { Check, Save } from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { updateSettings } from '@/features/clinic/clinicSlice';
import { usePermission } from '@/permissions/usePermission';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, Input } from '@/components/common';

export const SettingsPage: React.FC = () => {
  const settings = useAppSelector((s) => s.clinic.settings);
  const { actor, can } = usePermission();
  const dispatch = useAppDispatch();

  const [form, setForm] = useState(settings);
  const [saved, setSaved] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    dispatch(updateSettings({ patch: form, actor }));
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Configuration"
        title="Clinic Settings"
        description="Branding, registration identifiers, default consultation fees, and demo environment controls."
      />

      <form onSubmit={handleSave}>
        <Card padding="lg" className="max-w-3xl space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-ink-950">General Profile</h2>
            <Badge tone="mint" dot>Demo Mode Enabled</Badge>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Input label="Clinic Name" value={form.clinicName} onChange={(e) => setForm({ ...form, clinicName: e.target.value })} />
            <Input label="Registration Number" value={form.registrationNumber} onChange={(e) => setForm({ ...form, registrationNumber: e.target.value })} />
            <Input label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
            <Input label="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <div className="sm:col-span-2">
              <Input label="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
            </div>
            <Input label="Operating Hours" value={form.operatingHours} onChange={(e) => setForm({ ...form, operatingHours: e.target.value })} />
            <Input
              label="Default Consultation Fee (₹)"
              type="number"
              min={0}
              value={form.consultationFee}
              onChange={(e) => setForm({ ...form, consultationFee: Math.max(0, Number(e.target.value) || 0) })}
            />
            <Input
              label="GST Number (optional)"
              placeholder="e.g. 29AABCN1234F1Z5"
              value={form.gstNumber}
              onChange={(e) => setForm({ ...form, gstNumber: e.target.value.toUpperCase() })}
            />
            <Input
              label="Default Tax % (GST)"
              type="number"
              min={0}
              max={28}
              step="0.5"
              value={form.defaultTaxPercent}
              onChange={(e) =>
                setForm({
                  ...form,
                  defaultTaxPercent: Math.min(28, Math.max(0, Number(e.target.value) || 0)),
                })
              }
            />
          </div>

          {can('settings:write:clinic') && (
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-border-subtle">
              {saved && (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-status-success">
                  <Check className="h-3.5 w-3.5" /> Saved to session
                </span>
              )}
              <Button type="submit" variant="primary" leftIcon={<Save className="h-4 w-4" />}>
                Save Changes
              </Button>
            </div>
          )}
        </Card>
      </form>
    </div>
  );
};
