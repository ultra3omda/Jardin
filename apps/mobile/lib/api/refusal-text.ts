import i18n from '@/lib/i18n';

/** The statuses that have a sentence of their own: what went wrong, and what to do. */
const EXPLAINED = [400, 401, 403, 404, 409, 413, 429] as const;

function sentenceOf(status: number): string {
  const known = EXPLAINED.find((explained) => explained === status);
  return known ? i18n.t(`errors.status.${known}`) : i18n.t('errors.unavailable');
}

/**
 * The sentence shown for a refused request. The server's own text is kept when
 * it was written for users: only a refusal with a code has one, in French. Those
 * of `errors.codes` are said in the language of the app. Without a code the text
 * comes from the framework or from a developer, in English.
 */
export function refusalText(status: number, body: { code?: unknown; message?: unknown }): string {
  const { code, message } = body;
  if (typeof code !== 'string') return sentenceOf(status);
  const ours = i18n.t(`errors.codes.${code}`, { defaultValue: '' });
  if (ours) return ours;
  return typeof message === 'string' && message !== code ? message : sentenceOf(status);
}
