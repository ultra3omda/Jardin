'use client';

import { CalendarDays } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { LongText } from '@/components/ui/long-text';
import { Skeleton } from '@/components/ui/skeleton';
import {
  CALENDAR_EVENT_TYPE_LABELS,
  eventDays,
  isOver,
  useCalendar,
  type CalendarEvent,
  type CalendarEventType,
} from '@/lib/api/calendar';
import { useSchoolClock } from '@/lib/api/school-clock';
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
  const events = useCalendar(year);
  const today = useSchoolClock().today();

  if (events.isLoading) {
    return (
      <div role="status" aria-label="Chargement du calendrier" className="space-y-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-16 w-full rounded-lg" />
        ))}
      </div>
    );
  }
  if (events.isError) {
    return <ErrorRetry message="Impossible de charger le calendrier." onRetry={events.refetch} />;
  }
  if (!events.data?.length) {
    return (
      <EmptyState
        icon={<CalendarDays className="h-8 w-8" />}
        title={`Aucun événement en ${year}`}
        description={
          onDelete
            ? 'Ajoutez les vacances, les jours fériés et les dates que les familles doivent connaître.'
            : "Les dates importantes de l'établissement apparaîtront ici."
        }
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
            {past.length === 1 ? '1 événement passé' : `${past.length} événements passés`}
          </summary>
          <EventList events={past} onDelete={onDelete} />
        </details>
      )}
    </div>
  );
}

function EventList({
  events,
  onDelete,
}: {
  events: CalendarEvent[];
  onDelete: Props['onDelete'];
}): JSX.Element {
  return (
    <ul className="divide-y divide-border overflow-hidden rounded-lg border bg-card">
      {events.map((event) => {
        const { id, title, type, notes } = event;
        return (
          <li key={id} className="flex flex-wrap items-start gap-x-6 gap-y-2 p-4 text-sm">
            <div className="min-w-0 flex-1 basis-60 space-y-1">
              <p className="text-ink-500 first-letter:uppercase">{eventDays(event)}</p>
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
              {CALENDAR_EVENT_TYPE_LABELS[type]}
            </span>
            {onDelete && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-destructive"
                onClick={() => onDelete(event)}
              >
                Supprimer <span className="sr-only">« {title} »</span>
              </Button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
