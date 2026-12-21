import type { ReactNode } from 'react';

interface PageHeaderProps {
  badge?: ReactNode;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}

export function PageHeader({ badge, title, subtitle, actions }: PageHeaderProps) {
  return (
    <div className="flex items-start justify-between">
      <div className="flex flex-col gap-1">
        {badge && <div>{badge}</div>}
        <h1 className="text-headline-lg text-ink font-headline">{title}</h1>
        {subtitle && <p className="text-body-md text-ink-secondary">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
