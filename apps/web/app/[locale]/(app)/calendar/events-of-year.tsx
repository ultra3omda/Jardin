'use client';

import {
  CalendarDays,
  Flag,
  PartyPopper,
  PencilLine,
  TreePalm,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId } from 'react';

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

/** A type is a category, not a status: an icon and a word, no colour. */
const TYPE_ICON: Record<CalendarEventType, LucideIcon> = {
  VACATION: TreePalm,
  HOLIDAY: Flag,
  EVENT: PartyPopper,
  EXAM: PencilLine,
  MEETING: Users,
};

/** The days without school stand back, over their whole line. */
const NO_SCHOOL: readonly CalendarEventType[] = ['VACATION', 'HOLIDAY'];

const MONTH = { month: 'long', year: 'numeric' } as const;
/** `2027-06`, of `2027-06-19T00:00:00.000Z`. */
const MONTH_LENGTH = 7;

interface Props {
  year: string;
  /** Both left out for those who only read the calendar. */
  onAdd?: () => void;
  onDelete?: (event: CalendarEvent) => void;
}

/** What a school year holds: what is still to come, and what is over folded under it. */
export function EventsOfYear({ year, onAdd, onDelete }: Props): JSX.Element {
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
        description={t(onAdd ? 'addFirst' : 'noneForReaders')}
        action={onAdd && { label: t('addOne'), onClick: onAdd }}
      />
    );
  }
  const past = events.data.filter((event) => isOver(event, today));
  const toCome = events.data.filter((event) => !isOver(event, today));
  return (
    <div className="space-y-6">
      {toCome.length > 0 && <Months events={toCome} onDelete={onDelete} />}
      {past.length > 0 && (
        <details open={toCome.length === 0} className="space-y-4">
          <summary className="w-fit cursor-pointer rounded-sm py-2 text-sm font-medium text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">
            {t('past', { count: past.length })}
          </summary>
          <Months events={past} onDelete={onDelete} />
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

/** The events under the month they start in, in the order they came. */
function byMonth(events: CalendarEvent[]): [month: string, CalendarEvent[]][] {
  const months = new Map<string, CalendarEvent[]>();
  for (const event of events) {
    const month = event.startDate.slice(0, MONTH_LENGTH);
    months.set(month, [...(months.get(month) ?? []), event]);
  }
  return [...months];
}

interface ListProps {
  events: CalendarEvent[];
  onDelete: Props['onDelete'];
}

function Months({ events, onDelete }: ListProps): JSX.Element {
  const { day } = useFormats();
  // The same month may hold what is over and what is to come: each list names its own.
  const id = useId();
  return (
    <div className="space-y-6">
      {byMonth(events).map(([month, ofMonth]) => (
        <section key={month} aria-labelledby={`${id}-${month}`} className="space-y-2">
          <h2
            id={`${id}-${month}`}
            className="text-lg font-semibold leading-[1.625rem] text-foreground first-letter:capitalize"
          >
            {day(`${month}-01`, MONTH)}
          </h2>
          <ul className="divide-y divide-hairline overflow-hidden rounded-lg border border-hairline bg-card">
            {ofMonth.map((event) => (
              <EventLine key={event.id} event={event} onDelete={onDelete} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function EventLine({ event, onDelete }: { event: CalendarEvent } & Pick<ListProps, 'onDelete'>) {
  const t = useTranslations('calendar');
  const tCommon = useTranslations('common');
  const daysOf = useDaysOf();
  const { title, type, notes } = event;
  const TypeIcon = TYPE_ICON[type];
  return (
    <li
      className={cn(
        'flex flex-wrap items-start gap-x-6 gap-y-2 px-4 py-3 text-sm sm:px-5',
        NO_SCHOOL.includes(type) && 'bg-sunken',
      )}
    >
      <div className="min-w-0 flex-1 basis-60 space-y-0.5">
        <p className="text-muted-foreground first-letter:capitalize">{daysOf(event)}</p>
        <p dir="auto" className="text-base font-semibold leading-6 text-foreground">
          {title}
        </p>
        {notes && <LongText text={notes} about={title} className="text-muted-foreground" />}
      </div>
      <p className="inline-flex min-h-9 items-center gap-2 text-muted-foreground">
        <TypeIcon className="h-5 w-5 shrink-0" aria-hidden="true" />
        {t(`types.${type}`)}
      </p>
      {onDelete && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={tCommon('labelled', { label: tCommon('delete'), value: title })}
          className="text-negative hover:bg-negative-soft"
          onClick={() => onDelete(event)}
        >
          {tCommon('delete')}
        </Button>
      )}
    </li>
  );
}
