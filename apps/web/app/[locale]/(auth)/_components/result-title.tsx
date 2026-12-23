import { useEffect, useRef, type ReactNode } from 'react';

import { CardTitle } from '@/components/ui/card';

/**
 * Title of a card that takes the place of a form or a loader. It takes the
 * focus, which the button that was pressed has lost, so that a screen reader
 * says what happened.
 */
export function ResultTitle({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLHeadingElement>(null);

  useEffect(() => ref.current?.focus(), []);

  return (
    <CardTitle
      as="h1"
      ref={ref}
      tabIndex={-1}
      className="flex items-center gap-2 focus:outline-none"
    >
      {children}
    </CardTitle>
  );
}
