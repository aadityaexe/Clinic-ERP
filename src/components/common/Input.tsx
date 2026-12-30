import React, { useId } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '@/utils/cn';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, className, id, ...props }, ref) => {
    const autoId = useId();
    const inputId = id ?? autoId;
    const messageId = `${inputId}-msg`;
    return (
      <div className="space-y-1.5">
        {label && (
          <label htmlFor={inputId} className="block text-xs font-medium text-text-secondary">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error || hint ? messageId : undefined}
          className={cn(
            'h-10 w-full rounded-xl border border-border-strong bg-white px-3.5 text-sm text-text-primary placeholder:text-text-muted transition-colors focus:border-ink-950 focus:outline-none focus:ring-2 focus:ring-mint-300/60 disabled:bg-bg-subtle disabled:text-text-muted',
            error && 'border-status-danger focus:border-status-danger focus:ring-status-danger/20',
            className
          )}
          {...props}
        />
        {error ? (
          <p id={messageId} role="alert" className="text-xs text-status-danger">
            {error}
          </p>
        ) : hint ? (
          <p id={messageId} className="text-xs text-text-muted">
            {hint}
          </p>
        ) : null}
      </div>
    );
  }
);
Input.displayName = 'Input';

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, className, id, rows = 3, ...props }, ref) => {
    const autoId = useId();
    const inputId = id ?? autoId;
    const messageId = `${inputId}-err`;
    return (
      <div className="space-y-1.5">
        {label && (
          <label htmlFor={inputId} className="block text-xs font-medium text-text-secondary">
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={inputId}
          rows={rows}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? messageId : undefined}
          className={cn(
            'w-full rounded-xl border border-border-strong bg-white px-3.5 py-2.5 text-sm text-text-primary placeholder:text-text-muted transition-colors focus:border-ink-950 focus:outline-none focus:ring-2 focus:ring-mint-300/60',
            error && 'border-status-danger',
            className
          )}
          {...props}
        />
        {error && (
          <p id={messageId} role="alert" className="text-xs text-status-danger">
            {error}
          </p>
        )}
      </div>
    );
  }
);
Textarea.displayName = 'Textarea';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: { value: string; label: string }[];
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, options, className, id, ...props }, ref) => {
    const autoId = useId();
    const inputId = id ?? autoId;
    const messageId = `${inputId}-err`;
    return (
      <div className="space-y-1.5">
        {label && (
          <label htmlFor={inputId} className="block text-xs font-medium text-text-secondary">
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={inputId}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? messageId : undefined}
          className={cn(
            'h-10 w-full rounded-xl border border-border-strong bg-white px-3.5 text-sm text-text-primary transition-colors focus:border-ink-950 focus:outline-none focus:ring-2 focus:ring-mint-300/60',
            error && 'border-status-danger',
            className
          )}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {error && (
          <p id={messageId} role="alert" className="text-xs text-status-danger">
            {error}
          </p>
        )}
      </div>
    );
  }
);
Select.displayName = 'Select';

export interface SearchFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  containerClassName?: string;
  onClear?: () => void;
}

export const SearchField: React.FC<SearchFieldProps> = ({
  containerClassName,
  className,
  'aria-label': ariaLabel,
  placeholder,
  value,
  onClear,
  ...props
}) => {
  const hasValue = typeof value === 'string' && value.length > 0;
  return (
    <div className={cn('relative', containerClassName)}>
      <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
      <input
        type="search"
        value={value}
        aria-label={ariaLabel ?? placeholder ?? 'Search'}
        placeholder={placeholder}
        className={cn(
          'h-10 w-full rounded-full border border-border-subtle bg-bg-subtle/80 pl-10 text-sm text-text-primary placeholder:text-text-muted transition-all focus:border-ink-950/30 focus:bg-white focus:outline-none focus:ring-2 focus:ring-mint-300/60',
          hasValue && onClear ? 'pr-9' : 'pr-4',
          className
        )}
        {...props}
      />
      {hasValue && onClear && (
        <button
          type="button"
          onClick={onClear}
          aria-label="Clear search"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-ink-200/80 text-ink-700 hover:bg-ink-950 hover:text-white transition-colors cursor-pointer"
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
};
