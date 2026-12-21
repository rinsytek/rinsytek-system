import type { ReactNode } from 'react';
import { Icon } from './Icon';

export type BadgeTone = 'success' | 'info' | 'warning' | 'danger' | 'neutral' | 'primary';
type BadgeSize = 'sm' | 'md';

interface BadgeProps {
  children: ReactNode;
  tone?: BadgeTone;
  icon?: string;
  size?: BadgeSize;
  dot?: boolean;
}

const toneClasses: Record<BadgeTone, string> = {
  success: 'bg-emerald-50 text-emerald-700',
  info: 'bg-blue-50 text-blue-700',
  warning: 'bg-amber-50 text-amber-700',
  danger: 'bg-red-50 text-red-700',
  neutral: 'bg-surface-low text-slate-600',
  primary: 'bg-blue-50 text-blue-700',
};

const sizeClasses: Record<BadgeSize, string> = {
  sm: 'px-2 py-0.5 text-body-sm',
  md: 'px-2.5 py-1 text-label-md',
};

export function Badge({ children, tone = 'neutral', icon, size = 'md', dot = false }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-medium ${toneClasses[tone]} ${sizeClasses[size]}`}
    >
      {dot && (
        <span className="relative flex h-2 w-2">
          <span className="animate-pulse-dot absolute inline-flex h-full w-full rounded-full bg-current opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-current" />
        </span>
      )}
      {icon && <Icon name={icon} className="text-[16px]" />}
      {children}
    </span>
  );
}
