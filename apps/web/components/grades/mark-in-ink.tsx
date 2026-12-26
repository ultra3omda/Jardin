'use client';

import { useFormats } from '@/lib/i18n/use-formats';

/**
 * A mark over its scale, written in ink: never red or green
 * (design-system/klasso/MASTER.md § 4.3). A plain dash when there is none.
 */
export function MarkInInk({ value, outOf = 20 }: { value: number | null; outOf?: number }) {
  const { average } = useFormats();
  if (value === null) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="whitespace-nowrap font-semibold tabular-nums text-foreground">
      {average(value)}/{outOf}
    </span>
  );
}
