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
    'bg-mint-300 text-ink-950 hover:bg-mint-400 active:bg-mint-500 font-semibold border border-transparent shadow-sm',
  secondary:
    'bg-bg-subtle text-ink-900 hover:bg-ink-200/70 active:bg-ink-200 border border-transparent',
  outline:
    'bg-white text-ink-900 border border-border-strong hover:bg-ink-50 active:bg-ink-100',
  ghost:
    'bg-transparent text-ink-700 hover:bg-ink-100 active:bg-ink-200/60 border border-transparent',
  danger:
    'bg-status-danger text-white hover:bg-red-700 active:bg-red-800 border border-transparent shadow-sm',
};

const sizeClasses: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'h-8 px-3 text-xs rounded-full gap-1.5',
  md: 'h-10 px-4 text-sm rounded-full gap-2',
  lg: 'h-12 px-6 text-sm rounded-full gap-2.5 font-semibold',
  icon: 'h-9 w-9 rounded-full justify-center p-0',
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
          'inline-flex items-center justify-center whitespace-nowrap font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-400 focus-visible:ring-offset-2 disabled:opacity-50 disabled:pointer-events-none cursor-pointer',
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
