import { RESERVED_SLUGS } from '@ecole-saas/shared';
import { z } from 'zod';

const SLUG_REGEX = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;
const HEX_COLOR_REGEX = /^#[0-9a-fA-F]{6}$/;

export const createTenantSchema = z.object({
  name: z.string().min(2, 'Nom trop court').max(100),
  slug: z
    .string()
    .min(3, 'Trois caractères au moins')
    .max(63, '63 caractères au plus')
    .regex(SLUG_REGEX, 'Lettres minuscules sans accent, chiffres et tirets uniquement')
    .refine((s) => !RESERVED_SLUGS.has(s), {
      message: 'Cet identifiant est réservé à Klasso. Choisissez-en un autre.',
    }),
  type: z.enum(['KINDERGARTEN', 'PRIMARY_SCHOOL', 'MIXED']),
  locale: z.enum(['fr', 'en', 'ar', 'es']).default('fr'),
  adminEmail: z.string().email('Adresse e-mail invalide').max(254),
  adminFirstName: z.string().min(1, 'Prénom requis').max(100),
  adminLastName: z.string().min(1, 'Nom requis').max(100),
  primaryColor: z
    .string()
    .regex(HEX_COLOR_REGEX, 'Un # suivi de six chiffres ou lettres de A à F, par exemple #0b7375')
    .optional()
    .or(z.literal('')),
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
