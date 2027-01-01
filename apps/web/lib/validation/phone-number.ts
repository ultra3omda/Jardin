import { z } from 'zod';

import { say } from './say';

/** 8 to 40 digits, spaces or phone punctuation, as the API takes them. */
const PHONE = /^[+0-9 ().-]{8,40}$/;

/** The phone of an account, which may be left out. */
export const phoneNumber = z
  .string()
  .trim()
  .refine((phone) => phone === '' || PHONE.test(phone), say('phone'));
