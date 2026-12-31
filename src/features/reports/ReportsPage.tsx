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
import { buildDailyCollectionSeries } from '@/features/clinic/selectors';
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
  const { patients, invoices, prescriptions, consultations } = useAppSelector(
    (s) => s.clinic
  );
  const [chartMetric, setChartMetric] = useState<'netCollected' | 'paymentCount'>('netCollected');

  const dailyCollections = useMemo(() => buildDailyCollectionSeries(invoices), [invoices]);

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

  const handleExportCsv = () => {
    const rows = [
      ['Date', 'Payments', 'UPI (INR)', 'Cash (INR)', 'Card (INR)', 'Gross Collected (INR)', 'Refunded (INR)', 'Net Collected (INR)'],
      ...dailyCollections.map((d) => [
        d.date,
        d.paymentCount,
        d.upi,
        d.cash,
        d.card,
        d.grossCollected,
        d.refunded,
        d.netCollected,
      ]),
    ];
    const csv = rows.map((r) => r.map(escapeCsvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'nexmool-daily-collections.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Operational Intelligence"
        title="Reports & Analytics"
        description="Live billing reconciliation, real payment revenue trend, and daily collection report with CSV export."
        actions={
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Download className="h-3.5 w-3.5" />}
            onClick={handleExportCsv}
          >
            Export Daily CSV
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
                  {chartMetric === 'netCollected' ? 'Daily Net Revenue (Payments)' : 'Daily Payment Count'}
                </h2>
                <Badge tone="mint">From live ledger</Badge>
              </div>
              <p className="text-xs text-text-secondary">
                Aggregated directly from recorded invoice payments and refunds
              </p>
            </div>
            <div className="inline-flex rounded-full border border-border-subtle bg-bg-subtle p-0.5">
              <button
                type="button"
                onClick={() => setChartMetric('netCollected')}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  chartMetric === 'netCollected' ? 'bg-ink-950 text-white' : 'text-text-secondary hover:text-ink-950'
                }`}
              >
                Revenue
              </button>
              <button
                type="button"
                onClick={() => setChartMetric('paymentCount')}
                className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                  chartMetric === 'paymentCount' ? 'bg-ink-950 text-white' : 'text-text-secondary hover:text-ink-950'
                }`}
              >
                Payments
              </button>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              {chartMetric === 'paymentCount' ? (
                <BarChart data={dailyCollections} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(11,15,13,0.06)" vertical={false} />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#556059', fontSize: 12 }} />
                  <YAxis axisLine={false} tickLine={false} allowDecimals={false} tick={{ fill: '#556059', fontSize: 12 }} />
                  <Tooltip
                    cursor={{ fill: 'rgba(124, 227, 180, 0.14)', radius: 10 }}
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      return (
                        <div className="rounded-xl bg-ink-950 px-3 py-2 text-xs text-white shadow-lg">
                          <div className="font-semibold text-mint-300">{label}</div>
                          <div className="mt-0.5 font-display text-sm font-bold">
                            {payload[0].value} payment(s)
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="paymentCount" fill="#0b0f0d" radius={[10, 10, 4, 4]} maxBarSize={44} />
                </BarChart>
              ) : (
                <AreaChart data={dailyCollections} margin={{ top: 8, right: 8, left: -6, bottom: 0 }}>
                  <defs>
                    <linearGradient id="reportMintArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#46ce91" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#46ce91" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(11,15,13,0.06)" vertical={false} />
                  <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fill: '#556059', fontSize: 12 }} />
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
                  <Area type="monotone" dataKey="netCollected" stroke="#0f734d" strokeWidth={2.5} fill="url(#reportMintArea)" />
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

      {/* Daily Collection Report Table */}
      <Card padding="none" className="overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border-subtle">
          <div>
            <h2 className="font-display text-base font-bold text-ink-950">Daily Collection Report</h2>
            <p className="text-xs text-text-secondary">Breakdown by date and payment mode (net of refunds)</p>
          </div>
          <Badge tone="neutral">{dailyCollections.length} day(s)</Badge>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-border-subtle bg-bg-primary/70 text-caption font-semibold uppercase tracking-wider text-text-muted">
              <tr>
                <th className="px-6 py-3">Date</th>
                <th className="px-4 py-3 text-right">Payments</th>
                <th className="px-4 py-3 text-right">UPI</th>
                <th className="px-4 py-3 text-right">Cash</th>
                <th className="px-4 py-3 text-right">Card</th>
                <th className="px-4 py-3 text-right">Refunded</th>
                <th className="px-6 py-3 text-right">Net Collected</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {dailyCollections.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-text-muted">
                    No payments recorded yet.
                  </td>
                </tr>
              ) : (
                dailyCollections.map((row) => (
                  <tr key={row.date} className="hover:bg-bg-primary/40">
                    <td className="px-6 py-3 font-medium text-ink-950">{row.date}</td>
                    <td className="px-4 py-3 text-right">{row.paymentCount}</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(row.upi)}</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(row.cash)}</td>
                    <td className="px-4 py-3 text-right">{formatCurrency(row.card)}</td>
                    <td className="px-4 py-3 text-right text-status-warning">{formatCurrency(row.refunded)}</td>
                    <td className="px-6 py-3 text-right font-bold text-ink-950">{formatCurrency(row.netCollected)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
