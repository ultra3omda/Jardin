import { z } from 'zod';

import { CALENDAR_EVENT_TYPES } from '@/lib/api/calendar';

/** The same limits as the API. */
const MAX_TITLE_LENGTH = 160;
const MAX_NOTES_LENGTH = 2000;

export const eventSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Donnez un titre.')
      .max(MAX_TITLE_LENGTH, `${MAX_TITLE_LENGTH} caractères au maximum.`),
    type: z.enum(CALENDAR_EVENT_TYPES),
    startDate: z.string().min(1, 'Choisissez le premier jour.'),
    endDate: z.string().min(1, 'Choisissez le dernier jour.'),
    notes: z.string().trim().max(MAX_NOTES_LENGTH, `${MAX_NOTES_LENGTH} caractères au maximum.`),
  })
  .refine(({ startDate, endDate }) => endDate >= startDate, {
    message: 'La date de fin ne peut pas être avant la date de début.',
    path: ['endDate'],
  });

export type EventValues = z.infer<typeof eventSchema>;
