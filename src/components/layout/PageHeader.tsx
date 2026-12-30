import React from 'react';
import { cn } from '@/utils/cn';

export interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  eyebrow,
  title,
  description,
  actions,
  className,
}) => {
  return (
    <div
      className={cn(
        'flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between pb-4',
        className
      )}
    >
      <div className="space-y-2">
        {eyebrow && (
          <div className="inline-flex items-center gap-2 text-caption font-semibold uppercase tracking-[0.14em] text-mint-700">
            <span className="h-1.5 w-1.5 rounded-full bg-mint-500" />
            {eyebrow}
          </div>
        )}
        <h1 className="text-display font-bold text-ink-950">{title}</h1>
        {description && (
          <p className="max-w-2xl text-body text-text-secondary leading-relaxed">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
};
