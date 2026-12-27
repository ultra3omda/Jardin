'use client';

import { useDelayedFlag } from '@/lib/ui/use-delayed-flag';

const LINES = 6;

/**
 * Holds the place of the menu while it is not known: six lines on the night surface, never an
 * empty menu. A menu that comes at once shows none of them, and they stay still for somebody
 * who asked for less movement.
 */
export function MenuSkeleton() {
  const isShown = useDelayedFlag(true);
  if (!isShown) return null;

  return (
    <div aria-hidden="true" className="flex-1 space-y-3 px-4 py-5">
      {Array.from({ length: LINES }, (_, line) => (
        <div key={line} className="h-9 rounded-md bg-night-active motion-safe:animate-pulse" />
      ))}
    </div>
  );
}
