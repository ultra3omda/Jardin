import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Platform } from 'react-native';

import { fetchApi } from './client';
import { LIVE_DATA_STALE_MS } from './live-data';

/**
 * Daily journal of the children: written by the staff, read by their parents.
 * Mirrors apps/api/src/journal/journal.controller.ts.
 */

export type ChildMood = 'HAPPY' | 'CALM' | 'TIRED' | 'UPSET' | 'SICK';

export interface DailyLogEntry {
  id: string;
  studentId: string;
  studentName: string;
  date: string;
  meals?: string | null;
  nap?: string | null;
  mood?: ChildMood | null;
  bathroom?: string | null;
  activitiesNote?: string | null;
  generalNote?: string | null;
  photoUrl?: string | null;
  authorId: string;
  createdAt: string;
  updatedAt: string;
}

export interface JournalPage {
  items: DailyLogEntry[];
  total: number;
}

/** The fields of an entry as a form holds them: empty when nothing is said. */
export type JournalTexts = Record<
  'meals' | 'nap' | 'mood' | 'bathroom' | 'activitiesNote' | 'generalNote' | 'photoUrl',
  string
>;

/** What someone wrote: only the fields they changed, `null` for one they emptied. */
export type JournalChanges = Partial<Record<keyof JournalTexts, string | null>>;

/** Everything about the journal is stored in the cache under this key. */
export const JOURNAL_KEY = ['school-life', 'journal'] as const;

interface JournalFilters {
  date?: string;
  classId?: string;
  studentId?: string;
}

export function fetchJournal(
  { date, classId, studentId }: JournalFilters,
  page: number,
  pageSize: number,
): Promise<JournalPage> {
  const query = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (date) query.set('date', date);
  if (classId) query.set('classId', classId);
  if (studentId) query.set('studentId', studentId);
  return fetchApi(`/api/journal?${query}`);
}

const PAGE_SIZE = 20;

/** The entries, latest day first; `fetchNextPage` adds the next ones. */
export function useJournalEntries(filters: JournalFilters) {
  return useInfiniteQuery({
    queryKey: [...JOURNAL_KEY, 'entries', filters],
    queryFn: ({ pageParam }) => fetchJournal(filters, pageParam, PAGE_SIZE),
    initialPageParam: 1,
    getNextPageParam: ({ total }, pages) =>
      pages.length * PAGE_SIZE < total ? pages.length + 1 : null,
    // An entry added between two pages pushes the last one of a page onto the next.
    select: ({ pages }) => [
      ...new Map(pages.flatMap(({ items }) => items).map((entry) => [entry.id, entry])).values(),
    ],
    staleTime: LIVE_DATA_STALE_MS,
  });
}

/** The first entry that matches: the one of a child for a day, or the latest of a class. */
export function useJournalEntry(filters: JournalFilters, { enabled = true } = {}) {
  return useQuery({
    queryKey: [...JOURNAL_KEY, 'entry', filters],
    queryFn: () => fetchJournal(filters, 1, 1),
    select: ({ items }) => items[0] ?? null,
    enabled,
    staleTime: LIVE_DATA_STALE_MS,
  });
}

/** The fields of a form for what an entry says, or for an entry still to be written. */
export function textsOf(entry: DailyLogEntry | null | undefined): JournalTexts {
  return {
    meals: entry?.meals ?? '',
    nap: entry?.nap ?? '',
    mood: entry?.mood ?? '',
    bathroom: entry?.bathroom ?? '',
    activitiesNote: entry?.activitiesNote ?? '',
    generalNote: entry?.generalNote ?? '',
    photoUrl: entry?.photoUrl ?? '',
  };
}

/**
 * What to send: only the fields that differ from the entry, so that what a
 * colleague wrote elsewhere in it meanwhile is left alone.
 */
export function changesTo(
  entry: DailyLogEntry | null | undefined,
  typed: Partial<JournalTexts>,
): JournalChanges {
  const stored = textsOf(entry);
  const changed = Object.entries(typed)
    .map(([field, text]) => [field as keyof JournalTexts, text.trim()] as const)
    .filter(([field, text]) => text !== stored[field]);
  return Object.fromEntries(changed.map(([field, text]) => [field, text || null]));
}

interface JournalWriting {
  /** The entry on the screen, when there is one already. */
  entryId?: string;
  studentId: string;
  date: string;
  changes: JournalChanges;
}

/** Corrects the entry on the screen, else adds to the day: one that exists is only completed. */
export function writeDailyLog({
  entryId,
  studentId,
  date,
  changes,
}: JournalWriting): Promise<DailyLogEntry> {
  return entryId
    ? fetchApi(`/api/journal/${entryId}`, { method: 'PATCH', body: JSON.stringify(changes) })
    : fetchApi('/api/journal', {
        method: 'POST',
        body: JSON.stringify({ studentId, date, ...changes }),
      });
}

export function deleteDailyLog(id: string): Promise<void> {
  return fetchApi(`/api/journal/${id}`, { method: 'DELETE' });
}

export interface GroupWriting {
  classId: string;
  date: string;
  entries: ({ studentId: string } & JournalChanges)[];
}

/** All of it is saved, or nothing. */
export function writeGroupJournal(writing: GroupWriting): Promise<JournalPage> {
  return fetchApi('/api/journal/bulk', { method: 'POST', body: JSON.stringify(writing) });
}

interface PhotoUploadSlot {
  uploadUrl: string;
  finalUrl: string;
  expiresIn: number;
}

/**
 * Web build only: lets the person take a photo or choose one, sends it to the
 * storage and gives its address. `null` when nothing was chosen, and on a phone
 * app, which has no photo picker yet.
 */
export async function pickAndUploadJournalPhoto(): Promise<string | null> {
  if (Platform.OS !== 'web') return null;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const doc: any = (globalThis as any).document;
  if (!doc) return null;

  return new Promise((resolve, reject) => {
    const input = doc.createElement('input');
    input.type = 'file';
    // No `capture`: it opens the camera at once, and the gallery cannot be reached.
    input.accept = 'image/png,image/jpeg,image/webp';
    input.oncancel = () => resolve(null);
    input.onchange = () => {
      const file: File | undefined = input.files?.[0];
      if (!file) resolve(null);
      else uploadJournalPhoto(file).then(resolve, reject);
    };
    input.click();
  });
}

async function uploadJournalPhoto(file: File): Promise<string> {
  const signed = await fetchApi<PhotoUploadSlot>('/api/journal/photo-upload-url', {
    method: 'POST',
    body: JSON.stringify({ contentType: file.type }),
  });
  const sent = await fetch(signed.uploadUrl, {
    method: 'PUT',
    body: file,
    headers: { 'Content-Type': file.type },
  });
  if (!sent.ok) throw new Error("La photo n'a pas été envoyée. Réessayez.");
  return signed.finalUrl;
}
