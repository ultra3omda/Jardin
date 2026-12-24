import type { Messages } from 'next-intl';

/** A sentence that a form may show under a field: a key of `fields.errors`. */
export type FieldSentence = keyof Messages['fields']['errors'];

export interface Saying {
  params: { sentence: FieldSentence; values?: Record<string, string | number> };
}

/**
 * What to say when a rule of our own is not met, given to `refine` or `superRefine`:
 * `z.string().refine(isDay, say('day'))`. The rules of zod need nothing: `min(1)` already says
 * that the field is required, in the language of the page.
 */
export function say(sentence: FieldSentence, values?: Saying['params']['values']): Saying {
  return { params: { sentence, values } };
}
