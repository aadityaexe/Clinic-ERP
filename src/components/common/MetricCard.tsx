import React from 'react';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { Card } from './Card';
import { cn } from '@/utils/cn';

export interface MetricCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  trend?: string;
  trendPositive?: boolean;
  icon?: React.ReactNode;
  variant?: 'default' | 'glass' | 'dark' | 'mint';
  className?: string;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  sublabel,
  trend,
  trendPositive = true,
  icon,
  variant = 'default',
  className,
}) => {
  const isDark = variant === 'dark';
  const isMint = variant === 'mint';

  return (
    <Card
      variant={variant}
      padding="md"
      className={cn(
        'flex flex-col justify-between gap-4 hover:-translate-y-0.5 hover:shadow-[var(--shadow-glass)]',
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span
          className={cn(
            'text-caption font-semibold uppercase tracking-[0.08em] leading-tight',
            isDark ? 'text-white/70' : isMint ? 'text-ink-900/80' : 'text-text-muted'
          )}
        >
          {label}
        </span>
        {icon && (
          <div
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl',
              isDark
                ? 'bg-white/10 text-mint-200 border border-white/10'
                : isMint
                  ? 'bg-ink-950 text-mint-200'
                  : 'bg-ink-100 text-ink-900'
            )}
          >
            {icon}
          </div>
        )}
      </div>

      <div className="space-y-2">
        <div
          className={cn(
            'text-display font-bold leading-none tracking-tight tabular-nums',
            isDark ? 'text-white' : 'text-ink-950'
          )}
        >
          {value}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {trend && (
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full px-2 py-1 text-caption font-semibold leading-none',
                isDark
                  ? 'bg-mint-200/20 text-mint-200'
                  : trendPositive
                    ? 'bg-status-success-bg text-status-success'
                    : 'bg-status-danger-bg text-status-danger'
              )}
            >
              {trendPositive ? (
                <ArrowUpRight className="h-3 w-3 shrink-0" />
              ) : (
                <ArrowDownRight className="h-3 w-3 shrink-0" />
              )}
              {trend}
            </span>
          )}
          {sublabel && (
            <span
              className={cn(
                'text-caption',
                isDark ? 'text-white/70' : isMint ? 'text-ink-900/75' : 'text-text-secondary'
              )}
            >
              {sublabel}
            </span>
          )}
        </div>
      </div>
    </Card>
  );
};
