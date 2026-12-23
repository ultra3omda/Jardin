import { Platform } from 'react-native';
import * as Linking from 'expo-linking';

import { fetchApi, fetchApiBlob } from './client';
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

const CATEGORY_LABELS: Record<ActivityCategory, string> = {
  ART: 'Arts plastiques',
  MUSIC: 'Musique',
  SPORT: 'Sport',
  OUTING: 'Sortie',
  OTHER: 'Autre',
};

const CATEGORY_COLORS: Record<ActivityCategory, string> = {
  ART: '#ff4318',
  MUSIC: '#671bf0',
  SPORT: '#02a896',
  OUTING: '#f08d00',
  OTHER: '#475569',
};

export function activityCategoryLabel(category: ActivityCategory): string {
  return CATEGORY_LABELS[category] ?? category;
}

export function activityCategoryColor(category: ActivityCategory): string {
  return CATEGORY_COLORS[category] ?? '#475569';
}

export const ACTIVITY_CATEGORIES = Object.entries(CATEGORY_LABELS).map(([value, label]) => ({
  value,
  label,
}));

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

/**
 * Récupère le PDF du rapport (avec en-tête Authorization, route JWT) et l'ouvre.
 * Web : object URL dans un nouvel onglet. Natif : data URL via Linking.
 * Retourne false si l'ouverture échoue (le caller affiche un feedback).
 */
export async function openActivityReportPdf(activityId: string): Promise<boolean> {
  const blob = await fetchApiBlob(`/api/activities/${activityId}/report/pdf`);

  if (Platform.OS === 'web' && typeof URL !== 'undefined' && 'createObjectURL' in URL) {
    const objectUrl = URL.createObjectURL(blob);
    const opened = globalThis.open?.(objectUrl, '_blank');
    return opened != null;
  }

  const dataUrl = await blobToDataUrl(blob);
  const can = await Linking.canOpenURL(dataUrl);
  if (!can) return false;
  await Linking.openURL(dataUrl);
  return true;
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('PDF_READ_FAILED'));
    reader.onloadend = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });
}
