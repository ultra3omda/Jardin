'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';

import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';

import { apiDelete, apiGet, apiPatch, apiPost } from './http';
import { pagePath, type PageRequest } from './list-page';

const PATH = '/api/announcements';

export const ANNOUNCEMENTS = 'announcements';

export type AnnouncementAudience = 'ALL' | 'PARENTS' | 'TEACHERS' | 'STAFF';
export type AnnouncementKind = 'NEWS' | 'CIRCULAIRE';

export const AUDIENCE_LABELS: Record<AnnouncementAudience, string> = {
  ALL: 'Tous',
  PARENTS: 'Parents',
  TEACHERS: 'Enseignants',
  STAFF: 'Personnel',
};

export interface Announcement {
  id: string;
  title: string;
  body: string;
  audience: AnnouncementAudience;
  kind: AnnouncementKind;
  /** The PDF of a circular. */
  attachmentUrl: string | null;
  authorId: string;
  authorName: string;
  /** Nobody reads it before, except its author and the direction. */
  publishAt: string;
}

export interface AnnouncementInput {
  title: string;
  body: string;
  audience: AnnouncementAudience;
  kind: AnnouncementKind;
  attachmentUrl: string | null;
  /** Now for a new one, unchanged for the others. */
  publishAt?: string;
}

/** Whether its readers are still waiting for it. */
export function isPlanned({ publishAt }: Pick<Announcement, 'publishAt'>): boolean {
  return Date.parse(publishAt) > Date.now();
}

/** Those that the person signed in may read, the latest first. */
export function listAnnouncements(
  token: string,
  request: PageRequest,
): Promise<{ items: Announcement[]; total: number }> {
  return apiGet(pagePath(PATH, request), token);
}

export function deleteAnnouncement(token: string, id: string): Promise<void> {
  return apiDelete(`${PATH}/${id}`, token);
}

/** Writes a new announcement, or corrects the one whose id is given. */
export function useSaveAnnouncement(id?: string) {
  const accessToken = useAuthStore((s) => s.accessToken);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: AnnouncementInput): Promise<Announcement> => {
      const token = requireToken(accessToken);
      return id ? apiPatch(`${PATH}/${id}`, token, input) : apiPost(PATH, token, input);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: [ANNOUNCEMENTS] });
    },
  });
}
