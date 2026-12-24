import type { TextsOf } from '@/lib/i18n/texts-of';

export type JournalTexts = TextsOf<'activityJournal'>;

type Key = Parameters<JournalTexts>[0];

/** The texts of a part of the journal by their code, in the order of their file. */
export const partOf = (part: string, t: JournalTexts): Record<string, string> => t.raw(part as Key);

/**
 * What a code of the API is called: an action, a detail, a word chosen in a list. Null for one that
 * this version of the site does not know.
 */
export function textFor(
  part: 'actions' | 'details' | 'words',
  code: string,
  t: JournalTexts,
): string | null {
  // A dot is a level in the files of texts: `auth.logout` is written `auth_logout`.
  const key = code.replaceAll('.', '_');
  return Object.hasOwn(partOf(part, t), key) ? t(`${part}.${key}` as Key) : null;
}
