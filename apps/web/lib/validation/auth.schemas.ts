import { z } from 'zod';

import { isSchoolCode, SCHOOL_CODE_LENGTH } from '@/lib/school/school-code';

import { say } from './say';

/** What the API asks of a password that somebody chooses. */
export const NEW_PASSWORD_MIN = 12;

const email = z.string().min(1).email().max(254);
const newPassword = z.string().min(NEW_PASSWORD_MIN).max(128);

/** Neither typed nor shown: it comes from the address, or from a list. */
const tenantSlug = z.string().optional();

export const loginSchema = z.object({
  email,
  // Whatever its length: the rules may have changed since it was chosen.
  password: z.string().min(1).max(128),
  tenantSlug,
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const registerSchema = z.object({
  /** Read in the address: the page has checked it with the server before it asks anything. */
  inviteToken: z.string(),
  /** The school to create. Left out when the invitation leads into one that exists. */
  tenant: z
    .object({
      name: z.string().min(1).min(2).max(100),
      slug: z
        .string()
        .min(1)
        .min(SCHOOL_CODE_LENGTH.min)
        .max(SCHOOL_CODE_LENGTH.max)
        .refine(isSchoolCode, say('schoolCode')),
      type: z.enum(['KINDERGARTEN', 'PRIMARY_SCHOOL', 'MIXED']),
    })
    .optional(),
  admin: z.object({
    email,
    firstName: z.string().min(1).max(100),
    lastName: z.string().min(1).max(100),
    password: newPassword,
  }),
});

export type RegisterFormValues = z.infer<typeof registerSchema>;

export const forgotPasswordSchema = z.object({ email, tenantSlug });

export type ForgotPasswordFormValues = z.infer<typeof forgotPasswordSchema>;

export const resetPasswordSchema = z
  .object({ newPassword, confirmPassword: z.string() })
  .refine((typed) => typed.newPassword === typed.confirmPassword, {
    path: ['confirmPassword'],
    ...say('otherPassword'),
  });

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;
