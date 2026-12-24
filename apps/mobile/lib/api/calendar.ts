import { useQuery } from '@tanstack/react-query';

import { fetchApi } from './client';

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

/** Whether its last day is before `today` (`YYYY-MM-DD`). */
export function isOver({ endDate }: Pick<CalendarEvent, 'endDate'>, today: string): boolean {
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
