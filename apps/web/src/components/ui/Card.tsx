import type { ReactNode } from 'react';

interface CardProps {
  title?: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}

export function Card({ title, subtitle, actions, children, className = '', bodyClassName = '' }: CardProps) {
  return (
    <div className={`bg-white border border-border rounded-lg shadow-level-1 ${className}`}>
      {(title || actions) && (
        <div className="px-5 py-4 border-b border-border flex items-center justify-between">
          <div>
            {title && <h3 className="text-headline-sm text-ink font-headline">{title}</h3>}
            {subtitle && <p className="text-body-sm text-ink-secondary mt-0.5">{subtitle}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={`p-5 ${bodyClassName}`}>{children}</div>
    </div>
  );
}

export interface StatCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  trend?: string;
  trendUp?: boolean;
  icon?: string;
  iconBg?: string;
  progress?: number;
}

export function StatCard({
  label,
  value,
  sublabel,
  trend,
  trendUp = true,
  icon,
  iconBg = 'bg-surface-low text-primary',
  progress,
}: StatCardProps) {
  return (
    <div className="bg-white border border-border rounded-lg p-4 flex flex-col justify-between shadow-level-1 hover:shadow-level-2 transition-shadow">
      <div className="flex items-center justify-between">
        <span className="text-label-sm text-ink-secondary uppercase tracking-wider">{label}</span>
        {icon && (
          <span className={`p-1.5 rounded-lg ${iconBg}`}>
            <span className="material-symbols-outlined text-[20px]">{icon}</span>
          </span>
        )}
      </div>
      <div className="mt-2">
        <div className="text-headline-xl text-ink font-bold tracking-tight">{value}</div>
        <div className="flex items-center gap-2 mt-1">
          {trend && (
            <span className={`inline-flex items-center gap-0.5 text-label-sm font-semibold ${
              trendUp ? 'text-emerald-700 bg-emerald-50' : 'text-red-700 bg-red-50'
            } px-1.5 py-0.5 rounded`}>
              <span className="material-symbols-outlined text-[14px]">
                {trendUp ? 'arrow_upward' : 'arrow_downward'}
              </span>
              {trend}
            </span>
          )}
          {sublabel && <span className="text-body-sm text-ink-secondary">{sublabel}</span>}
        </div>
      </div>
      {progress !== undefined && (
        <div className="mt-3">
          <div className="w-full bg-surface-low h-2 rounded-full overflow-hidden">
            <div
              className="bg-secondary h-full rounded-full transition-all"
              style={{ width: `${Math.min(100, progress)}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
