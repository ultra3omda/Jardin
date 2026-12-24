import { useQuery } from '@tanstack/react-query';

import { fetchApi } from './client';
import { openDocument } from './documents';

/** The official report cards (PDF) of the children of a parent, once the school has issued them. */

export interface ChildBulletinEntry {
  gradePeriodId: string;
  gradePeriodName: string;
  schoolYear: string;
  /** The class written on the card: the one of that year, not of today. */
  className: string | null;
  generatedAt: string;
}

export interface ChildBulletins {
  studentId: string;
  studentName: string;
  className: string;
  bulletins: ChildBulletinEntry[];
}

export const MY_CHILDREN_BULLETINS_KEY = ['bulletins', 'my-children'] as const;

export function useMyChildrenBulletins() {
  return useQuery({
    queryKey: MY_CHILDREN_BULLETINS_KEY,
    queryFn: () => fetchApi<ChildBulletins[]>('/api/bulletins/my-children'),
  });
}

export function openReportCard(card: {
  studentId: string;
  gradePeriodId: string;
  fileName: string;
}): Promise<void> {
  const { studentId, gradePeriodId, fileName } = card;
  return openDocument(`/api/bulletins/${studentId}/${gradePeriodId}/pdf`, fileName);
}
