'use client';

import { listSubjects, type Subject } from '@/lib/api/subjects';
import { useResource, type UseResourceResult } from '@/lib/hooks/use-resource';

/** Every subject of the school. */
export function useSubjects(): UseResourceResult<Subject[]> {
  return useResource(['subjects', 'items'], async (token) => (await listSubjects(token)).items);
}
