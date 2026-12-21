interface ProgressBarProps {
  value: number;
  color?: string;
  size?: 'sm' | 'md';
  label?: string;
  showValue?: boolean;
}

const sizeClasses: Record<'sm' | 'md', string> = {
  sm: 'h-1.5',
  md: 'h-2.5',
};

export function ProgressBar({ value, color, size = 'md', label, showValue = false }: ProgressBarProps) {
  const clamped = Math.min(100, Math.max(0, value));

  return (
    <div className="flex flex-col gap-1">
      {(label || showValue) && (
        <div className="flex items-center justify-between">
          {label && <span className="text-label-sm text-ink-secondary uppercase tracking-wider font-semibold">{label}</span>}
          {showValue && <span className="text-label-sm text-ink font-semibold tabular-nums">{clamped}%</span>}
        </div>
      )}
      <div className={`w-full bg-surface-low rounded-full overflow-hidden ${sizeClasses[size]}`}>
        <div
          className={`h-full rounded-full transition-all ${color || 'bg-secondary'}`}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  );
}
