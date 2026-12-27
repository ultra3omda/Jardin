'use client';

import type { ReactNode } from 'react';

import { Table, TableBody, TableHead, Th } from '@/components/ui/data-table';

/** A column by its name alone, or with what its cells hold. */
export type StaffColumn =
  | string
  | {
      name: string;
      /** Amounts and counts end on the same line as their cells. */
      isNumber?: boolean;
      /** The buttons of a row: their heading is heard, not seen. */
      isActions?: boolean;
      /** For a column that a phone leaves out, the same as its cells. */
      className?: string;
    };

interface Props {
  /** What is listed, for screen readers. */
  label: string;
  columns: readonly StaffColumn[];
  /** The rows: `Tr`, made of `Td`. */
  children: ReactNode;
}

/** The table of the staff file: the same for everything that is kept there. */
export function StaffTable({ label, columns, children }: Props) {
  return (
    <Table label={label}>
      <TableHead>
        {columns.map((column) => {
          const { name, ...kind } = typeof column === 'string' ? { name: column } : column;
          return (
            <Th key={name} {...kind}>
              {name}
            </Th>
          );
        })}
      </TableHead>
      <TableBody>{children}</TableBody>
    </Table>
  );
}

/** For a row whose cells may hold more than one line: a type and its remark, a state and its reason. */
export const TALL_ROW = 'align-top [&>td]:py-2.5';
