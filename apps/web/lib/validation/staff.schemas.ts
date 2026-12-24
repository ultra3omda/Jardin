import { z } from 'zod';

import { accountAddress } from './account-address';

const MAX_NAME = 100;
const name = z.string().trim().min(1).max(MAX_NAME);

export const createStaffSchema = z.object({
  firstName: name,
  lastName: name,
  email: accountAddress(true),
});

export const editStaffSchema = ({ hasEmail }: { hasEmail: boolean }) =>
  z.object({ firstName: name, lastName: name, email: accountAddress(hasEmail) });

export type CreateStaffValues = z.infer<typeof createStaffSchema>;
export type EditStaffValues = z.infer<ReturnType<typeof editStaffSchema>>;
