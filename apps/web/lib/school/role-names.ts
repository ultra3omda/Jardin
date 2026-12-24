import type { UserRole } from '@/lib/auth/types';

/** What each kind of account is called, for the people who read about it. */
export const ROLE_NAMES: Record<UserRole, string> = {
  SCHOOL_ADMIN: 'Direction',
  TEACHER: 'Enseignant',
  STAFF: 'Personnel',
  PARENT: 'Parent',
  COMMERCIAL: 'Commercial',
  SUPER_ADMIN: 'Équipe Klasso',
};
