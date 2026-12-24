'use client';

/**
 * The calendar of the school, and the documents of its circulars: they are sent
 * through the same route, and only the form of the announcements uses them.
 */

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useResource, type UseResourceResult } from '@/lib/hooks/use-resource';

import { apiDelete, apiGet, apiPost, uploadToStorage } from './http';
import { formatDay } from './school-clock';

const BASE = '/api/calendar';

/** First part of the query keys of this file. */
export const CALENDAR = 'calendar';

export const CALENDAR_EVENT_TYPES = ['VACATION', 'HOLIDAY', 'EVENT', 'EXAM', 'MEETING'] as const;
export type CalendarEventType = (typeof CALENDAR_EVENT_TYPES)[number];

export const CALENDAR_EVENT_TYPE_LABELS: Record<CalendarEventType, string> = {
  VACATION: 'Vacances',
  HOLIDAY: 'Jour férié',
  EVENT: 'Événement',
  EXAM: 'Examen',
  MEETING: 'Réunion',
};

export interface CalendarEvent {
  id: string;
  title: string;
  type: CalendarEventType;
  /** Days, given as midnight in universal time. */
  startDate: string;
  endDate: string;
  /** The one of its first day. */
  schoolYear: string;
  notes: string | null;
}

export interface CreateEventInput {
  title: string;
  type: CalendarEventType;
  /** `YYYY-MM-DD` */
  startDate: string;
  /** `YYYY-MM-DD` */
  endDate: string;
  notes?: string;
}

/** The events of a school year, in the order of their dates. */
export function useCalendar(schoolYear: string): UseResourceResult<CalendarEvent[]> {
  return useResource([CALENDAR, schoolYear], (token) =>
    apiGet(`${BASE}?schoolYear=${schoolYear}`, token),
  );
}

export function useCreateEvent() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (event: CreateEventInput): Promise<CalendarEvent> =>
      apiPost(BASE, requireToken(accessToken), event),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [CALENDAR] });
    },
  });
}

export function deleteCalendarEvent(token: string, id: string): Promise<void> {
  return apiDelete(`${BASE}/${id}`, token);
}

const LONG_DAY = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } as const;

/** When an event is: a day, or from one to another. */
export function eventDays({
  startDate,
  endDate,
}: Pick<CalendarEvent, 'startDate' | 'endDate'>): string {
  const [start, end] = [startDate, endDate].map((day) => formatDay(day, LONG_DAY));
  return start === end ? start! : `du ${start} au ${end}`;
}

/** Whether its last day is before `today` (`YYYY-MM-DD`). */
export function isOver({ endDate }: Pick<CalendarEvent, 'endDate'>, today: string): boolean {
  return endDate.slice(0, 10) < today;
}

interface UploadAddress {
  uploadUrl: string;
  finalUrl: string;
}

/** Sends the PDF of a circular to the storage; gives back the address to publish. */
export function useCircularAttachmentUploadUrl() {
  const accessToken = useAuthStore((s) => s.accessToken);
  return useMutation({
    mutationFn: async (file: File): Promise<string> => {
      const { uploadUrl, finalUrl } = await apiPost<UploadAddress>(
        `${BASE}/attachment-upload-url`,
        requireToken(accessToken),
        { contentType: 'application/pdf' },
      );
      await uploadToStorage(uploadUrl, file, 'application/pdf');
      return finalUrl;
    },
  });
}
