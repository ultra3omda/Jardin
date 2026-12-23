'use client';

import { currentSchoolYear } from '@ecole-saas/shared';

import { useAuthStore } from '@/lib/auth/use-auth-store';

/** The school year in progress today, in the time zone of the school. */
export function useCurrentSchoolYear(): string {
  return currentSchoolYear(useAuthStore((s) => s.tenant?.timezone));
}
