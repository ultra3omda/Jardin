import type { ReactNode, TdHTMLAttributes } from 'react';

import { WideTable } from '@/components/ui/wide-table';
import { cn } from '@/lib/utils';

export interface DataColumn {
  name: string;
  /** Amounts and counts are compared from their last figure: they end on the same line. */
  isNumber?: boolean;
  /** The buttons of a row need no heading to be seen, only one to be heard. */
  isActions?: boolean;
  /** Stands for the name: the box that chooses every row. */
  control?: ReactNode;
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

/** Less space between the columns where a table may be wider than the screen. */
const PADDING = 'px-2 py-3 xl:px-4';

/** The table of the pages about money. */
export function DataTable({ label, columns, children }: DataTableProps) {
  return (
    <WideTable label={label}>
      <thead>
        <tr className="border-b bg-slate-50 text-xs font-semibold text-navy-700">
          {columns.map(({ name, isNumber, isActions, control, className }) => (
            <th
              key={name}
              scope="col"
              className={cn(PADDING, isNumber ? 'text-end' : 'text-start', className)}
            >
              {control ?? (isActions ? <span className="sr-only">{name}</span> : name)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </WideTable>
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
        PADDING,
        'align-top',
        isNumber && 'whitespace-nowrap text-end tabular-nums',
        className,
      )}
      {...props}
    />
  );
}
