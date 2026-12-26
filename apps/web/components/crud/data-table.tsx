import type { ReactNode, TdHTMLAttributes } from 'react';

import { Table, TableBody, TableHead, Td, Th, Tr } from '@/components/ui/data-table';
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
const PADDING = 'px-2 xl:px-4';

/**
 * The table of the pages about money, with many columns. It is drawn by the table of the site
 * (`components/ui/data-table.tsx`): the one header, the hairlines and the numbers of every list.
 */
export function DataTable({ label, columns, children }: DataTableProps) {
  return (
    <Table label={label}>
      <TableHead>
        {columns.map(({ name, isNumber, isActions, control, className }) => (
          <Th
            key={name}
            isNumber={isNumber}
            isActions={isActions && !control}
            className={cn(PADDING, className)}
          >
            {control ?? name}
          </Th>
        ))}
      </TableHead>
      <TableBody>{children}</TableBody>
    </Table>
  );
}

interface DataRowProps {
  /** The page of what the row shows: a click anywhere on the row leads there. The cell that names the
   * row holds a `RowLink`: it is the way in for the keyboard. */
  href?: string;
  children: ReactNode;
}

export function DataRow({ href, children }: DataRowProps) {
  return <Tr href={href}>{children}</Tr>;
}

interface DataCellProps extends TdHTMLAttributes<HTMLTableCellElement> {
  isNumber?: boolean;
}

/** A cell that may hold two lines: it starts at the top, with room above and under. */
export function DataCell({ isNumber, className, ...props }: DataCellProps) {
  return <Td isNumber={isNumber} className={cn(PADDING, 'py-3 align-top', className)} {...props} />;
}
