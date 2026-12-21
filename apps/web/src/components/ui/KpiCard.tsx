import { Icon } from './Icon';
import { ProgressBar } from './ProgressBar';

interface KpiCardProps {
  label: string;
  value: string | number;
  subvalue?: string;
  icon?: string;
  trend?: string;
  trendUp?: boolean;
  progress?: number;
  iconTone?: 'primary' | 'success' | 'warning' | 'danger' | 'info';
}

const iconToneClasses: Record<string, string> = {
  primary: 'bg-blue-50 text-secondary',
  success: 'bg-emerald-50 text-emerald-600',
  warning: 'bg-amber-50 text-amber-600',
  danger: 'bg-red-50 text-red-600',
  info: 'bg-blue-50 text-blue-600',
};

export function KpiCard({
  label,
  value,
  subvalue,
  icon,
  trend,
  trendUp = true,
  progress,
  iconTone = 'primary',
}: KpiCardProps) {
  return (
    <div className="bg-white border border-border rounded-lg p-5 flex flex-col justify-between shadow-level-1 hover:shadow-level-2 transition-shadow">
      <div className="flex items-center justify-between">
        <span className="text-label-sm text-ink-secondary uppercase tracking-wider font-semibold">{label}</span>
        {icon && (
          <span className={`p-2 rounded-lg ${iconToneClasses[iconTone]}`}>
            <Icon name={icon} className="text-[20px]" />
          </span>
        )}
      </div>
      <div className="mt-3">
        <div className="flex items-baseline gap-2">
          <span className="text-headline-xl text-ink font-bold tracking-tight">{value}</span>
          {subvalue && <span className="text-body-sm text-ink-secondary">{subvalue}</span>}
        </div>
        {(trend || progress !== undefined) && (
          <div className="flex items-center gap-3 mt-2">
            {trend && (
              <span
                className={`inline-flex items-center gap-0.5 text-label-sm font-semibold px-1.5 py-0.5 rounded ${
                  trendUp ? 'text-emerald-700 bg-emerald-50' : 'text-red-700 bg-red-50'
                }`}
              >
                <Icon name={trendUp ? 'arrow_upward' : 'arrow_downward'} className="text-[14px]" />
                {trend}
              </span>
            )}
            {progress !== undefined && (
              <div className="flex-1">
                <ProgressBar value={progress} size="sm" />
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
