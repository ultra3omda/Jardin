import { useQuery } from '@tanstack/react-query';

import { fetchApi } from './client';
import { formatDay } from './school-day';

/** The dates of the school: holidays, days off, events, exams and meetings. */

export type CalendarEventType = 'VACATION' | 'HOLIDAY' | 'EVENT' | 'EXAM' | 'MEETING';

export interface CalendarEvent {
  id: string;
  title: string;
  type: CalendarEventType;
  /** Days, given as midnight in universal time. */
  startDate: string;
  endDate: string;
  notes: string | null;
}

export const EVENT_TYPE_LABELS: Record<CalendarEventType, string> = {
  VACATION: 'Vacances',
  HOLIDAY: 'Jour férié',
  EVENT: 'Événement',
  EXAM: 'Examen',
  MEETING: 'Réunion',
};

type EventDays = Pick<CalendarEvent, 'startDate' | 'endDate'>;

/** When an event is: a day, or from one to another. */
export function eventDays({ startDate, endDate }: EventDays): string {
  const [start, end] = [startDate, endDate].map((day) =>
    formatDay(day, { day: 'numeric', month: 'long', year: 'numeric' }),
  );
  return start === end ? start! : `Du ${start} au ${end}`;
}

/** Whether its last day is before `today` (`YYYY-MM-DD`). */
export function isOver({ endDate }: EventDays, today: string): boolean {
  return endDate.slice(0, 10) < today;
}

/** The events of the school year in progress, in the order of their dates. */
export function useCalendar() {
  return useQuery({
    queryKey: ['calendar'],
    queryFn: () => fetchApi<CalendarEvent[]>('/api/calendar'),
    staleTime: 60_000,
  });
}
