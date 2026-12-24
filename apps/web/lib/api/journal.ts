import { apiDelete, apiGet, apiPatch, apiPost, uploadToStorage } from '@/lib/api/http';
import { readyToSend } from '@/lib/ui/resize-image';

export type ChildMood = 'HAPPY' | 'CALM' | 'TIRED' | 'UPSET' | 'SICK';

export interface DailyLog {
  id: string;
  studentId: string;
  studentName: string;
  date: string;
  meals: string | null;
  nap: string | null;
  mood: ChildMood | null;
  bathroom: string | null;
  activitiesNote: string | null;
  generalNote: string | null;
  photoUrl: string | null;
  authorId: string;
  createdAt: string;
  updatedAt: string;
}
export interface ListJournalResponse {
  items: DailyLog[];
  total: number;
}

/** What an entry says of the day of a child. */
export type JournalContent = Pick<
  DailyLog,
  'meals' | 'nap' | 'mood' | 'bathroom' | 'activitiesNote' | 'generalNote' | 'photoUrl'
>;

export interface JournalQuery {
  date?: string;
  classId?: string;
  studentId?: string;
  page: number;
  pageSize: number;
}

/** What someone wrote about a child: only the fields they changed, `null` for one they emptied. */
export interface JournalWriting {
  /** The entry on the screen, when there is one already. */
  entryId?: string;
  studentId: string;
  date: string;
  changes: Partial<JournalContent>;
}

export interface GroupWriting {
  classId: string;
  date: string;
  entries: ({ studentId: string } & Partial<JournalContent>)[];
}

export interface JournalPhotoUploadResponse {
  uploadUrl: string;
  finalUrl: string;
  expiresIn: number;
}
const BASE = '/api/journal';

export function listJournal(token: string, query: JournalQuery): Promise<ListJournalResponse> {
  const { page, pageSize, ...filters } = query;
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  for (const [name, value] of Object.entries(filters)) if (value) params.set(name, value);
  return apiGet<ListJournalResponse>(`${BASE}?${params}`, token);
}

/** Corrects the entry on the screen, else adds to the day: one that exists is only completed. */
export const writeDailyLog = (
  token: string,
  { entryId, studentId, date, changes }: JournalWriting,
): Promise<DailyLog> =>
  entryId
    ? apiPatch<DailyLog>(`${BASE}/${entryId}`, token, changes)
    : apiPost<DailyLog>(BASE, token, { studentId, date, ...changes });

export const deleteDailyLog = (token: string, id: string): Promise<void> =>
  apiDelete(`${BASE}/${id}`, token);

/** All of it is saved, or nothing. */
export const writeGroupJournal = (
  token: string,
  writing: GroupWriting,
): Promise<ListJournalResponse> => apiPost<ListJournalResponse>(`${BASE}/bulk`, token, writing);

export const getJournalPhotoUploadUrl = (token: string, contentType: string) =>
  apiPost<JournalPhotoUploadResponse>(`${BASE}/photo-upload-url`, token, { contentType });

/** Sends the photo of the day, and gives its address. */
export async function uploadJournalPhoto(token: string, file: File): Promise<string> {
  const photo = await readyToSend(file);
  const signed = await getJournalPhotoUploadUrl(token, photo.type);
  await uploadToStorage(signed.uploadUrl, photo);
  return signed.finalUrl;
}
