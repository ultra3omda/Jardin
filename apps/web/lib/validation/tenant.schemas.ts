import { z } from 'zod';

import { isSchoolCode, SCHOOL_CODE_LENGTH } from '@/lib/school/school-code';

import { say } from './say';

const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

const name = z.string().trim().min(1).max(100);

export const createTenantSchema = z.object({
  name: name.min(2),
  slug: z
    .string()
    .min(1)
    .min(SCHOOL_CODE_LENGTH.min)
    .max(SCHOOL_CODE_LENGTH.max)
    .refine(isSchoolCode, say('schoolCode')),
  type: z.enum(['KINDERGARTEN', 'PRIMARY_SCHOOL', 'MIXED']),
  locale: z.enum(['fr', 'en', 'ar', 'es']).default('fr'),
  adminEmail: z.string().trim().min(1).email().max(254),
  adminFirstName: name,
  adminLastName: name,
  primaryColor: z.string().regex(HEX_COLOR_REGEX).optional().or(z.literal('')),
  sendInviteEmail: z.boolean().default(true),
});

export type CreateTenantFormValues = z.infer<typeof createTenantSchema>;

/** A school and the person who will direct it: all that a sales agent fills in. */
export const newSchoolSchema = createTenantSchema.pick({
  name: true,
  slug: true,
  type: true,
  adminEmail: true,
  adminFirstName: true,
  adminLastName: true,
});

export type NewSchoolValues = z.infer<typeof newSchoolSchema>;
