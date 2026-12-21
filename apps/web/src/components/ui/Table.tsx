import type { TdHTMLAttributes, ThHTMLAttributes, TableHTMLAttributes } from 'react';

export function Table({ className = '', children, ...props }: TableHTMLAttributes<HTMLTableElement>) {
  return (
    <div className="w-full overflow-x-auto">
      <table className={`w-full border-collapse ${className}`} {...props}>
        {children}
      </table>
    </div>
  );
}

export function THead({ className = '', children, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead className={`bg-surface-low ${className}`} {...props}>
      {children}
    </thead>
  );
}

export function TBody({ className = '', children, ...props }: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <tbody className={className} {...props}>
      {children}
    </tbody>
  );
}

export function TR({ className = '', children, ...props }: React.HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr className={className} {...props}>
      {children}
    </tr>
  );
}

export function TH({ className = '', children, ...props }: ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th
      className={`px-4 py-3.5 text-left text-label-sm uppercase tracking-wider text-ink-secondary font-semibold ${className}`}
      {...props}
    >
      {children}
    </th>
  );
}

interface TDProps extends TdHTMLAttributes<HTMLTableCellElement> {
  numeric?: boolean;
}

export function TD({ className = '', numeric = false, children, ...props }: TDProps) {
  return (
    <td
      className={`px-4 py-3.5 border-b border-border text-body-md text-ink ${numeric ? 'text-right tabular-nums text-numeric-table' : ''} ${className}`}
      {...props}
    >
      {children}
    </td>
  );
}
