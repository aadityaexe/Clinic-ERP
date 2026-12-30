import React from 'react';
import { cn } from '@/utils/cn';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'mint' | 'secondary' | 'ghost' | 'danger' | 'outline';
  size?: 'sm' | 'md' | 'lg' | 'icon';
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantClasses: Record<NonNullable<ButtonProps['variant']>, string> = {
  primary:
    'bg-ink-950 text-white hover:bg-ink-800 active:bg-ink-900 shadow-sm border border-transparent',
  mint:
    'bg-mint-200 text-ink-950 hover:bg-mint-300 active:bg-mint-400 font-semibold border border-mint-300/60 shadow-sm',
  secondary:
    'bg-bg-subtle text-ink-900 hover:bg-ink-200/70 active:bg-ink-200 border border-transparent',
  outline:
    'bg-white text-ink-900 border border-border-strong hover:bg-ink-50 active:bg-ink-100',
  ghost:
    'bg-transparent text-ink-700 hover:bg-ink-100 active:bg-ink-200/60 border border-transparent',
  danger:
    'bg-status-danger text-white hover:bg-red-800 active:bg-red-900 border border-transparent shadow-sm',
};

const sizeClasses: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'h-8 px-4 text-caption rounded-full gap-1',     /* 32px h, 16px px, 12px text */
  md: 'h-10 px-4 text-caption rounded-full gap-2',    /* 40px h, 16px px, 12px text */
  lg: 'h-12 px-6 text-body rounded-full gap-2 font-semibold', /* 48px h, 24px px, 16px text */
  icon: 'h-10 w-10 rounded-full justify-center p-0',  /* 40px square */
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      className,
      variant = 'primary',
      size = 'md',
      loading = false,
      disabled,
      leftIcon,
      rightIcon,
      children,
      type = 'button',
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        className={cn(
          'inline-flex items-center justify-center whitespace-nowrap font-semibold transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-400 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none cursor-pointer',
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      >
        {loading ? (
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
        ) : (
          leftIcon
        )}
        {children}
        {!loading && rightIcon}
      </button>
    );
  }
);
Button.displayName = 'Button';
