import type * as React from 'react';
import { cn } from '@/lib/utils';

/**
 * Base loading placeholder, to the shape of what is coming. Compose into higher-level skeletons
 * (table, KPI, card), and show them through `useDelayedFlag`, so that a quick answer shows none.
 * It stops moving under « reduce motion ».
 *
 * Marked `aria-hidden`: wrap a group in a container with
 * `role="status" aria-busy="true"` so screen readers announce loading once.
 */
export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('rounded-sm bg-sunken motion-safe:animate-pulse', className)}
      aria-hidden="true"
      {...props}
    />
  );
}
