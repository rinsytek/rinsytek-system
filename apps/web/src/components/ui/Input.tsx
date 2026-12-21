import { forwardRef } from 'react';
import type { InputHTMLAttributes } from 'react';
import { Icon } from './Icon';

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
  icon?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, icon, className = '', id, ...props }, ref) => {
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, '-') : undefined);

    return (
      <div className="flex flex-col gap-1">
        {label && (
          <label htmlFor={inputId} className="text-label-sm text-ink-secondary uppercase tracking-wider font-semibold">
            {label}
          </label>
        )}
        <div className="relative">
          {icon && (
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-secondary">
              <Icon name={icon} className="text-[18px]" />
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            className={[
              'h-[38px] w-full rounded border bg-white px-3 text-body-md text-ink placeholder:text-ink-secondary transition-colors outline-none',
              'border-border-active focus:border-secondary focus:ring-2 focus:ring-secondary/20',
              error && 'border-red-500 focus:border-red-500 focus:ring-red-500/20',
              icon && 'pl-9',
              className,
            ].join(' ')}
            {...props}
          />
        </div>
        {error && <p className="text-body-sm text-red-600">{error}</p>}
        {!error && hint && <p className="text-body-sm text-ink-secondary">{hint}</p>}
      </div>
    );
  }
);

Input.displayName = 'Input';
