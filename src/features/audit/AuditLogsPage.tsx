import React, { useMemo, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useAppSelector } from '@/app/hooks';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge, Card, SearchField } from '@/components/common';
import { formatDateTime } from '@/utils/formatters';

export const AuditLogsPage: React.FC = () => {
  const { auditLogs } = useAppSelector((s) => s.clinic);
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return auditLogs;
    return auditLogs.filter(
      (l) =>
        l.actorName.toLowerCase().includes(q) ||
        l.action.toLowerCase().includes(q) ||
        l.resource.toLowerCase().includes(q) ||
        l.details.toLowerCase().includes(q)
    );
  }, [auditLogs, query]);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Security & Governance"
        title="Audit Logs"
        description="Append-only operational trail recording clinical edits, dispensing deductions, billing payments, and blocked RBAC actions."
      />

      <Card padding="sm">
        <SearchField
          placeholder="Filter by actor, action, resource, or detail..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </Card>

      <Card padding="none" className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-border-subtle bg-bg-primary/70 text-caption font-semibold uppercase tracking-wider text-text-muted">
              <tr>
                <th className="px-6 py-3.5">Timestamp</th>
                <th className="px-4 py-3.5">Actor</th>
                <th className="px-4 py-3.5">Action</th>
                <th className="px-4 py-3.5">Resource</th>
                <th className="px-6 py-3.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border-subtle">
              {filtered.map((log) => (
                <tr key={log.id} className="hover:bg-bg-primary/40">
                  <td className="px-6 py-3.5 text-xs text-text-muted whitespace-nowrap">
                    {formatDateTime(log.timestamp)}
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-xs text-ink-950">{log.actorName}</div>
                    <div className="text-caption text-text-muted capitalize">{log.actorRole}</div>
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge tone={log.severity === 'warning' ? 'warning' : log.severity === 'critical' ? 'danger' : 'mint'}>
                      <ShieldCheck className="h-3 w-3" /> {log.action}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5 text-xs font-mono text-ink-900">
                    {log.resource} · {log.resourceId}
                  </td>
                  <td className="px-6 py-3.5 text-xs text-text-secondary">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
