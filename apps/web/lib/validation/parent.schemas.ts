import { z } from 'zod';

import { say } from './say';

/** 8 to 40 digits, spaces or phone punctuation, as the API takes them. */
const PHONE = /^[+0-9 ().-]{8,40}$/;

const personName = z.string().trim().min(1).max(100);

/** What the direction corrects on the account of a parent. */
export const parentSchema = z.object({
  firstName: personName,
  lastName: personName,
  phone: z
    .string()
    .trim()
    .refine((phone) => phone === '' || PHONE.test(phone), say('phone')),
});

export type ParentValues = z.infer<typeof parentSchema>;
