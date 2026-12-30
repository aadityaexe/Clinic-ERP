import React from 'react';
import { Link } from 'react-router-dom';
import {
  Clock,
  IndianRupee,
  Package,
  Pill,
  Receipt,
  ShieldAlert,
  UserPlus,
} from 'lucide-react';
import { useAppDispatch, useAppSelector } from '@/app/hooks';
import { dispensePrescription } from '@/features/clinic/clinicSlice';
import { usePermission } from '@/permissions/usePermission';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, MetricCard } from '@/components/common';
import { formatCurrency } from '@/utils/formatters';

export const CompounderDashboard: React.FC = () => {
  const { patients, appointments, queue, prescriptions, invoices, inventory } = useAppSelector(
    (s) => s.clinic
  );
  const { actor } = usePermission();
  const dispatch = useAppDispatch();

  const readyToDispense = prescriptions.filter((p) => p.status === 'Active' || p.status === 'Revised');
  const pendingInvoices = invoices.filter((i) => i.status !== 'Paid' && i.status !== 'Refunded');
  const lowStockCount = inventory.filter(
    (item) => item.batches.reduce((s, b) => s + b.quantity, 0) <= item.reorderLevel
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Front Desk & Pharmacy"
        title="Reception & dispensing desk."
        description="Check in walk-ins, collect consultation dues, dispense signed prescriptions, and track stock movements."
        actions={
          <>
            <Link to="/patients">
              <Button variant="outline" leftIcon={<UserPlus className="h-4 w-4" />}>
                Register Patient
              </Button>
            </Link>
            <Link to="/billing">
              <Button variant="mint" leftIcon={<Receipt className="h-4 w-4" />}>
                Collect Payment
              </Button>
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          variant="dark"
          label="Active Queue"
          value={queue.filter((q) => q.status !== 'Completed').length}
          sublabel={`${appointments.length} total appointments`}
          icon={<Clock className="h-4 w-4" />}
        />
        <MetricCard
          variant="mint"
          label="Ready to Dispense"
          value={readyToDispense.length}
          sublabel="Doctor-signed prescriptions"
          icon={<Pill className="h-4 w-4" />}
        />
        <MetricCard
          label="Pending Dues"
          value={formatCurrency(
            pendingInvoices.reduce((s, i) => s + (i.totalAmount - i.paidAmount), 0)
          )}
          sublabel={`${pendingInvoices.length} open invoice(s)`}
          icon={<IndianRupee className="h-4 w-4" />}
        />
        <MetricCard
          label="Low Stock Alerts"
          value={lowStockCount}
          trendPositive={lowStockCount === 0}
          trend={lowStockCount > 0 ? 'Reorder' : 'Healthy'}
          sublabel="Pharmacy batches"
          icon={<Package className="h-4 w-4" />}
        />
      </div>

      {/* RBAC Guard Banner */}
      <Card variant="glass" padding="md" className="flex items-center gap-4">
        <ShieldAlert className="h-5 w-5 text-mint-700 shrink-0" />
        <p className="text-caption text-text-secondary">
          <strong className="text-ink-950">RBAC Active:</strong> Compounder accounts can check in
          patients, collect payments, and dispense medicines, but cannot alter doctor-authorized
          prescriptions or signed clinical notes.
        </p>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Dispensing Queue */}
        <Card padding="lg">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-heading font-bold text-ink-950">Dispensing Queue</h2>
            <Link to="/prescriptions" className="text-caption font-semibold text-mint-700 hover:underline">
              View all Rx →
            </Link>
          </div>
          {readyToDispense.length === 0 ? (
            <p className="text-body text-text-secondary">All signed prescriptions have been dispensed.</p>
          ) : (
            <div className="space-y-4">
              {readyToDispense.map((rx) => {
                const pat = patients.find((p) => p.id === rx.patientId);
                return (
                  <div
                    key={rx.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-border-subtle bg-bg-secondary/70 p-4"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-body text-ink-950">{rx.rxNumber}</span>
                        <Badge tone="mint">{rx.items.length} item(s)</Badge>
                      </div>
                      <div className="mt-1 text-caption text-text-secondary">
                        {pat?.fullName} · {rx.diagnosisSummary}
                      </div>
                    </div>
                    <Button
                      size="sm"
                      variant="primary"
                      onClick={() => dispatch(dispensePrescription({ id: rx.id, actor }))}
                    >
                      Dispense & Deduct Stock
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* Open Invoices */}
        <Card padding="lg">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-heading font-bold text-ink-950">Open Invoices</h2>
            <Link to="/billing" className="text-caption font-semibold text-mint-700 hover:underline">
              Billing desk →
            </Link>
          </div>
          <div className="space-y-4">
            {pendingInvoices.map((inv) => {
              const pat = patients.find((p) => p.id === inv.patientId);
              const balance = inv.totalAmount - inv.paidAmount;
              return (
                <div
                  key={inv.id}
                  className="flex items-center justify-between rounded-2xl border border-border-subtle bg-bg-secondary/70 p-4"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-body text-ink-950">{inv.invoiceNumber}</span>
                      <Badge tone={inv.status === 'Partial' ? 'warning' : 'danger'}>{inv.status}</Badge>
                    </div>
                    <div className="mt-1 text-caption text-text-secondary">
                      {pat?.fullName} · Total {formatCurrency(inv.totalAmount)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-heading font-bold text-ink-950 tabular-nums">
                      {formatCurrency(balance)}
                    </div>
                    <div className="text-caption text-text-muted">Balance due</div>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
};
