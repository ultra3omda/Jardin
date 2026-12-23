import { Platform } from 'react-native';
import { useQuery } from '@tanstack/react-query';

import { fetchApi, fetchApiBlob } from './client';

/**
 * Bulletins officiels (PDF) côté parent. La liste vient de
 * GET /api/bulletins/my-children ; le téléchargement passe par
 * GET /api/bulletins/:studentId/:gradePeriodId/pdf (autorisé au PARENT pour ses
 * enfants). Téléchargement web-only (blob) — natif différé (expo-file-system).
 */

export interface ChildBulletinEntry {
  gradePeriodId: string;
  gradePeriodName: string;
  schoolYear: string;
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

export const canDownloadBulletin = Platform.OS === 'web';

/** Web-only : récupère le PDF (authentifié) et déclenche le téléchargement. */
export async function downloadBulletinPdf(
  studentId: string,
  gradePeriodId: string,
  fileName: string,
): Promise<void> {
  if (Platform.OS !== 'web') return;
  const blob = await fetchApiBlob(
    `/api/bulletins/${encodeURIComponent(studentId)}/${encodeURIComponent(gradePeriodId)}/pdf`,
  );
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const w: any = globalThis;
  const url = w.URL.createObjectURL(blob);
  const a = w.document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  w.URL.revokeObjectURL(url);
}
