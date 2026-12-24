import { z } from 'zod';

import type { ChildMood, DailyLog, JournalContent } from '@/lib/api/journal';

const SHORT_TEXT = 200;
const LONG_TEXT = 2000;

/** An empty field means that nothing is said about it. */
export const dailyLogSchema = z.object({
  studentId: z.string().min(1),
  date: z.string().min(1),
  mood: z.enum(['', 'HAPPY', 'CALM', 'TIRED', 'UPSET', 'SICK']),
  meals: z.string().max(SHORT_TEXT),
  nap: z.string().max(SHORT_TEXT),
  bathroom: z.string().max(SHORT_TEXT),
  activitiesNote: z.string().max(LONG_TEXT),
  generalNote: z.string().max(LONG_TEXT),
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
