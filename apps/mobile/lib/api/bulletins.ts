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

/**
 * Web-only : récupère le PDF (authentifié) et déclenche le téléchargement.
 * L'adresse du fichier reste valable jusqu'à la fermeture de la page : Safari
 * ne lit le fichier qu'après le clic, et un bulletin ne pèse que quelques dizaines de Ko.
 */
export async function downloadBulletinPdf(
  studentId: string,
  gradePeriodId: string,
  fileName: string,
): Promise<void> {
  if (Platform.OS !== 'web') return;
  const blob = await fetchApiBlob(
    `/api/bulletins/${encodeURIComponent(studentId)}/${encodeURIComponent(gradePeriodId)}/pdf`,
  );
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = fileName;
  link.click();
}
