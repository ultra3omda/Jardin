import { apiDelete, apiGet, apiPatch, apiPost, uploadToStorage } from './http';
import type { Page } from './page';

/**
 * Observations of the pupils: written by the teachers and the direction, read by
 * the staff, and by the parents when they are shared. Mirrors
 * apps/api/src/observations/observations.controller.ts.
 */
const BASE = '/api/observations';

/** Everything about observations is stored in the cache under this key. */
export const OBSERVATIONS_KEY = ['observations'] as const;

export type ObservationCategory =
  | 'LANGAGE'
  | 'MOTRICITE'
  | 'SOCIAL'
  | 'AUTONOMIE'
  | 'COGNITIF'
  | 'ARTISTIQUE'
  | 'AUTRE';

export const OBSERVATION_CATEGORY_LABELS: Record<ObservationCategory, string> = {
  LANGAGE: 'Langage',
  MOTRICITE: 'Motricité',
  SOCIAL: 'Social',
  AUTONOMIE: 'Autonomie',
  COGNITIF: 'Cognitif',
  ARTISTIQUE: 'Artistique',
  AUTRE: 'Autre',
};

export interface ObservationMediaInput {
  kind: 'PHOTO' | 'VIDEO';
  url: string;
}

export interface ObservationMedia extends ObservationMediaInput {
  id: string;
}

export interface Observation {
  id: string;
  studentId: string;
  studentName: string;
  authorId: string;
  /** Not known when the account of the author no longer exists. */
  authorName: string | null;
  category: ObservationCategory;
  title: string;
  content: string;
  observedAt: string;
  visibleToParent: boolean;
  /** The same for all the pupils an observation was written for at once. */
  batchId: string | null;
  media: ObservationMedia[];
  /** Whether the person signed in may correct, share and remove it. */
  canChange: boolean;
}

export interface ObservationFilters {
  /** The pupils who are in this class today. */
  classId?: string;
  category?: ObservationCategory | '';
  page: number;
  pageSize: number;
}

/** What can be corrected afterwards. */
export interface ObservationWords {
  category: ObservationCategory;
  title: string;
  content: string;
  visibleToParent: boolean;
}

export interface NewObservation extends ObservationWords {
  observedAt: string;
  media: ObservationMediaInput[];
}

/** The last observed first; for a parent, those shared about their children. */
export function listObservations(
  token: string,
  { classId, category, page, pageSize }: ObservationFilters,
): Promise<Page<Observation>> {
  const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (classId) query.set('classId', classId);
  if (category) query.set('category', category);
  return apiGet(`${BASE}/feed?${query}`, token);
}

export const createObservation = (token: string, input: NewObservation & { studentId: string }) =>
  apiPost<Observation>(BASE, token, input);

/** The same observation for several pupils: all of them get it, or none. */
export const createObservations = (
  token: string,
  input: NewObservation & { studentIds: string[] },
) => apiPost<{ created: number }>(`${BASE}/bulk`, token, input);

export const updateObservation = (token: string, id: string, changes: Partial<ObservationWords>) =>
  apiPatch<Observation>(`${BASE}/${id}`, token, changes);

export const deleteObservation = (token: string, id: string) => apiDelete(`${BASE}/${id}`, token);

/** Sends a photo or a film, to be attached to an observation still to be written. */
export async function uploadObservationMedia(
  token: string,
  file: File,
): Promise<ObservationMediaInput> {
  const { uploadUrl, finalUrl, kind } = await apiPost<{
    uploadUrl: string;
    finalUrl: string;
    kind: ObservationMediaInput['kind'];
  }>(`${BASE}/media-upload-url`, token, { contentType: file.type });
  await uploadToStorage(uploadUrl, file);
  return { kind, url: finalUrl };
}
