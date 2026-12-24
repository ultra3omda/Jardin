import { z } from 'zod';

const MAX_NAME = 100;
const name = z.string().trim().min(1).max(MAX_NAME);
const email = z.string().trim().email();

export const createStaffSchema = z.object({ firstName: name, lastName: name, email });

export const editStaffSchema = z.object({
  firstName: name,
  lastName: name,
  /** Left out where the address is not corrected. */
  email: email.optional(),
});

export type CreateStaffValues = z.infer<typeof createStaffSchema>;
export type EditStaffValues = z.infer<typeof editStaffSchema>;
