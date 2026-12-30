import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download } from 'lucide-react';
import { useAppSelector } from '@/app/hooks';
import { REVENUE_CHART_DATA } from '@/data/seedData';
import { getExpiredStockQuantity, getUsableStockQuantity } from '@/features/clinic/selectors';
import { getInvoiceLedgerSummary } from '@/utils/invoiceMath';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Button, Card, MetricCard } from '@/components/common';
import { formatCurrency } from '@/utils/formatters';

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

export const ReportsPage: React.FC = () => {
  const { patients, invoices, prescriptions, consultations, inventory } = useAppSelector(
    (s) => s.clinic
  );
  const [chartMetric, setChartMetric] = useState<'patients' | 'revenue'>('patients');

  const ledgerTotals = useMemo(() => {
    return invoices.reduce(
      (acc, inv) => {
        const s = getInvoiceLedgerSummary(inv);
        acc.netCollected += s.netCollected;
        acc.balanceDue += s.balanceDue;
        acc.refunded += s.totalRefunded;
        return acc;
      },
      { netCollected: 0, balanceDue: 0, refunded: 0 }
    );
  }, [invoices]);

  const avgInvoice = invoices.length
    ? Math.round(invoices.reduce((s, i) => s + i.totalAmount, 0) / invoices.length)
    : 0;

  const paymentBreakdown = useMemo(() => {
    const map: Record<'UPI' | 'Card' | 'Cash', number> = { UPI: 0, Card: 0, Cash: 0 };
    invoices.forEach((inv) => {
      inv.payments.forEach((p) => {
        map[p.method] = (map[p.method] ?? 0) + p.amount;
      });
    });
    const gross = map.UPI + map.Card + map.Cash;
    return (['UPI', 'Card', 'Cash'] as const).map((method) => ({
      method,
      amount: map[method],
      percent: gross > 0 ? Math.round((map[method] / gross) * 100) : 0,
    }));
  }, [invoices]);

  const inventoryStats = useMemo(() => {
    let lowStock = 0;
    let expiredUnits = 0;
    inventory.forEach((item) => {
      if (getUsableStockQuantity(item) <= item.reorderLevel) lowStock += 1;
      expiredUnits += getExpiredStockQuantity(item);
    });
    return { total: inventory.length, lowStock, expiredUnits };
  }, [inventory]);

  const handleExportCsv = () => {
    const rows = [
      ['Day', 'Patients', 'Revenue (INR)'],
      ...REVENUE_CHART_DATA.map((d) => [d.day, d.patients, d.revenue]),
    ];
    const csv = rows.map((r) => r.map(escapeCsvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'nexmool-clinic-report.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Operational Intelligence"
        title="Reports & Analytics"
        description="Live billing reconciliation, payment method breakdown, inventory health, and illustrative 6-day throughput."
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Download className="h-3.5 w-3.5" />}
            onClick={handleExportCsv}
          >
            Export CSV
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          variant="dark"
          label="Net Collected"
          value={formatCurrency(ledgerTotals.netCollected)}
          sublabel={`${formatCurrency(ledgerTotals.balanceDue)} pending dues`}
        />
        <MetricCard
          variant="mint"
          label="Average Invoice"
          value={formatCurrency(avgInvoice)}
          sublabel={`${invoices.length} total invoices`}
        />
        <MetricCard
          label="Consultations"
          value={consultations.length}
          sublabel="Recorded clinical notes"
        />
        <MetricCard
          label="Prescriptions"
          value={prescriptions.length}
          sublabel={`${patients.length} registered patients`}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Main Chart Card */}
        <Card padding="lg" className="lg:col-span-8 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-display text-base font-bold text-ink-950">
                  {chartMetric === 'patients' ? 'Daily Patient Throughput' : 'Daily Revenue Trend'}
                </h2>
                <Badge tone="neutral">Illustrative 6-day series</Badge>
              </div>
              <p className="text-xs text-text-secondary">
                Outpatient activity across the last 6 working days
              </p>
            </div>
            <div className="inline-flex rounded-full border border-border-subtle bg-bg-subtle p-0.5">
              <button
                type="button"
                onClick={() => setChartMetric('patients')}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  chartMetric === 'patients' ? 'bg-ink-950 text-white' : 'text-text-secondary hover:text-ink-950'
                }`}
              >
                Patients
              </button>
              <button
                type="button"
                onClick={() => setChartMetric('revenue')}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  chartMetric === 'revenue' ? 'bg-ink-950 text-white' : 'text-text-secondary hover:text-ink-950'
                }`}
              >
                Revenue
              </button>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartMetric === 'patients' ? (
                <BarChart data={REVENUE_CHART_DATA} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(11,15,13,0.06)" vertical={false} />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#556059', fontSize: 12 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#556059', fontSize: 12 }} />
                  <Tooltip
                    cursor={{ fill: 'rgba(124, 227, 180, 0.14)', radius: 10 }}
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      return (
                        <div className="rounded-xl bg-ink-950 px-3 py-2 text-xs text-white shadow-lg">
                          <div className="font-semibold text-mint-300">{label}</div>
                          <div className="mt-0.5 font-display text-sm font-bold">
                            {payload[0].value} visits
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="patients" fill="#0b0f0d" radius={[10, 10, 4, 4]} maxBarSize={44} />
                </BarChart>
              ) : (
                <AreaChart data={REVENUE_CHART_DATA} margin={{ top: 8, right: 8, left: -6, bottom: 0 }}>
                  <defs>
                    <linearGradient id="reportMintArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#46ce91" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#46ce91" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(11,15,13,0.06)" vertical={false} />
                  <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: '#556059', fontSize: 12 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#556059', fontSize: 12 }} />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      return (
                        <div className="rounded-xl bg-ink-950 px-3 py-2 text-xs text-white shadow-lg">
                          <div className="font-semibold text-mint-300">{label}</div>
                          <div className="mt-0.5 font-display text-sm font-bold">
                            {formatCurrency(Number(payload[0].value) || 0)}
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Area type="monotone" dataKey="revenue" stroke="#0f734d" strokeWidth={2.5} fill="url(#reportMintArea)" />
                </AreaChart>
              )}
            </ResponsiveContainer>
          </div>
        </Card>

        {/* Live Payment Method Breakdown */}
        <Card padding="lg" className="lg:col-span-4 flex flex-col justify-between gap-4">
          <div className="space-y-3.5">
            <div>
              <h2 className="font-display text-base font-bold text-ink-950">Payment Methods</h2>
              <p className="text-xs text-text-secondary">Gross recorded collections by mode</p>
            </div>
            <div className="space-y-3">
              {paymentBreakdown.map((item) => (
                <div key={item.method} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink-950">{item.method}</span>
                    <span className="text-text-secondary">
                      {formatCurrency(item.amount)} · <strong>{item.percent}%</strong>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-bg-subtle">
                    <div
                      className="h-full rounded-full bg-ink-950 transition-all duration-300"
                      style={{ width: `${item.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-bg-primary border border-border-subtle p-3 space-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-text-muted">Refunds Issued</span>
              <span className="font-semibold text-ink-950">{formatCurrency(ledgerTotals.refunded)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-muted">Pending Dues</span>
              <span className="font-semibold text-status-warning">{formatCurrency(ledgerTotals.balanceDue)}</span>
            </div>
          </div>
        </Card>
      </div>

      {/* Inventory Health Row */}
      <Card padding="md" className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-xl bg-bg-primary p-3">
          <div className="text-caption font-semibold uppercase tracking-wider text-text-muted">Catalogue Items</div>
          <div className="mt-1 font-display text-2xl font-bold text-ink-950">{inventoryStats.total}</div>
        </div>
        <div className="rounded-xl bg-status-warning-bg/60 p-3">
          <div className="text-caption font-semibold uppercase tracking-wider text-status-warning">Low Stock Alerts</div>
          <div className="mt-1 font-display text-2xl font-bold text-status-warning">{inventoryStats.lowStock}</div>
        </div>
        <div className="rounded-xl bg-status-danger-bg/60 p-3">
          <div className="text-caption font-semibold uppercase tracking-wider text-status-danger">Expired Units</div>
          <div className="mt-1 font-display text-2xl font-bold text-status-danger">{inventoryStats.expiredUnits}</div>
        </div>
      </Card>
    </div>
  );
};
