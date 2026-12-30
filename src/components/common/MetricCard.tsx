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
  variant?: 'default' | 'dark' | 'mint';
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
      className={cn('flex flex-col justify-between gap-2.5', className)}
    >
      <div className="flex items-start justify-between gap-2.5">
        <span
          className={cn(
            'text-[11px] font-semibold uppercase tracking-wider leading-tight',
            isDark ? 'text-white/65' : isMint ? 'text-ink-800/80' : 'text-text-muted'
          )}
        >
          {label}
        </span>
        {icon && (
          <div
            className={cn(
              'flex h-8 w-8 shrink-0 items-center justify-center rounded-xl',
              isDark
                ? 'bg-white/10 text-mint-300'
                : isMint
                  ? 'bg-ink-950 text-mint-300'
                  : 'bg-ink-100 text-ink-900'
            )}
          >
            {icon}
          </div>
        )}
      </div>

      <div>
        <div
          className={cn(
            'font-display text-2xl sm:text-[1.75rem] font-bold leading-none tracking-tight',
            isDark ? 'text-white' : 'text-ink-950'
          )}
        >
          {value}
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          {trend && (
            <span
              className={cn(
                'inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] font-semibold',
                isDark
                  ? 'bg-mint-300/20 text-mint-200'
                  : trendPositive
                    ? 'bg-status-success-bg text-status-success'
                    : 'bg-status-danger-bg text-status-danger'
              )}
            >
              {trendPositive ? (
                <ArrowUpRight className="h-3 w-3" />
              ) : (
                <ArrowDownRight className="h-3 w-3" />
              )}
              {trend}
            </span>
          )}
          {sublabel && (
            <span
              className={cn(
                'text-xs',
                isDark ? 'text-white/65' : isMint ? 'text-ink-800/75' : 'text-text-secondary'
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
