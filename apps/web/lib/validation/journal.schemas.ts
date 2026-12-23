import { z } from 'zod';

import type { ChildMood, DailyLog, JournalContent } from '@/lib/api/journal';

const SHORT_TEXT = 200;
const LONG_TEXT = 2000;

const text = (max: number) => z.string().max(max, `${max} caractères au plus`);

/** An empty field means that nothing is said about it. */
export const dailyLogSchema = z.object({
  studentId: z.string().min(1, 'Élève requis'),
  date: z.string().min(1, 'Date requise'),
  mood: z.enum(['', 'HAPPY', 'CALM', 'TIRED', 'UPSET', 'SICK']),
  meals: text(SHORT_TEXT),
  nap: text(SHORT_TEXT),
  bathroom: text(SHORT_TEXT),
  activitiesNote: text(LONG_TEXT),
  generalNote: text(LONG_TEXT),
  photoUrl: z.string(),
});
export type DailyLogValues = z.infer<typeof dailyLogSchema>;
export type DailyLogTexts = Omit<DailyLogValues, 'studentId' | 'date'>;

/** The fields of a form for what an entry says, or for an entry still to be written. */
export function textsOf(entry: DailyLog | undefined): DailyLogTexts {
  return {
    mood: entry?.mood ?? '',
    meals: entry?.meals ?? '',
    nap: entry?.nap ?? '',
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
  entry: DailyLog | undefined,
  { mood, ...texts }: DailyLogTexts,
): Partial<JournalContent> {
  const said = { ...texts, mood: mood as ChildMood | '' };
  const stored = textsOf(entry);
  const changed = (Object.keys(stored) as (keyof DailyLogTexts)[]).filter(
    (field) => said[field].trim() !== stored[field],
  );
  return Object.fromEntries(changed.map((field) => [field, said[field].trim() || null]));
}
