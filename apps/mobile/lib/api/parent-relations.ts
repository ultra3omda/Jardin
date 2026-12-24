import { useQuery } from '@tanstack/react-query';

import { fetchApi } from './client';

export type RelationType = 'FATHER' | 'MOTHER' | 'LEGAL_GUARDIAN' | 'OTHER';

/** What makes somebody a parent of a pupil for the school: it opens the file to them. */
export interface ParentLink {
  id: string;
  parentUserId: string;
  relationType: RelationType;
  isPrimaryContact: boolean;
  parent: {
    firstName: string;
    lastName: string;
    /** `false` once the account is closed: they read nothing any more. */
    isActive: boolean;
    /** Left out for a teacher. */
    email?: string;
    /** For the direction only. */
    phone?: string | null;
  };
}

/** Every parent linked to a pupil: the server gives them all at once. */
export function useParentsOf(studentId: string) {
  return useQuery({
    queryKey: ['parent-relations', studentId],
    queryFn: () =>
      fetchApi<{ items: ParentLink[] }>(`/api/parent-relations?studentId=${studentId}`),
    select: ({ items }) => items,
  });
}
