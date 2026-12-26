import type * as React from 'react';

import { cn } from '@/lib/utils';

interface EyebrowProps {
  children: React.ReactNode;
  /** On a dark band: `text-on-night-muted`. */
  className?: string;
}

/**
 * Eyebrow — a few words above the title of a section. The thin line before them is the one
 * place where coral shows outside the logo: it decorates and says nothing.
 */
export function Eyebrow({ children, className }: EyebrowProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground',
        className,
      )}
    >
      <span aria-hidden className="h-0.5 w-6 rounded-full bg-spark" />
      {children}
    </span>
  );
}
