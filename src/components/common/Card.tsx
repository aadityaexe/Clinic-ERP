import React from 'react';
import { cn } from '@/utils/cn';

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'glass' | 'floating' | 'dark' | 'mint' | 'subtle';
  padding?: 'none' | 'sm' | 'md' | 'lg' | 'xl';
}

const variantClasses: Record<NonNullable<CardProps['variant']>, string> = {
  default: 'glass-base text-text-primary',
  glass: 'glass-surface text-text-primary',
  floating: 'glass-floating text-text-primary',
  dark: 'glass-dark text-white',
  mint: 'bg-mint-100/80 border border-mint-200/90 text-ink-950 shadow-[var(--shadow-card)]',
  subtle: 'bg-bg-subtle border border-border-subtle text-text-primary',
};

const paddingClasses: Record<NonNullable<CardProps['padding']>, string> = {
  none: '',
  sm: 'p-2',        /* 8px */
  md: 'p-4',        /* 16px */
  lg: 'p-4 sm:p-6', /* 16px / 24px */
  xl: 'p-6 sm:p-8', /* 24px / 32px */
};

export const Card: React.FC<CardProps> = ({
  variant = 'default',
  padding = 'md',
  className,
  children,
  ...props
}) => {
  return (
    <div
      className={cn(
        'rounded-2xl transition-all duration-200',
        variantClasses[variant],
        paddingClasses[padding],
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
};
