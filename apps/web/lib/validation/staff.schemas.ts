import { z } from 'zod';

import { accountAddress } from './account-address';
import { phoneNumber } from './phone-number';

const MAX_NAME = 100;
const name = z.string().trim().min(1).max(MAX_NAME);

export const createStaffSchema = z.object({
  firstName: name,
  lastName: name,
  email: accountAddress(true),
});

/** An employee who is given no access: whatever was typed as their address is left aside. */
export const employeeWithoutAccessSchema = createStaffSchema.extend({ email: z.string() });

export const editStaffSchema = ({ hasEmail }: { hasEmail: boolean }) =>
  z.object({
    firstName: name,
    lastName: name,
    email: accountAddress(hasEmail),
    phone: phoneNumber,
  });

export type CreateStaffValues = z.infer<typeof createStaffSchema>;
export type EditStaffValues = z.infer<ReturnType<typeof editStaffSchema>>;
