'use client';

import { CloudOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef } from 'react';

import { Button } from '@/components/ui/button';
import { useOutOfDate } from '@/lib/api/use-out-of-date';
import { useFormats } from '@/lib/i18n/use-formats';
import { cn } from '@/lib/utils';

const STRIP =
  'sticky top-0 z-20 flex items-start gap-2 border-b border-ambre-200 bg-ambre-50 px-4 py-2 text-sm text-ink-700 sm:items-center sm:px-6';

/** Tells the page how much of its top is taken: what sticks there too goes below the notice. */
function useMeasuredHeight() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const strip = ref.current;
    if (!strip || typeof ResizeObserver === 'undefined') return undefined;
    const { style } = document.documentElement;
    const observer = new ResizeObserver(() =>
      style.setProperty('--notice-height', `${strip.offsetHeight}px`),
    );
    observer.observe(strip);
    return () => {
      observer.disconnect();
      style.removeProperty('--notice-height');
    };
  }, []);
  return ref;
}

/** Since when the page has not been read again: without it, old figures pass for those of now. */
export function OutOfDateNotice() {
  const t = useTranslations('common');
  const { time, moment, dayOf } = useFormats();
  const { since, isReading, readAgain } = useOutOfDate();
  const ref = useMeasuredHeight();

  function sentence(readAt: string): string {
    const isToday = dayOf(readAt) === dayOf(new Date().toISOString());
    return isToday
      ? t('outOfDateTime', { time: time(readAt) })
      : t('outOfDateMoment', { moment: moment(readAt) });
  }

  return (
    <div ref={ref} className={cn(since !== null && STRIP)}>
      {since !== null && (
        <CloudOff className="mt-0.5 h-4 w-4 shrink-0 text-ambre-600 sm:mt-0" aria-hidden="true" />
      )}
      {/* Always in the page, so that a screen reader says what comes into it. */}
      <p role="status">{since !== null && sentence(new Date(since).toISOString())}</p>
      {since !== null && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="ms-auto shrink-0 print:hidden"
          disabled={isReading}
          onClick={readAgain}
        >
          {t('retry')}
        </Button>
      )}
    </div>
  );
}
