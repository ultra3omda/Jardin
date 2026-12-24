'use client';

import { useAuthStore } from '@/lib/auth/use-auth-store';

/** Whether the school is a kindergarten alone: no marks, no subjects, and its own words. */
export function useIsKindergarten(): boolean {
  return useAuthStore((s) => s.tenant?.type === 'KINDERGARTEN');
}
