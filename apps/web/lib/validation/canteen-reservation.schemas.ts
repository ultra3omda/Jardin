import { z } from 'zod';

/** A dish as people type it: the lists are words separated by commas. */
export const dishFormSchema = z.object({
  name: z.string().trim().min(1).max(120),
  ingredients: z.string(),
  allergens: z.string(),
});
export type DishFormValues = z.infer<typeof dishFormSchema>;
