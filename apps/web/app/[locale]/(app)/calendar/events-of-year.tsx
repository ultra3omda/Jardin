'use client';

import { CalendarDays } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { LongText } from '@/components/ui/long-text';
import { Skeleton } from '@/components/ui/skeleton';
import {
  isOver,
  useCalendar,
  type CalendarEvent,
  type CalendarEventType,
} from '@/lib/api/calendar';
import { useSchoolClock } from '@/lib/api/school-clock';
import { useFormats } from '@/lib/i18n/use-formats';
import { cn } from '@/lib/utils';

const TYPE_BADGE: Record<CalendarEventType, string> = {
  VACATION: 'bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-200',
  HOLIDAY: 'bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-200',
  EVENT: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-200',
  EXAM: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-200',
  MEETING: 'bg-violet-100 text-violet-800 dark:bg-violet-900/30 dark:text-violet-200',
};

interface Props {
  year: string;
  /** Left out for those who only read the calendar. */
  onDelete?: (event: CalendarEvent) => void;
}

/** What a school year holds: what is still to come, and what is over folded under it. */
export function EventsOfYear({ year, onDelete }: Props): JSX.Element {
  const t = useTranslations('calendar');
  const events = useCalendar(year);
  const today = useSchoolClock().today();

  if (events.isLoading) {
    return (
      <div role="status" aria-label={t('loading')} className="space-y-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-16 w-full rounded-lg" />
        ))}
      </div>
    );
  }
  if (events.isError) return <ErrorRetry message={t('notLoaded')} onRetry={events.refetch} />;
  if (!events.data?.length) {
    return (
      <EmptyState
        icon={<CalendarDays className="h-8 w-8" />}
        title={t('noneIn', { year })}
        description={t(onDelete ? 'addFirst' : 'noneForReaders')}
      />
    );
  }
  const past = events.data.filter((event) => isOver(event, today));
  const toCome = events.data.filter((event) => !isOver(event, today));
  return (
    <div className="space-y-4">
      {toCome.length > 0 && <EventList events={toCome} onDelete={onDelete} />}
      {past.length > 0 && (
        <details open={toCome.length === 0} className="space-y-3">
          <summary className="w-fit cursor-pointer rounded-sm py-1 text-sm font-medium text-ink-500 hover:underline">
            {t('past', { count: past.length })}
          </summary>
          <EventList events={past} onDelete={onDelete} />
        </details>
      )}
    </div>
  );
}

/** When an event is: a day, or from one to another. */
function useDaysOf(): (event: CalendarEvent) => string {
  const t = useTranslations('calendar');
  const { longDay } = useFormats();
  return ({ startDate, endDate }) => {
    const [start, end] = [longDay(startDate), longDay(endDate)];
    return start === end ? start : t('fromTo', { start, end });
  };
}

function EventList({
  events,
  onDelete,
}: {
  events: CalendarEvent[];
  onDelete: Props['onDelete'];
}): JSX.Element {
  const t = useTranslations('calendar');
  const tCommon = useTranslations('common');
  const daysOf = useDaysOf();
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-lg border bg-card">
      {events.map((event) => {
        const { id, title, type, notes } = event;
        return (
          <li key={id} className="flex flex-wrap items-start gap-x-6 gap-y-2 p-4 text-sm">
            <div className="min-w-0 flex-1 basis-60 space-y-1">
              <p className="text-ink-500 first-letter:uppercase">{daysOf(event)}</p>
              <p dir="auto" className="text-base font-medium text-navy-900">
                {title}
              </p>
              {notes && <LongText text={notes} about={title} className="text-ink-500" />}
            </div>
            <span
              className={cn(
                'inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium',
                TYPE_BADGE[type],
              )}
            >
              {t(`types.${type}`)}
            </span>
            {onDelete && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={tCommon('labelled', { label: tCommon('delete'), value: title })}
                className="text-destructive"
                onClick={() => onDelete(event)}
              >
                {tCommon('delete')}
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
