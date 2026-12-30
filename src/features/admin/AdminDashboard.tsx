import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CalendarCheck,
  IndianRupee,
  Package,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import { useAppSelector } from '@/app/hooks';
import { REVENUE_CHART_DATA } from '@/data/seedData';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, MetricCard } from '@/components/common';
import { format } from 'date-fns';
import { getUsableStockQuantity, selectRefillReviewSchedules } from '@/features/clinic/selectors';
import { getInvoiceLedgerSummary } from '@/utils/invoiceMath';
import { formatCurrency, formatDateTime } from '@/utils/formatters';

export const AdminDashboard: React.FC = () => {
  const { patients, appointments, invoices, inventory, auditLogs, followUps, medicationSchedules } =
    useAppSelector((s) => s.clinic);

  const todayYmd = format(new Date(), 'yyyy-MM-dd');
  const todayAppointments = appointments.filter((a) => a.date === todayYmd);
  const totalCollected = invoices.reduce((sum, i) => sum + getInvoiceLedgerSummary(i).netCollected, 0);
  const pendingDues = invoices.reduce((sum, i) => sum + getInvoiceLedgerSummary(i).balanceDue, 0);
  const lowStockItems = inventory.filter((item) => getUsableStockQuantity(item) <= item.reorderLevel);
  const refillAlerts = selectRefillReviewSchedules(medicationSchedules);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Executive Control"
        title="Clinic operations at a glance."
        description="Live operational metrics, financial collection status, inventory thresholds, and governance audit activity."
        actions={
          <>
            <Link to="/reports">
              <Button variant="outline">View Analytics</Button>
            </Link>
            <Link to="/audit">
              <Button variant="primary" leftIcon={<ShieldCheck className="h-4 w-4" />}>
                Audit Trail
              </Button>
            </Link>
          </>
        }
      />

      {/* Asymmetric Metric Grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          variant="dark"
          label="Revenue Collected"
          value={formatCurrency(totalCollected)}
          trend="+14.2%"
          sublabel={`${formatCurrency(pendingDues)} pending dues`}
          icon={<IndianRupee className="h-4 w-4" />}
        />
        <MetricCard
          variant="mint"
          label="Registered Patients"
          value={patients.length}
          trend="+8 this week"
          sublabel={`${followUps.filter((f) => f.status !== 'Completed').length} active follow-ups`}
          icon={<Users className="h-4 w-4" />}
        />
        <MetricCard
          label="Appointments Today"
          value={todayAppointments.length}
          trend="Active Queue"
          sublabel={`${todayAppointments.filter((a) => a.status === 'Completed').length} completed`}
          icon={<CalendarCheck className="h-4 w-4" />}
        />
        <MetricCard
          label="Operational Alerts"
          value={lowStockItems.length + refillAlerts.length}
          trendPositive={false}
          trend={`${lowStockItems.length} stock`}
          sublabel={`${refillAlerts.length} refill review(s)`}
          icon={<AlertTriangle className="h-4 w-4" />}
        />
      </div>

      {/* Main Asymmetric Section */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Revenue Trend Chart */}
        <Card variant="glass" className="lg:col-span-8" padding="lg">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-heading font-bold text-ink-950">Weekly Revenue & Footfall</h2>
              <p className="text-caption text-text-secondary">Simulated outpatient billing snapshot</p>
            </div>
            <Badge tone="mint">Last 6 working days</Badge>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={REVENUE_CHART_DATA} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="mintArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#46ce91" stopOpacity={0.32} />
                    <stop offset="95%" stopColor="#46ce91" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(11,15,13,0.06)" vertical={false} />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#667069', fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#667069', fontSize: 12 }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 16,
                    border: '1px solid rgba(11,15,13,0.08)',
                    boxShadow: '0 12px 24px -12px rgba(11,15,13,0.14)',
                    fontSize: 12,
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#11915d"
                  strokeWidth={2.5}
                  fill="url(#mintArea)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Low Stock & Alerts Panel */}
        <Card className="lg:col-span-4 flex flex-col justify-between" padding="lg">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-heading font-bold text-ink-950">Inventory Watch</h2>
              <Package className="h-4 w-4 text-text-muted" />
            </div>
            <div className="space-y-4">
              {lowStockItems.map((item) => {
                const qty = item.batches.reduce((s, b) => s + b.quantity, 0);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between rounded-2xl bg-bg-secondary p-4 border border-border-subtle"
                  >
                    <div>
                      <div className="text-body font-semibold text-ink-950">{item.brandName}</div>
                      <div className="text-caption text-text-secondary">
                        Reorder at {item.reorderLevel} {item.unit}s
                      </div>
                    </div>
                    <Badge tone="warning" dot>
                      {qty} left
                    </Badge>
                  </div>
                );
              })}
              {refillAlerts.map((sched) => (
                <div
                  key={sched.id}
                  className="flex items-center justify-between rounded-2xl bg-mint-50 p-4 border border-mint-200/70"
                >
                  <div>
                    <div className="text-body font-semibold text-ink-950">{sched.medicineName}</div>
                    <div className="text-caption text-mint-700">Refill review pending (no auto-renew)</div>
                  </div>
                  <Badge tone="mint">{sched.actualRemainingUnits} left</Badge>
                </div>
              ))}
            </div>
          </div>
          <Link to="/inventory" className="mt-6 inline-flex items-center gap-2 text-caption font-semibold text-ink-950 hover:text-mint-700">
            Manage pharmacy stock <ArrowUpRight className="h-4 w-4" />
          </Link>
        </Card>
      </div>

      {/* Recent Audit Trail */}
      <Card padding="lg">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h2 className="text-heading font-bold text-ink-950">Recent Audit Activity</h2>
            <p className="text-caption text-text-secondary">Session operational log (resets on reload in demo)</p>
          </div>
          <Link to="/audit">
            <Button variant="secondary" size="sm">
              Full Log
            </Button>
          </Link>
        </div>
        <div className="divide-y divide-border-subtle">
          {auditLogs.slice(0, 5).map((log) => (
            <div key={log.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-4">
              <div className="flex items-start gap-4">
                <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-ink-100 text-ink-700">
                  <Activity className="h-4 w-4" />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-body font-semibold text-ink-950">{log.actorName}</span>
                    <Badge tone={log.severity === 'warning' ? 'warning' : 'neutral'}>
                      {log.action}
                    </Badge>
                  </div>
                  <p className="mt-1 text-caption text-text-secondary">{log.details}</p>
                </div>
              </div>
              <span className="text-caption text-text-muted shrink-0">
                {formatDateTime(log.timestamp)}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
};
