import { apiGet, apiPost, apiPatch, apiDelete } from '@/lib/api/http';

export type ActivityCategory = 'ART' | 'MUSIC' | 'SPORT' | 'OUTING' | 'OTHER';

/** What was written after an activity. */
export interface WrittenReport {
  title: string;
  summary: string;
  photoUrls: string[];
  visibleToParent: boolean;
  generatedAt: string;
}

export interface Activity {
  id: string;
  name: string;
  description: string | null;
  category: ActivityCategory;
  scheduledAt: string | null;
  durationMin: number | null;
  location: string | null;
  responsibleUserId: string | null;
  responsibleName: string | null;
  classId: string | null;
  className: string | null;
  participantCount: number;
  /** A parent only receives the report shared with them, of an activity their child took part in. */
  report: WrittenReport | null;
  createdAt: string;
  updatedAt: string;
}
export interface ActivitiesQuery {
  search?: string;
  page: number;
  pageSize: number;
}
export interface ListActivitiesResponse {
  items: Activity[];
  total: number;
}
export interface ActivityParticipation {
  id: string;
  studentId: string;
  studentName: string;
}
/** All those who take part once the pupils of a roll call were added, and how many had come. */
export interface FilledParticipations {
  items: ActivityParticipation[];
  total: number;
  present: number;
  late: number;
  added: number;
}
export interface CreateActivityInput {
  name: string;
  description?: string | null;
  category?: ActivityCategory;
  scheduledAt?: string | null;
  durationMin?: number | null;
  location?: string | null;
  responsibleUserId?: string | null;
  classId?: string | null;
}
/** A field left out stays as it is, `null` empties it. */
export type UpdateActivityInput = Partial<CreateActivityInput>;

const BASE = '/api/activities';
/** The latest first, those without a date last. */
export function listActivities(
  token: string,
  { search, page, pageSize }: ActivitiesQuery,
): Promise<ListActivitiesResponse> {
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (search) params.set('search', search);
  return apiGet<ListActivitiesResponse>(`${BASE}?${params}`, token);
}
export const createActivity = (token: string, input: CreateActivityInput) =>
  apiPost<Activity>(BASE, token, input);
export const updateActivity = (token: string, id: string, input: UpdateActivityInput) =>
  apiPatch<Activity>(`${BASE}/${id}`, token, input);
export const deleteActivity = (token: string, id: string) => apiDelete(`${BASE}/${id}`, token);

// ── Participations (élèves inscrits à une activité) ──────────────────────────
export const listParticipations = (token: string, activityId: string) =>
  apiGet<ActivityParticipation[]>(`${BASE}/${activityId}/participations`, token);
export const addParticipation = (token: string, activityId: string, studentId: string) =>
  apiPost<ActivityParticipation>(`${BASE}/${activityId}/participations`, token, { studentId });
export const removeParticipation = (token: string, activityId: string, studentId: string) =>
  apiDelete(`${BASE}/${activityId}/participations/${studentId}`, token);

/** Adds the pupils of the class who came that day, late or not. Refused when no roll was called. */
export const fillParticipationsFromAttendance = (token: string, activityId: string, date: string) =>
  apiPost<FilledParticipations>(
    `${BASE}/${activityId}/participations/fill-from-attendance?date=${date}`,
    token,
    {},
  );
