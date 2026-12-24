import type { ReactNode, TdHTMLAttributes } from 'react';

import { cn } from '@/lib/utils';

export interface FeeColumn {
  name: string;
  /** Amounts end on the same line, so that they can be compared. */
  isNumber?: boolean;
  /** Said to screen readers only: the column of the buttons needs no title. */
  isUntitled?: boolean;
  /** Stands for the name: the box that chooses every line. */
  control?: ReactNode;
}

interface Props {
  /** What the lines are. */
  label: string;
  columns: readonly FeeColumn[];
  /** `<tr>` made of `FeeCell`. */
  children: ReactNode;
}

/** Less space between the columns where a table may be wider than the screen. */
const PADDING = 'px-2 py-3 xl:px-4';

/**
 * The table of a page about fees. On a phone it scrolls in its frame, with the keyboard too:
 * `relative` holds there what is only heard, or the whole page would slide with it.
 */
export function FeeTable({ label, columns, children }: Props) {
  return (
    <div
      role="group"
      aria-label={label}
      tabIndex={0}
      className="relative overflow-x-auto rounded-lg border bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <table aria-label={label} className="min-w-full divide-y divide-border text-sm">
        <thead className="bg-muted/50">
          <tr>
            {columns.map(({ name, isNumber, isUntitled, control }) => (
              <th
                key={name}
                scope="col"
                className={cn(
                  PADDING,
                  'text-xs font-semibold text-muted-foreground',
                  isNumber ? 'text-end' : 'text-start',
                )}
              >
                {control ?? (isUntitled ? <span className="sr-only">{name}</span> : name)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">{children}</tbody>
      </table>
    </div>
  );
}

export function FeeCell({
  isNumber,
  className,
  ...cell
}: TdHTMLAttributes<HTMLTableCellElement> & Pick<FeeColumn, 'isNumber'>) {
  return (
    <td
      className={cn(
        PADDING,
        'align-top',
        isNumber && 'whitespace-nowrap text-end tabular-nums',
        className,
      )}
      {...cell}
    />
  );
}

interface ActionsProps {
  /** Long names go one under the other when the screen has no room for them side by side. */
  areLong?: boolean;
  children: ReactNode;
}

/** The buttons of a line. */
export const FeeActions = ({ areLong, children }: ActionsProps) => (
  <div className={cn('flex justify-end gap-2', areLong && 'flex-wrap xl:flex-nowrap')}>
    {children}
  </div>
);

const TONES = {
  good: 'bg-emerald-100 text-emerald-800',
  waiting: 'bg-amber-100 text-amber-800',
  late: 'bg-rose-100 text-rose-800',
  over: 'bg-gray-100 text-gray-600',
};

/** A state in a word or two. */
export function FeeBadge({ tone, children }: { tone: keyof typeof TONES; children: ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium',
        TONES[tone],
      )}
    >
      {children}
    </span>
  );
}
