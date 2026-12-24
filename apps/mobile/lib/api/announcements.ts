import { fetchApi } from './client';
import { usePagedList, type PagedList } from './use-paged-list';

const PATH = '/api/announcements';

/**
 * Annonces de l'établissement, miroir de
 * apps/api/src/announcements/announcements.controller.ts. L'API ne donne à
 * chacun que celles qui lui sont destinées, une fois publiées, et les siennes ;
 * la direction les voit toutes.
 */
export type AnnouncementAudience = 'ALL' | 'TEACHERS' | 'PARENTS' | 'STAFF';

export const AUDIENCE_LABELS: Record<AnnouncementAudience, string> = {
  ALL: 'Tout le monde',
  PARENTS: 'Parents',
  TEACHERS: 'Enseignants',
  STAFF: 'Personnel',
};

/** G8 — Une circulaire (CIRCULAIRE) est accompagnée d'un PDF ; une actualité, non. */
export type AnnouncementKind = 'NEWS' | 'CIRCULAIRE';

export interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: AnnouncementAudience;
  authorId: string;
  authorName: string;
  /** Before that moment, only its author and the direction read it. */
  publishAt: string;
  createdAt: string;
  updatedAt: string;
  kind: AnnouncementKind;
  /** URL publique du PDF de la circulaire. */
  attachmentUrl?: string | null;
}

export interface AnnouncementInput {
  title: string;
  body: string;
  audience: AnnouncementAudience;
}

export const ANNOUNCEMENTS_KEY = ['announcements'] as const;

export function useAnnouncements(): PagedList<Announcement> {
  return usePagedList<Announcement>(ANNOUNCEMENTS_KEY, PATH);
}

/** Whether its readers are still waiting for it. */
export function isPlanned({ publishAt }: Pick<Announcement, 'publishAt'>): boolean {
  return Date.parse(publishAt) > Date.now();
}

/** Publishes at once; planning one for later is done on the web. */
export function createAnnouncement(input: AnnouncementInput): Promise<Announcement> {
  return fetchApi<Announcement>(PATH, { method: 'POST', body: JSON.stringify(input) });
}

/** The day, the kind and the document stay as they are. */
export function updateAnnouncement(id: string, input: AnnouncementInput): Promise<Announcement> {
  return fetchApi<Announcement>(`${PATH}/${id}`, { method: 'PATCH', body: JSON.stringify(input) });
}

export function deleteAnnouncement(id: string): Promise<void> {
  return fetchApi<void>(`${PATH}/${id}`, { method: 'DELETE' });
}
