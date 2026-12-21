import type { ButtonHTMLAttributes } from 'react';
import { Icon } from './Icon';

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'operational' | 'danger';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: string;
  loading?: boolean;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-secondary text-white border border-primary hover:bg-primary focus:outline-none focus:ring-2 focus:ring-secondary focus:ring-offset-2',
  secondary:
    'bg-white text-ink border border-border-active hover:bg-surface-low hover:border-slate-400',
  ghost: 'bg-transparent text-ink-secondary hover:bg-surface-low border border-transparent',
  operational:
    'bg-operational text-white border border-emerald-600 hover:bg-emerald-600',
  danger: 'bg-error text-white border border-red-700 hover:bg-red-700',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'px-2.5 py-1.5 text-label-md',
  md: 'px-4 py-2 text-label-md',
  lg: 'px-5 py-2.5 text-label-md',
};

export function Button({
  variant = 'primary',
  size = 'md',
  icon,
  loading = false,
  fullWidth = false,
  children,
  className = '',
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      className={[
        'inline-flex items-center justify-center gap-1.5 rounded font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed',
        variantClasses[variant],
        sizeClasses[size],
        fullWidth ? 'w-full' : '',
        className,
      ].join(' ')}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
      ) : (
        icon && <Icon name={icon} className="text-[18px]" />
      )}
      {children}
    </button>
  );
}
