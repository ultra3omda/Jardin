import type { TenantType } from '@/lib/auth/types';

export const SCHOOL_TYPE_LABELS: Record<TenantType, string> = {
  KINDERGARTEN: "Jardin d'enfants",
  PRIMARY_SCHOOL: 'École primaire',
  MIXED: "Jardin d'enfants et école primaire",
};

export const SCHOOL_TYPES = Object.keys(SCHOOL_TYPE_LABELS) as TenantType[];
