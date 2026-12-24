import { z } from 'zod';

import { CALENDAR_EVENT_TYPES } from '@/lib/api/calendar';

import { say } from './say';

/** The same limits as the API. */
const MAX_TITLE_LENGTH = 160;
const MAX_NOTES_LENGTH = 2000;

export const eventSchema = z
  .object({
    title: z.string().trim().min(1).max(MAX_TITLE_LENGTH),
    type: z.enum(CALENDAR_EVENT_TYPES),
    startDate: z.string().min(1),
    endDate: z.string().min(1),
    notes: z.string().trim().max(MAX_NOTES_LENGTH),
  })
  .refine(({ startDate, endDate }) => endDate >= startDate, {
    path: ['endDate'],
    ...say('endBeforeStart'),
  });

export type EventValues = z.infer<typeof eventSchema>;
