import i18n from '@/lib/i18n';

/** The statuses that have a sentence of their own: what went wrong, and what to do. */
const EXPLAINED = [400, 401, 403, 404, 409, 413, 429] as const;

function sentenceOf(status: number): string {
  const known = EXPLAINED.find((explained) => explained === status);
  return known ? i18n.t(`errors.status.${known}`) : i18n.t('errors.unavailable');
}

/**
 * The sentence shown for a refused request. The server's own text is kept when
 * it was written for users: only a refusal with a code has one. Without a code
 * it comes from the framework or from a developer, in English.
 */
export function refusalText(status: number, body: { code?: unknown; message?: unknown }): string {
  const { code, message } = body;
  const isForUsers = typeof code === 'string' && typeof message === 'string' && message !== code;
  return isForUsers ? message : sentenceOf(status);
}
