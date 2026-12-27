'use client';

import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';

import { cn } from '@/lib/utils';

interface Props {
  /** What is listed, for screen readers. */
  label: string;
  /** The rows shown are those of before: the new ones are on their way. */
  isStale?: boolean;
  /** For the table itself. */
  className?: string;
  /** For the box around it: a height, when there may be hundreds of lines. */
  boxClassName?: string;
  /** Its `<thead>` and its `<tbody>`. */
  children: ReactNode;
}

/**
 * A table that may be wider than the screen. A finger scrolls it; for the keyboard it becomes one
 * more stop, but only when a part of it is hidden.
 */
export function WideTable({ label, isStale, className, boxClassName, children }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const isCut = useIsCut(box);
  return (
    <div
      ref={box}
      aria-busy={isStale}
      {...(isCut && { role: 'group', 'aria-label': label, tabIndex: 0 })}
      className={cn(
        'relative overflow-x-auto rounded-lg border border-hairline bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        boxClassName,
      )}
    >
      <table aria-label={label} className={cn('w-full text-sm', className)}>
        {children}
      </table>
    </div>
  );
}

/** Follows the size of the box and of what it holds. */
function useIsCut(box: RefObject<HTMLElement>): boolean {
  const [isCut, setCut] = useState(false);
  useEffect(() => {
    const element = box.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() =>
      setCut(
        element.scrollWidth > element.clientWidth || element.scrollHeight > element.clientHeight,
      ),
    );
    observer.observe(element);
    for (const content of element.children) observer.observe(content);
    return () => observer.disconnect();
  }, [box]);
  return isCut;
}
