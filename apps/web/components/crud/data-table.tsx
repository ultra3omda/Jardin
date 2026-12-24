import type { ReactNode, TdHTMLAttributes } from 'react';

import { cn } from '@/lib/utils';

export interface DataColumn {
  name: string;
  /** Amounts and counts are compared from their last figure: they end on the same line. */
  isNumber?: boolean;
  /** The buttons of a row need no heading to be seen, only one to be heard. */
  isActions?: boolean;
  /** For the look of a column that a phone leaves out, the same as its cells. */
  className?: string;
}

export interface DataTableProps {
  /** What the rows are: « Factures ». */
  label: string;
  columns: DataColumn[];
  /** The rows: `DataRow`, made of `DataCell`. */
  children: ReactNode;
}

/** A table. Wider than a phone, it scrolls inside its frame, with the keyboard too. */
export function DataTable({ label, columns, children }: DataTableProps) {
  return (
    <div
      role="group"
      aria-label={label}
      tabIndex={0}
      className="relative overflow-x-auto rounded-xl border bg-white shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <table aria-label={label} className="w-full text-sm">
        <thead>
          <tr className="border-b bg-slate-50 text-xs font-semibold text-navy-700">
            {columns.map(({ name, isNumber, isActions, className }) => (
              <th
                key={name}
                scope="col"
                className={cn('px-4 py-3', isNumber ? 'text-end' : 'text-start', className)}
              >
                {isActions ? <span className="sr-only">{name}</span> : name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function DataRow({ children }: { children: ReactNode }) {
  return <tr className="border-b last:border-0 hover:bg-slate-50">{children}</tr>;
}

interface DataCellProps extends TdHTMLAttributes<HTMLTableCellElement> {
  isNumber?: boolean;
}

export function DataCell({ isNumber, className, ...props }: DataCellProps) {
  return (
    <td
      className={cn(
        'px-4 py-3 align-top',
        isNumber && 'whitespace-nowrap text-end tabular-nums',
        className,
      )}
      {...props}
    />
  );
}
