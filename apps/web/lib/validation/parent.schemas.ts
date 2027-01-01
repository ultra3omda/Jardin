import { z } from 'zod';

import { accountAddress } from './account-address';
import { phoneNumber } from './phone-number';

const personName = z.string().trim().min(1).max(100);

/** What the direction corrects on the account of a parent. */
export const parentSchema = ({ hasEmail }: { hasEmail: boolean }) =>
  z.object({
    firstName: personName,
    lastName: personName,
    email: accountAddress(hasEmail),
    phone: phoneNumber,
  });

export type ParentValues = z.infer<ReturnType<typeof parentSchema>>;
