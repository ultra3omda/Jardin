import { School } from 'lucide-react';

import { cn } from '@/lib/utils';

import { colourOf } from './subject-colours';

/**
 * The sign of a class, on the tint of its level: the classes of one level are seen together. The
 * level stands beside it in words.
 */
export function ClassSign({ level }: { level: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex h-12 w-12 shrink-0 items-center justify-center rounded-lg',
        colourOf(level),
      )}
    >
      <School className="h-6 w-6" />
    </span>
  );
}
