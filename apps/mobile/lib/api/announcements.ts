import { useQuery } from '@tanstack/react-query';
import type { UserRole } from '@/lib/auth/types';
import { fetchApi } from './client';
import { LIVE_DATA_STALE_MS } from './live-data';

/**
 * Annonces de l'établissement. Lecture pour tous ; création/suppression
 * exposées à l'admin côté mobile. Miroir de
 * apps/api/src/announcements/announcements.controller.ts.
 */
export type AnnouncementAudience = 'ALL' | 'TEACHERS' | 'PARENTS' | 'STAFF';

/**
 * G8 — Une annonce peut être une circulaire (CIRCULAIRE) accompagnée d'un PDF
 * public (attachmentUrl, URL R2 ouvrable directement) ou une simple actualité.
 */
export type AnnouncementKind = 'NEWS' | 'CIRCULAIRE';

export interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: AnnouncementAudience;
  authorId: string;
  authorName: string;
  publishAt: string;
  createdAt: string;
  updatedAt: string;
  kind: AnnouncementKind;
  /** URL R2 publique du PDF de la circulaire (présent si kind === 'CIRCULAIRE'). */
  attachmentUrl?: string;
}

export interface CreateAnnouncementInput {
  title: string;
  body: string;
  audience?: AnnouncementAudience;
}

interface ListAnnouncementsResponse {
  items: Announcement[];
  total: number;
}

export const ANNOUNCEMENTS_KEY = ['announcements'] as const;

export function useAnnouncements() {
  return useQuery({
    queryKey: ANNOUNCEMENTS_KEY,
    queryFn: () => fetchApi<ListAnnouncementsResponse>('/api/announcements'),
    staleTime: LIVE_DATA_STALE_MS,
  });
}

const OWN_AUDIENCE: Partial<Record<UserRole, AnnouncementAudience>> = {
  PARENT: 'PARENTS',
  TEACHER: 'TEACHERS',
  STAFF: 'STAFF',
};

/**
 * What a person has to read among all the announcements: the API sends them to
 * everyone, whatever their audience and even when they are planned for later.
 */
export function announcementsFor(
  role: UserRole | undefined,
  announcements: Announcement[],
): Announcement[] {
  const now = Date.now();
  return announcements.filter(
    ({ audience, publishAt }) =>
      Date.parse(publishAt) <= now &&
      (audience === 'ALL' || role === 'SCHOOL_ADMIN' || (role && audience === OWN_AUDIENCE[role])),
  );
}

export function createAnnouncement(input: CreateAnnouncementInput): Promise<Announcement> {
  return fetchApi<Announcement>('/api/announcements', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function deleteAnnouncement(id: string): Promise<void> {
  return fetchApi<void>(`/api/announcements/${id}`, { method: 'DELETE' });
}
