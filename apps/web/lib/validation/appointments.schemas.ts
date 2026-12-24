import { z } from 'zod';

import { say } from './say';

const MAX_TYPE_NAME_LENGTH = 120;
const MAX_NOTE_LENGTH = 500;

/** How long an appointment may be, in minutes. */
export const MIN_DURATION = 5;
export const MAX_DURATION = 240;

export const appointmentTypeSchema = z.object({
  name: z.string().trim().min(1).max(MAX_TYPE_NAME_LENGTH),
  durationMin: z.number().int().min(MIN_DURATION).max(MAX_DURATION),
});
export type AppointmentTypeValues = z.infer<typeof appointmentTypeSchema>;

/** A day (`YYYY-MM-DD`) and two times (`HH:mm`) at the school. */
export const slotSchema = z
  .object({
    staffUserId: z.string().min(1),
    day: z.string().min(1),
    start: z.string().min(1),
    end: z.string().min(1),
  })
  .superRefine(({ start, end }, context) => {
    if (start && end && end <= start) {
      context.addIssue({ code: 'custom', path: ['end'], ...say('endBeforeStart') });
    }
  });
export type SlotValues = z.infer<typeof slotSchema>;

export const bookingSchema = z.object({
  typeId: z.string().min(1),
  /** Empty when it is about no child in particular. */
  studentId: z.string(),
  note: z.string().trim().max(MAX_NOTE_LENGTH),
});
export type BookingValues = z.infer<typeof bookingSchema>;
