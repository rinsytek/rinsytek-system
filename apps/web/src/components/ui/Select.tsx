import { forwardRef } from 'react';
import type { SelectHTMLAttributes } from 'react';
import { Icon } from './Icon';

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  hint?: string;
  icon?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, hint, icon, className = '', id, children, ...props }, ref) => {
    const selectId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="flex flex-col gap-1">
        {label && (
          <label htmlFor={selectId} className="text-label-sm text-ink-secondary uppercase tracking-wider font-semibold">
            {label}
          </label>
        )}
        <div className="relative">
          {icon && (
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-secondary">
              <Icon name={icon} className="text-[18px]" />
            </span>
          )}
          <select
            ref={ref}
            id={selectId}
            className={[
              'h-[38px] w-full rounded border bg-white px-3 pr-8 text-body-md text-ink transition-colors outline-none appearance-none',
              'border-border-active focus:border-secondary focus:ring-2 focus:ring-secondary/20',
              error && 'border-red-500 focus:border-red-500 focus:ring-red-500/20',
              icon && 'pl-9',
              className,
            ].join(' ')}
            {...props}
          >
            {children}
          </select>
          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-secondary">
            <Icon name="expand_more" className="text-[18px]" />
          </span>
        </div>
        {error && <p className="text-body-sm text-red-600">{error}</p>}
        {!error && hint && <p className="text-body-sm text-ink-secondary">{hint}</p>}
      </div>
    );
  }
);

Select.displayName = 'Select';
