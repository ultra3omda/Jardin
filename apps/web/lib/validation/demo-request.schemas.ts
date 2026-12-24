import { z } from 'zod';

export const STUDENTS_COUNT_RANGES = ['<50', '50-200', '200-500', '500+'] as const;

/**
 * What a visitor types in the demo form, with the same limits as the API.
 * Each message is a key of `landing.demoForm.fieldErrors`: the form translates it.
 */
export const demoRequestSchema = z.object({
  firstName: z.string().trim().min(1, 'required').max(100, 'tooLong'),
  lastName: z.string().trim().min(1, 'required').max(100, 'tooLong'),
  email: z.string().trim().min(1, 'required').email('email').max(254, 'tooLong'),
  phone: z
    .string()
    .trim()
    .regex(/^(\+?[\d\s-]{8,20})?$/, 'phone'),
  schoolName: z.string().trim().min(2, 'required').max(200, 'tooLong'),
  studentsCount: z.enum(STUDENTS_COUNT_RANGES),
  message: z.string().trim().max(2000, 'tooLong'),
  /** Trap for robots, hidden from people. The API decides what to do with it. */
  website: z.string(),
});

export type DemoRequestFormValues = z.infer<typeof demoRequestSchema>;
