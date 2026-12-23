import { z } from 'zod';

/** G4 — Cantine : validation des formulaires (plats + réservation). */

/** A dish as people type it: the lists are words separated by commas. */
export const dishFormSchema = z.object({
  name: z.string().trim().min(1, 'Nom requis').max(120, '120 caractères au maximum'),
  ingredients: z.string(),
  allergens: z.string(),
});
export type DishFormValues = z.infer<typeof dishFormSchema>;

export const reserveSchema = z.object({
  studentId: z.string().trim().min(1, 'Élève requis'),
  date: z.string().trim().min(1, 'Date requise'),
});
export type ReserveValues = z.infer<typeof reserveSchema>;
