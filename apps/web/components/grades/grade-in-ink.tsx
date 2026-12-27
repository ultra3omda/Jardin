'use client';

import { useFormats } from '@/lib/i18n/use-formats';
import { cn } from '@/lib/utils';

interface GradeInInkProps {
  /** The mark or the average; null when there is none yet. */
  value: number | null;
  outOf?: number;
  className?: string;
}

/**
 * A mark over its scale, written in ink whatever it is worth (design-system/klasso/MASTER.md
 * § 4.3): a mark is a quantity, not a verdict, and a child who reads it in red reads a failure.
 * Its figures keep their width, so that marks in a column line up; a dash stands for no mark.
 */
export function GradeInInk({ value, outOf = 20, className }: GradeInInkProps) {
  const { average } = useFormats();
  if (value === null) {
    return <span className={cn('text-sm text-muted-foreground', className)}>—</span>;
  }
  return (
    <span
      className={cn(
        'whitespace-nowrap text-sm font-semibold tabular-nums text-foreground',
        className,
      )}
    >
      {average(value)}/{outOf}
    </span>
  );
}
