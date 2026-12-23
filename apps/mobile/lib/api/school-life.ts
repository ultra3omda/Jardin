import { useQuery } from '@tanstack/react-query';
import { fetchApi } from './client';
import { JOURNAL_KEY, type JournalPage } from './journal';
import { LIVE_DATA_STALE_MS } from './live-data';

// ---------------------------------------------------------------------------
// T2b mobile reads — Journal (cahier de liaison), Activités, Cantine.
// Lecture seule ; le backend scope déjà les données au rôle (parent → ses enfants).
// ---------------------------------------------------------------------------

export type ActivityCategory = 'ART' | 'MUSIC' | 'SPORT' | 'OUTING' | 'OTHER';

export interface Activity {
  id: string;
  name: string;
  description?: string | null;
  category: ActivityCategory;
  scheduledAt?: string | null;
  durationMin?: number | null;
  location?: string | null;
  classId?: string | null;
  className?: string | null;
  participantCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface CanteenMenu {
  id: string;
  date: string;
  starter?: string | null;
  main?: string | null;
  dessert?: string | null;
  vegetarian?: string | null;
  createdAt: string;
  updatedAt: string;
}

interface ListResponse<T> {
  items: T[];
  total: number;
}

export const SCHOOL_LIFE_KEYS = {
  journal: JOURNAL_KEY,
  activities: ['school-life', 'activities'] as const,
  canteen: ['school-life', 'canteen'] as const,
};

export function useJournal() {
  return useQuery({
    queryKey: SCHOOL_LIFE_KEYS.journal,
    queryFn: () => fetchApi<JournalPage>('/api/journal'),
    staleTime: LIVE_DATA_STALE_MS,
  });
}

export function useActivities() {
  return useQuery({
    queryKey: SCHOOL_LIFE_KEYS.activities,
    queryFn: () => fetchApi<ListResponse<Activity>>('/api/activities'),
  });
}

export function useCanteenMenus() {
  return useQuery({
    queryKey: SCHOOL_LIFE_KEYS.canteen,
    queryFn: () => fetchApi<ListResponse<CanteenMenu>>('/api/canteen-menus'),
  });
}

// ── Write (admin + teacher) ──────────────────────────────────────────────────

export interface CreateActivityInput {
  name: string;
  description?: string;
  category?: ActivityCategory;
  scheduledAt?: string;
  durationMin?: number;
  location?: string;
  classId?: string;
}

export interface CreateCanteenMenuInput {
  date: string;
  starter?: string;
  main?: string;
  dessert?: string;
  vegetarian?: string;
}

/** Drop empty strings/undefined so the API doesn't see explicit nulls. */
function clean<T extends object>(o: T): Partial<T> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o)) {
    if (v === '' || v === undefined || v === null) continue;
    out[k] = v;
  }
  return out as Partial<T>;
}

export function createActivity(input: CreateActivityInput): Promise<Activity> {
  return fetchApi<Activity>('/api/activities', {
    method: 'POST',
    body: JSON.stringify(clean(input)),
  });
}

export function deleteActivity(id: string): Promise<void> {
  return fetchApi<void>(`/api/activities/${id}`, { method: 'DELETE' });
}

export function createCanteenMenu(input: CreateCanteenMenuInput): Promise<CanteenMenu> {
  return fetchApi<CanteenMenu>('/api/canteen-menus', {
    method: 'POST',
    body: JSON.stringify(clean(input)),
  });
}
