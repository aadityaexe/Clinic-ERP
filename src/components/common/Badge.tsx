import React from 'react';
import { cn } from '@/utils/cn';

export type BadgeTone =
  | 'neutral'
  | 'mint'
  | 'dark'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info'
  | 'pending'
  | 'completed'
  | 'cancelled';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
  dot?: boolean;
}

const toneClasses: Record<BadgeTone, string> = {
  neutral: 'bg-ink-100 text-ink-700',
  mint: 'bg-mint-100 text-mint-700 border border-mint-200/70',
  dark: 'bg-ink-950 text-mint-200',
  success: 'bg-status-success-bg text-status-success',
  warning: 'bg-status-warning-bg text-status-warning',
  danger: 'bg-status-danger-bg text-status-danger',
  info: 'bg-status-info-bg text-status-info',
  pending: 'bg-status-pending-bg text-status-pending',
  completed: 'bg-status-completed-bg text-status-completed',
  cancelled: 'bg-status-cancelled-bg text-status-cancelled',
};

const dotClasses: Record<BadgeTone, string> = {
  neutral: 'bg-ink-500',
  mint: 'bg-mint-700',
  dark: 'bg-mint-200',
  success: 'bg-status-success',
  warning: 'bg-status-warning',
  danger: 'bg-status-danger',
  info: 'bg-status-info',
  pending: 'bg-status-pending',
  completed: 'bg-status-completed',
  cancelled: 'bg-status-cancelled',
};

export const Badge: React.FC<BadgeProps> = ({
  tone = 'neutral',
  dot = false,
  className,
  children,
  ...props
}) => {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-1 text-caption font-semibold leading-none whitespace-nowrap',
        toneClasses[tone],
        className
      )}
      {...props}
    >
      {dot && <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', dotClasses[tone])} />}
      {children}
    </span>
  );
};
