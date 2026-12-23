import { fetchApi } from './client';
import { usePagedList } from './paged-list';

/**
 * Observations of the pupils: written by the teachers and the direction, read by
 * the staff, and by the parents when they are shared. Mirrors
 * apps/api/src/observations/observations.controller.ts.
 */

export type ObservationCategory =
  | 'LANGAGE'
  | 'MOTRICITE'
  | 'SOCIAL'
  | 'AUTONOMIE'
  | 'COGNITIF'
  | 'ARTISTIQUE'
  | 'AUTRE';

export interface ObservationMedia {
  id: string;
  kind: 'PHOTO' | 'VIDEO';
  url: string;
}

export interface Observation {
  id: string;
  studentName: string;
  /** Not known when the account of the author no longer exists. */
  authorName: string | null;
  category: ObservationCategory;
  title: string;
  content: string;
  observedAt: string;
  visibleToParent: boolean;
  media: ObservationMedia[];
  /** Whether the person signed in may share it and remove it. */
  canChange: boolean;
}

export interface NewObservation {
  studentId: string;
  category: ObservationCategory;
  title: string;
  content: string;
  /** The moment, in ISO format. */
  observedAt: string;
  visibleToParent: boolean;
}

/** Everything about the observations is stored in the cache under this key. */
export const OBSERVATIONS_KEY = ['observations'] as const;

const WRITE_ROLES = ['SCHOOL_ADMIN', 'TEACHER'];

export function canWriteObservation(role: string | undefined): boolean {
  return role !== undefined && WRITE_ROLES.includes(role);
}

const CATEGORIES: Record<ObservationCategory, { label: string; color: string }> = {
  LANGAGE: { label: 'Langage', color: '#3b82f6' },
  MOTRICITE: { label: 'Motricité', color: '#02a896' },
  SOCIAL: { label: 'Social', color: '#ec4899' },
  AUTONOMIE: { label: 'Autonomie', color: '#f08d00' },
  COGNITIF: { label: 'Cognitif', color: '#671bf0' },
  ARTISTIQUE: { label: 'Artistique', color: '#ff4318' },
  AUTRE: { label: 'Autre', color: '#475569' },
};

export const OBSERVATION_CATEGORIES = Object.entries(CATEGORIES).map(([value, { label }]) => ({
  value,
  label,
}));

/** How a category is named and coloured; one this version does not know is shown as it is. */
export function categoryOf({ category }: Observation): { label: string; color: string } {
  return CATEGORIES[category] ?? { label: category, color: CATEGORIES.AUTRE.color };
}

/** The last observed first; for a parent, those shared about their children. */
export function useObservations() {
  return usePagedList<Observation>(OBSERVATIONS_KEY, '/api/observations/feed');
}

/** Sent twice with the same moment, an observation is stored once. */
export function createObservation(observation: NewObservation): Promise<Observation> {
  return fetchApi('/api/observations', { method: 'POST', body: JSON.stringify(observation) });
}

/** Shows an observation to the parents, who are told the first time, or hides it from them. */
export function shareObservation(id: string, visibleToParent: boolean): Promise<Observation> {
  return fetchApi(`/api/observations/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ visibleToParent }),
  });
}

export function deleteObservation(id: string): Promise<unknown> {
  return fetchApi(`/api/observations/${id}`, { method: 'DELETE' });
}
