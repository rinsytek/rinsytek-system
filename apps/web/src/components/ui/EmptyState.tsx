import type { ReactNode } from 'react';
import { Icon } from './Icon';

interface EmptyStateProps {
  icon: string;
  title: string;
  description?: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-6 text-center">
      <span className="flex items-center justify-center w-14 h-14 rounded-full bg-surface-low text-ink-secondary mb-4">
        <Icon name={icon} className="text-[28px]" />
      </span>
      <h3 className="text-headline-sm text-ink font-headline">{title}</h3>
      {description && <p className="text-body-md text-ink-secondary mt-1 max-w-sm">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
