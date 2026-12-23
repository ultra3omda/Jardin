import { z } from 'zod';

const MAX_TYPE_NAME_LENGTH = 120;
const MAX_NOTE_LENGTH = 500;

/** How long an appointment may be, in minutes. */
export const MIN_DURATION = 5;
export const MAX_DURATION = 240;

export const appointmentTypeSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Indiquez un nom.')
    .max(MAX_TYPE_NAME_LENGTH, `${MAX_TYPE_NAME_LENGTH} caractères au plus.`),
  durationMin: z
    .number({ invalid_type_error: 'Indiquez la durée.' })
    .int('Indiquez un nombre entier de minutes.')
    .min(MIN_DURATION, `${MIN_DURATION} minutes au moins.`)
    .max(MAX_DURATION, `${MAX_DURATION} minutes au plus.`),
});
export type AppointmentTypeValues = z.infer<typeof appointmentTypeSchema>;

/** A day (`YYYY-MM-DD`) and two times (`HH:mm`) at the school. */
export const slotSchema = z
  .object({
    staffUserId: z.string().min(1, 'Choisissez une personne.'),
    day: z.string().min(1, 'Indiquez le jour.'),
    start: z.string().min(1, "Indiquez l'heure de début."),
    end: z.string().min(1, "Indiquez l'heure de fin."),
  })
  .superRefine(({ start, end }, context) => {
    if (start && end && end <= start) {
      context.addIssue({
        code: 'custom',
        path: ['end'],
        message: "L'heure de fin doit être après l'heure de début.",
      });
    }
  });
export type SlotValues = z.infer<typeof slotSchema>;

export const bookingSchema = z.object({
  typeId: z.string().min(1, 'Choisissez un motif.'),
  /** Empty when it is about no child in particular. */
  studentId: z.string(),
  note: z.string().trim().max(MAX_NOTE_LENGTH, `${MAX_NOTE_LENGTH} caractères au plus.`),
});
export type BookingValues = z.infer<typeof bookingSchema>;
