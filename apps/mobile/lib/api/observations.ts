import type { IconName } from '@klasso/ui-mobile';

import i18n from '@/lib/i18n';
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

/** A domain is an icon and a word, never a colour (MASTER.md § 4.3). */
const CATEGORY_ICONS: Record<ObservationCategory, IconName> = {
  LANGAGE: 'message',
  MOTRICITE: 'walk',
  SOCIAL: 'users',
  AUTONOMIE: 'hand',
  COGNITIF: 'bulb',
  ARTISTIQUE: 'palette',
  AUTRE: 'eye',
};

/** A category this version does not know is shown as it is. */
function categoryLabel(category: ObservationCategory): string {
  return i18n.t(`observations.categories.${category}`, { defaultValue: category });
}

/** The categories as choices of a `Picker`. */
export function observationCategories(): { value: string; label: string }[] {
  const categories = Object.keys(CATEGORY_ICONS) as ObservationCategory[];
  return categories.map((value) => ({ value, label: categoryLabel(value) }));
}

/** How a category is named and drawn. */
export function categoryOf({ category }: Observation): { label: string; icon: IconName } {
  return {
    label: categoryLabel(category),
    icon: CATEGORY_ICONS[category] ?? CATEGORY_ICONS.AUTRE,
  };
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
