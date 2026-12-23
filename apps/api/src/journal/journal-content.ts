import type { DailyLogEntry, Prisma } from '@prisma/client';

const CONTENT_FIELDS = [
  'mood',
  'meals',
  'nap',
  'bathroom',
  'activitiesNote',
  'generalNote',
  'photoUrl',
] as const;

/** What the entry of a child says, apart from whose it is and who wrote it. */
export type JournalContent = Pick<DailyLogEntry, (typeof CONTENT_FIELDS)[number]>;

export const NO_CONTENT: JournalContent = {
  mood: null,
  meals: null,
  nap: null,
  bathroom: null,
  activitiesNote: null,
  generalNote: null,
  photoUrl: null,
};

function pick(
  sent: Partial<JournalContent>,
  keep: (value: string | null, field: keyof JournalContent) => boolean,
): Partial<JournalContent> {
  const fields = CONTENT_FIELDS.flatMap((field) => {
    const value = sent[field];
    if (value === undefined) return [];
    const text = value?.trim() || null;
    return keep(text, field) ? [[field, text]] : [];
  });
  return Object.fromEntries(fields) as Partial<JournalContent>;
}

/** What is added to a day: a field left empty says nothing about what is already written. */
export function filledFields(sent: Partial<JournalContent>): Partial<JournalContent> {
  return pick(sent, (value) => value !== null);
}

/** What is said of a child, `null` for a field sent empty: it is to be erased. */
export function sentFields(sent: Partial<JournalContent>): Partial<JournalContent> {
  return pick(sent, () => true);
}

/** What really changes in an entry: here too a field sent empty is erased. */
export function changedFields(
  stored: JournalContent,
  sent: Partial<JournalContent>,
): Partial<JournalContent> {
  return pick(sent, (value, field) => value !== stored[field]);
}

export function isEmpty(content: Partial<JournalContent>): boolean {
  return Object.keys(content).length === 0;
}

export function saysSomething(content: Partial<JournalContent>): boolean {
  return Object.values(content).some((value) => value !== null);
}

/**
 * The trace of a change: which fields, never their words, which are about the
 * health and the behaviour of a child.
 */
export function traceOf(
  entry: DailyLogEntry,
  changes: Partial<JournalContent> = {},
): Prisma.InputJsonObject {
  return {
    entryId: entry.id,
    studentId: entry.studentId,
    originalAuthorId: entry.authorId,
    fields: Object.keys(changes),
  };
}
