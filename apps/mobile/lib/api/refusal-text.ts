import { namedRefusal, refusalSentence } from '@ecole-saas/shared';
import ar from '@ecole-saas/shared/refusals/ar.json';
import en from '@ecole-saas/shared/refusals/en.json';
import es from '@ecole-saas/shared/refusals/es.json';
import fr from '@ecole-saas/shared/refusals/fr.json';
import nurseryAr from '@ecole-saas/shared/refusals/nursery/ar.json';
import nurseryEn from '@ecole-saas/shared/refusals/nursery/en.json';
import nurseryEs from '@ecole-saas/shared/refusals/nursery/es.json';
import nurseryFr from '@ecole-saas/shared/refusals/nursery/fr.json';

import i18n, { currentLanguage, speaksAsANursery } from '@/lib/i18n';

/** What each refusal of the API says, in the languages of the app. */
const SENTENCES = { fr, en, es, ar };
/** The same in a nursery, whose children are in groups. */
const IN_A_NURSERY = {
  fr: { ...fr, ...nurseryFr },
  en: { ...en, ...nurseryEn },
  es: { ...es, ...nurseryEs },
  ar: { ...ar, ...nurseryAr },
};

/** The statuses that have a sentence of their own: what went wrong, and what to do. */
const EXPLAINED = [400, 401, 403, 404, 409, 413, 429] as const;

function sentenceOf(status: number): string {
  const known = EXPLAINED.find((explained) => explained === status);
  return known ? i18n.t(`errors.status.${known}`) : i18n.t('errors.unavailable');
}

/**
 * The sentence shown for a refused request, in the language of the app. The server's own text is
 * kept for a code without a sentence. Without a code it comes from the framework or from a
 * developer, in English.
 */
export function refusalText(
  status: number,
  code: string | undefined,
  body: Readonly<Record<string, unknown>>,
): string {
  if (!code) return sentenceOf(status);
  const language = currentLanguage();
  const isNursery = speaksAsANursery();
  const sentences = isNursery ? IN_A_NURSERY[language] : SENTENCES[language];
  const sentence =
    namedRefusal(language, code, body, isNursery) ?? refusalSentence(sentences, code);
  if (sentence) return sentence;
  const { message } = body;
  return typeof message === 'string' && message !== code ? message : sentenceOf(status);
}
