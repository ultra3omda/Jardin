'use client';

import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Where the bar holds while the list scrolls, and where it comes from. */
const PLACE = {
  top: 'top-[calc(var(--notice-height,0px)+0.5rem)] motion-safe:slide-in-from-top-2',
  bottom: 'bottom-4 motion-safe:slide-in-from-bottom-2',
} as const;

interface Props {
  count: number;
  onClear: () => void;
  /**
   * `bottom` for a bar written after its list: it rises from the bottom of the screen
   * (design-system/klasso/pages/eleves-classes.md). A bar written before its list holds at the top.
   */
  placement?: keyof typeof PLACE;
  /** What can be done with them all. */
  children: ReactNode;
}

/** Appears once some lines of a list are chosen, with how many they are and what can be done with them all. */
export function BulkActionBar({ count, onClear, placement = 'top', children }: Props) {
  const t = useTranslations('common');
  if (count === 0) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'sticky z-10 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg bg-night px-4 py-2 text-sm text-on-night shadow-floating duration-reveal ease-enter motion-safe:animate-in motion-safe:fade-in',
        PLACE[placement],
      )}
    >
      <span className="font-semibold tabular-nums">{t('selected', { count })}</span>
      <div className="ms-auto flex flex-wrap items-center gap-2">
        {children}
        <Button
          type="button"
          variant="ghost"
          onClick={onClear}
          className="text-on-night hover:bg-night-active"
        >
          {t('clearSelection')}
        </Button>
      </div>
    </div>
  );
}
