import type { IconName } from '@klasso/ui-mobile';

import i18n from '@/lib/i18n';
import { fetchApi } from './client';
import { openDocument } from './documents';
import { usePagedList } from './paged-list';

/**
 * Activities and their reports: recorded by the staff, read by the parents.
 * Mirrors apps/api/src/activities/{activities,activity-report}.controller.ts.
 * The API only gives a parent the activities of their children, and the reports
 * that are shared with them.
 */

export type ActivityCategory = 'ART' | 'MUSIC' | 'SPORT' | 'OUTING' | 'OTHER';

export interface Activity {
  id: string;
  name: string;
  description: string | null;
  category: ActivityCategory;
  scheduledAt: string | null;
  durationMin: number | null;
  location: string | null;
  responsibleName: string | null;
  classId: string | null;
  className: string | null;
  participantCount: number;
  report: ActivityReport | null;
}

export interface ActivityReport {
  title: string;
  summary: string;
  photoUrls: string[];
  visibleToParent: boolean;
  generatedAt: string;
}

/** Everything about the activities is stored in the cache under this key. */
export const ACTIVITIES_KEY = ['activities'] as const;

/** A category is an icon and a word, never a colour (MASTER.md § 4.3). */
const CATEGORY_ICONS: Record<ActivityCategory, IconName> = {
  ART: 'palette',
  MUSIC: 'music',
  SPORT: 'ball',
  OUTING: 'bus',
  OTHER: 'sparkles',
};

/** A category this version does not know is shown as it is. */
export function activityCategoryLabel(category: ActivityCategory): string {
  return i18n.t(`activities.categories.${category}`, { defaultValue: category });
}

/** A category this version does not know is drawn as « other ». */
export function activityCategoryIcon(category: ActivityCategory): IconName {
  return CATEGORY_ICONS[category] ?? CATEGORY_ICONS.OTHER;
}

/** The categories as choices of a `Picker`. */
export function activityCategories(): { value: string; label: string }[] {
  const categories = Object.keys(CATEGORY_ICONS) as ActivityCategory[];
  return categories.map((value) => ({ value, label: activityCategoryLabel(value) }));
}

/** The activities the caller may see, the last ones first. */
export function useActivities() {
  return usePagedList<Activity>(ACTIVITIES_KEY, '/api/activities');
}

/** What a form says about a new activity: a field that says nothing is left out. */
export interface NewActivity {
  name: string;
  category: string;
  scheduledAt?: string;
  durationMin?: number;
  classId?: string;
  location?: string;
  description?: string;
}

export function createActivity(activity: NewActivity): Promise<Activity> {
  return fetchApi('/api/activities', { method: 'POST', body: JSON.stringify(activity) });
}

export function deleteActivity(id: string): Promise<void> {
  return fetchApi(`/api/activities/${id}`, { method: 'DELETE' });
}

export interface AddedPupils {
  present: number;
  late: number;
}

/** Enrols the pupils of the class who were at school that day, those who came late included. */
export function addPresentPupils(activityId: string, day: string): Promise<AddedPupils> {
  return fetchApi(`/api/activities/${activityId}/participations/fill-from-attendance?date=${day}`, {
    method: 'POST',
  });
}

/** The report as the school keeps it: a parent only finds the names of their children in it. */
export function openActivityReport({ id, name }: Pick<Activity, 'id' | 'name'>): Promise<void> {
  return openDocument(
    `/api/activities/${id}/report/pdf`,
    i18n.t('activities.reportFile', { name }),
  );
}
