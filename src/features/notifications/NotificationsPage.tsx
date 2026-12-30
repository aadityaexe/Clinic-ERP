import React, { useMemo, useState } from 'react';
import {
  Bell,
  Check,
  Copy,
  MessageCircle,
  Play,
  Send,
  Zap,
} from 'lucide-react';
import { format } from 'date-fns';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import {
  markAllNotificationsRead,
  markNotificationRead,
  sendSimulatedNotification,
} from '@/features/clinic/clinicSlice';
import {
  getDerivedFollowUpStatus,
  getUsableStockQuantity,
  isNotificationReadByUser,
  selectRefillReviewSchedules,
  selectVisibleNotifications,
} from '@/features/clinic/selectors';
import { getInvoiceLedgerSummary } from '@/utils/invoiceMath';
import { usePermission } from '@/permissions/usePermission';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, Input, Modal, Select, Tabs, Textarea } from '@/components/common';
import { formatCurrency, formatDate, formatDateTime } from '@/utils/formatters';
import type { UserRole } from '@/types/domain';

interface AutomationRule {
  id: string;
  name: string;
  channel: 'WhatsApp + Portal' | 'Portal Alert' | 'WhatsApp';
  targetRole: UserRole;
  description: string;
  enabled: boolean;
}

const INITIAL_RULES: AutomationRule[] = [
  {
    id: 'rule-dose',
    name: 'Pending Dose Reminder',
    channel: 'WhatsApp + Portal',
    targetRole: 'patient',
    description: 'Reminds patients of pending scheduled medication doses (delivery ≠ consumption).',
    enabled: true,
  },
  {
    id: 'rule-refill',
    name: 'Refill Review Alert',
    channel: 'Portal Alert',
    targetRole: 'doctor',
    description: 'Alerts clinicians when estimated supply drops to ≤ 3 days before course end.',
    enabled: true,
  },
  {
    id: 'rule-followup',
    name: 'Follow-up Due & Overdue Recall',
    channel: 'WhatsApp + Portal',
    targetRole: 'compounder',
    description: 'Flags today’s and overdue follow-up visits for front-desk outreach.',
    enabled: true,
  },
  {
    id: 'rule-stock',
    name: 'Low Stock Threshold Alert',
    channel: 'Portal Alert',
    targetRole: 'admin',
    description: 'Monitors usable (non-expired) pharmacy stock against reorder levels.',
    enabled: true,
  },
  {
    id: 'rule-dues',
    name: 'Pending Payment Reminder',
    channel: 'WhatsApp',
    targetRole: 'patient',
    description: 'Prepares polite simulated WhatsApp reminders for invoices with open balances.',
    enabled: false,
  },
];

const WA_TEMPLATES = [
  {
    id: 'dose',
    label: 'Dose Reminder',
    build: (name: string, clinic: string, detail: string) =>
      `Hi ${name}, this is a simulated reminder from ${clinic}. ${detail || 'Please check your medication schedule and confirm once taken.'}`,
  },
  {
    id: 'appt',
    label: 'Appointment Reminder',
    build: (name: string, clinic: string, detail: string) =>
      `Hello ${name}, your visit at ${clinic} is coming up. ${detail || 'Please arrive 10 minutes early for token check-in.'}`,
  },
  {
    id: 'followup',
    label: 'Follow-up Recall',
    build: (name: string, clinic: string, detail: string) =>
      `Hi ${name}, Dr. Mehta at ${clinic} recommends a follow-up review. ${detail || 'Reply or use your Patient Portal to confirm a slot.'}`,
  },
  {
    id: 'bill',
    label: 'Payment Balance Reminder',
    build: (name: string, clinic: string, detail: string) =>
      `Hello ${name}, this is a courteous balance reminder from ${clinic}. ${detail || 'View your itemized receipt anytime in the Patient Portal.'}`,
  },
  {
    id: 'report',
    label: 'Report Ready',
    build: (name: string, clinic: string, detail: string) =>
      `Hi ${name}, your clinical report from ${clinic} is now available in your portal. ${detail}`,
  },
];

export const NotificationsPage: React.FC = () => {
  const {
    notifications,
    patients,
    medicationSchedules,
    followUps,
    inventory,
    invoices,
    settings,
  } = useAppSelector((s) => s.clinic);
  const { actor, can, user } = usePermission();
  const dispatch = useAppDispatch();

  const [tab, setTab] = useState('inbox');
  const [filter, setFilter] = useState<'all' | 'unread' | 'whatsapp'>('all');
  const [rules, setRules] = useState<AutomationRule[]>(INITIAL_RULES);
  const [lastRunSummary, setLastRunSummary] = useState<string | null>(null);

  const [sendOpen, setSendOpen] = useState(false);
  const [form, setForm] = useState({
    recipientRole: 'all' as UserRole | 'all',
    title: '',
    message: '',
  });

  // WhatsApp composer state
  const [waPatientId, setWaPatientId] = useState(patients[0]?.id ?? '');
  const [waTemplateId, setWaTemplateId] = useState(WA_TEMPLATES[0].id);
  const [waCustomNote, setWaCustomNote] = useState('');
  const [copied, setCopied] = useState(false);
  const [waSentToast, setWaSentToast] = useState<string | null>(null);

  const visible = useMemo(() => {
    const base = selectVisibleNotifications(notifications, user);
    return base.filter((n) => {
      if (filter === 'unread') return !isNotificationReadByUser(n, user?.id);
      if (filter === 'whatsapp') {
        return (
          n.title.toLowerCase().includes('whatsapp') ||
          n.message.toLowerCase().includes('whatsapp')
        );
      }
      return true;
    });
  }, [notifications, user, filter]);

  const selectedPatient = patients.find((p) => p.id === waPatientId) ?? patients[0];
  const activeTemplate = WA_TEMPLATES.find((t) => t.id === waTemplateId) ?? WA_TEMPLATES[0];

  const previewText = useMemo(() => {
    if (!selectedPatient) return '';
    let autoDetail = waCustomNote.trim();
    if (!autoDetail) {
      if (waTemplateId === 'dose') {
        const med = medicationSchedules.find((m) => m.patientId === selectedPatient.id);
        if (med) {
          autoDetail = `Next medication: ${med.medicineName} (${med.strength}), ${med.pattern} ${med.mealInstruction}.`;
        }
      } else if (waTemplateId === 'bill') {
        const due = invoices
          .filter((i) => i.patientId === selectedPatient.id)
          .reduce((s, i) => s + getInvoiceLedgerSummary(i).balanceDue, 0);
        if (due > 0) autoDetail = `Open balance: ${formatCurrency(due)}.`;
      } else if (waTemplateId === 'followup') {
        const fu = followUps.find((f) => f.patientId === selectedPatient.id);
        if (fu) autoDetail = `Scheduled for ${formatDate(fu.dueDate)} (${fu.reason}).`;
      }
    }
    return activeTemplate.build(selectedPatient.fullName, settings.clinicName, autoDetail);
  }, [
    selectedPatient,
    activeTemplate,
    waTemplateId,
    waCustomNote,
    medicationSchedules,
    invoices,
    followUps,
    settings.clinicName,
  ]);

  const toggleRule = (id: string) => {
    setRules((prev) => prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)));
  };

  // Real deduplicated automation engine scanning live Redux state!
  const handleRunAutomations = () => {
    const todayStr = format(new Date(), 'yyyy-MM-dd');
    let generated = 0;

    const alreadyExists = (title: string) =>
      notifications.some((n) => n.title === title && n.createdAt.startsWith(todayStr));

    rules.forEach((rule) => {
      if (!rule.enabled) return;

      if (rule.id === 'rule-dose') {
        const pendingCount = medicationSchedules.reduce(
          (sum, m) => sum + m.doseLogs.filter((l) => l.status === 'Pending' && l.scheduledDate === todayStr).length,
          0
        );
        const title = `Auto · WhatsApp Dose Reminders (${pendingCount} pending today)`;
        if (pendingCount > 0 && !alreadyExists(title)) {
          dispatch(
            sendSimulatedNotification({
              recipientRole: 'patient',
              title,
              message: `Simulated WhatsApp & portal reminders queued for ${pendingCount} pending dose(s) today. Delivery never assumes consumption.`,
              actor,
            })
          );
          generated += 1;
        }
      }

      if (rule.id === 'rule-refill') {
        const refills = selectRefillReviewSchedules(medicationSchedules);
        const title = `Auto · Refill Reviews Needed (${refills.length})`;
        if (refills.length > 0 && !alreadyExists(title)) {
          dispatch(
            sendSimulatedNotification({
              recipientRole: 'doctor',
              title,
              message: `${refills.map((r) => r.medicineName).join(', ')} estimated ≤ 3 days of supply. Clinician review required.`,
              actor,
            })
          );
          generated += 1;
        }
      }

      if (rule.id === 'rule-followup') {
        const due = followUps.filter((f) => {
          const st = getDerivedFollowUpStatus(f, todayStr);
          return st === 'Due Today' || st === 'Overdue';
        });
        const title = `Auto · Follow-up Recalls (${due.length} due/overdue)`;
        if (due.length > 0 && !alreadyExists(title)) {
          dispatch(
            sendSimulatedNotification({
              recipientRole: 'compounder',
              title,
              message: `${due.length} patient follow-up(s) are due today or overdue for WhatsApp/phone outreach.`,
              actor,
            })
          );
          generated += 1;
        }
      }

      if (rule.id === 'rule-stock') {
        const low = inventory.filter((item) => getUsableStockQuantity(item, todayStr) <= item.reorderLevel);
        const title = `Auto · Low Stock Watch (${low.length} items)`;
        if (low.length > 0 && !alreadyExists(title)) {
          dispatch(
            sendSimulatedNotification({
              recipientRole: 'admin',
              title,
              message: `Usable non-expired stock below reorder threshold: ${low.map((i) => i.brandName).join(', ')}.`,
              actor,
            })
          );
          generated += 1;
        }
      }

      if (rule.id === 'rule-dues') {
        const openInvoices = invoices.filter((i) => getInvoiceLedgerSummary(i).balanceDue > 0);
        const title = `Auto · WhatsApp Payment Reminders (${openInvoices.length})`;
        if (openInvoices.length > 0 && !alreadyExists(title)) {
          dispatch(
            sendSimulatedNotification({
              recipientRole: 'patient',
              title,
              message: `Simulated WhatsApp reminders prepared for ${openInvoices.length} invoice(s) with pending balances.`,
              actor,
            })
          );
          generated += 1;
        }
      }
    });

    setLastRunSummary(
      generated > 0
        ? `Automation complete: ${generated} new simulated alert(s) dispatched.`
        : 'All active rules already processed today (deduplicated).'
    );
  };

  const handleSendManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.message.trim()) return;
    dispatch(
      sendSimulatedNotification({
        recipientRole: form.recipientRole,
        title: form.title.trim(),
        message: form.message.trim(),
        actor,
      })
    );
    setSendOpen(false);
    setForm({ recipientRole: 'all', title: '', message: '' });
  };

  const handleSendWhatsApp = () => {
    if (!selectedPatient) return;
    dispatch(
      sendSimulatedNotification({
        recipientRole: 'patient',
        title: `WhatsApp · ${activeTemplate.label} → ${selectedPatient.fullName}`,
        message: `[Simulated WhatsApp to ${selectedPatient.phone}] ${previewText}`,
        actor,
      })
    );
    setWaSentToast(`Simulated WhatsApp queued for ${selectedPatient.fullName}.`);
    setTimeout(() => setWaSentToast(null), 3000);
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText(previewText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Simulated Automation Hub"
        title="Notifications & WhatsApp"
        description="Automated reminders, rule engine, and WhatsApp message simulator. All alerts are strictly simulated — zero external delivery."
        actions={
          <>
            {can('notifications:send:clinic') && (
              <Button
                variant="mint"
                leftIcon={<Play className="h-3.5 w-3.5" />}
                onClick={handleRunAutomations}
              >
                Run Automations Now
              </Button>
            )}
            <Button variant="outline" onClick={() => dispatch(markAllNotificationsRead(actor))}>
              Mark All Read
            </Button>
            {can('notifications:send:clinic') && (
              <Button
                variant="primary"
                leftIcon={<Send className="h-3.5 w-3.5" />}
                onClick={() => setSendOpen(true)}
              >
                Custom Alert
              </Button>
            )}
          </>
        }
      />

      {lastRunSummary && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-mint-200/80 bg-mint-50 px-3.5 py-2 text-xs font-medium text-mint-700"
        >
          {lastRunSummary}
        </div>
      )}

      <Tabs
        activeTab={tab}
        onChange={setTab}
        tabs={[
          { id: 'inbox', label: 'Inbox', count: visible.length },
          ...(can('notifications:send:clinic')
            ? [
                { id: 'rules', label: 'Automation Rules', count: rules.filter((r) => r.enabled).length },
                { id: 'whatsapp', label: 'WhatsApp Studio' },
              ]
            : []),
        ]}
      />

      {/* INBOX */}
      {tab === 'inbox' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'unread', 'whatsapp'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-full px-3 py-1 text-xs font-medium capitalize transition-colors cursor-pointer ${
                  filter === f
                    ? 'bg-ink-950 text-white'
                    : 'bg-white border border-border-subtle text-text-secondary hover:text-ink-950'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="space-y-2.5">
            {visible.map((n) => {
              const isRead = isNotificationReadByUser(n, user?.id);
              const isWa = n.title.toLowerCase().includes('whatsapp');
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() =>
                    user && dispatch(markNotificationRead({ id: n.id, userId: user.id }))
                  }
                  className={`w-full text-left rounded-2xl border p-3.5 shadow-[var(--shadow-card)] transition-colors cursor-pointer ${
                    !isRead
                      ? 'border-mint-300 bg-mint-50/40'
                      : 'border-border-subtle bg-white hover:bg-bg-primary/40'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <div
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                          isWa ? 'bg-mint-100 text-mint-700' : 'bg-ink-950 text-mint-300'
                        }`}
                      >
                        {isWa ? <MessageCircle className="h-4 w-4" /> : <Bell className="h-4 w-4" />}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-caption text-ink-950">{n.title}</span>
                          <Badge tone="mint">Simulated</Badge>
                          <Badge tone="neutral">{n.recipientRole}</Badge>
                          {!isRead && <Badge tone="dark">Unread</Badge>}
                        </div>
                        <p className="mt-0.5 text-xs text-text-secondary leading-snug">{n.message}</p>
                      </div>
                    </div>
                    <span className="text-caption text-text-muted shrink-0">
                      {formatDateTime(n.createdAt)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* AUTOMATION RULES */}
      {tab === 'rules' && can('notifications:send:clinic') && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {rules.map((rule) => (
            <Card key={rule.id} padding="md" className="flex flex-col justify-between gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                      rule.enabled ? 'bg-mint-100 text-mint-700' : 'bg-ink-100 text-text-muted'
                    }`}
                  >
                    <Zap className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="font-semibold text-sm text-ink-950">{rule.name}</div>
                    <div className="mt-1 flex flex-wrap gap-1.5">
                      <Badge tone={rule.enabled ? 'mint' : 'neutral'}>{rule.channel}</Badge>
                      <Badge tone="neutral">{rule.targetRole}</Badge>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={rule.enabled}
                  onClick={() => toggleRule(rule.id)}
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer ${
                    rule.enabled ? 'bg-mint-500' : 'bg-ink-200'
                  }`}
                >
                  <span
                    className={`block h-5 w-5 rounded-full bg-white shadow-xs transition-transform ${
                      rule.enabled ? 'translate-x-5.5' : 'translate-x-0.5'
                    }`}
                  />
                </button>
              </div>
              <p className="text-xs text-text-secondary leading-snug">{rule.description}</p>
            </Card>
          ))}
        </div>
      )}

      {/* WHATSAPP STUDIO */}
      {tab === 'whatsapp' && can('notifications:send:clinic') && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Card padding="md" className="lg:col-span-7 space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-ink-950">
                WhatsApp Template Composer
              </h2>
              <Badge tone="mint">Demo Simulator</Badge>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Select
                label="Recipient Patient"
                value={waPatientId}
                options={patients.map((p) => ({
                  value: p.id,
                  label: `${p.fullName} (${p.phone})`,
                }))}
                onChange={(e) => setWaPatientId(e.target.value)}
              />
              <Select
                label="Message Template"
                value={waTemplateId}
                options={WA_TEMPLATES.map((t) => ({ value: t.id, label: t.label }))}
                onChange={(e) => setWaTemplateId(e.target.value)}
              />
            </div>
            <Textarea
              label="Optional Custom Note"
              placeholder="Leave blank to auto-fill live medication, follow-up, or invoice details..."
              value={waCustomNote}
              onChange={(e) => setWaCustomNote(e.target.value)}
            />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-caption text-text-muted">
                Requires WhatsApp Business API backend for live delivery.
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  leftIcon={copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  onClick={handleCopy}
                >
                  {copied ? 'Copied' : 'Copy'}
                </Button>
                <Button
                  size="sm"
                  variant="mint"
                  leftIcon={<MessageCircle className="h-3.5 w-3.5" />}
                  onClick={handleSendWhatsApp}
                >
                  Send Simulated WhatsApp
                </Button>
              </div>
            </div>
            {waSentToast && (
              <div role="status" className="text-xs font-medium text-status-success">
                ✓ {waSentToast}
              </div>
            )}
          </Card>

          <Card variant="dark" padding="md" className="lg:col-span-5 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold text-mint-300">
                <MessageCircle className="h-4 w-4" /> WhatsApp Preview
              </div>
              <span className="text-caption text-white/55">{selectedPatient?.phone}</span>
            </div>
            <div className="rounded-2xl bg-[#e7f8ee] p-3.5 text-xs text-ink-950 leading-relaxed shadow-xs">
              <div className="font-bold text-mint-700 mb-1">{settings.clinicName}</div>
              {previewText}
              <div className="mt-2 text-right text-caption text-text-muted">
                {format(new Date(), 'hh:mm a')} · Simulated
              </div>
            </div>
            <div className="text-caption text-white/55">
              Never sends real messages in demo mode. Logged to the clinic Notifications Inbox and Audit Log.
            </div>
          </Card>
        </div>
      )}

      <Modal
        open={sendOpen}
        onClose={() => setSendOpen(false)}
        title="Dispatch Simulated Notification"
        description="Creates an internal demo notification only — zero external delivery."
        footer={
          <>
            <Button variant="ghost" onClick={() => setSendOpen(false)}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSendManual}>
              Send Alert
            </Button>
          </>
        }
      >
        <form onSubmit={handleSendManual} className="space-y-3">
          <Select
            label="Target Role"
            value={form.recipientRole}
            options={[
              { value: 'all', label: 'All Roles' },
              { value: 'doctor', label: 'Doctors' },
              { value: 'compounder', label: 'Compounders' },
              { value: 'patient', label: 'Patients' },
              { value: 'admin', label: 'Admins' },
            ]}
            onChange={(e) => setForm({ ...form, recipientRole: e.target.value as UserRole | 'all' })}
          />
          <Input
            label="Title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <Textarea
            label="Message"
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
          />
        </form>
      </Modal>
    </div>
  );
};
