import type { TenantSummary } from '@/lib/api/admin-tenants';
import type { TenantType } from '@/lib/auth/types';

export const SCHOOL_TYPE_LABELS: Record<TenantType, string> = {
  KINDERGARTEN: "Jardin d'enfants",
  PRIMARY_SCHOOL: 'École primaire',
  MIXED: "Jardin d'enfants et école primaire",
};

export const SCHOOL_TYPES = Object.keys(SCHOOL_TYPE_LABELS) as TenantType[];

/** The language a school is run in, for the platform. */
export const SCHOOL_LANGUAGE_LABELS: Record<TenantSummary['locale'], string> = {
  fr: 'Français',
  ar: 'Arabe',
  en: 'Anglais',
  es: 'Espagnol',
};
