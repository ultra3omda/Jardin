import { formatDateTimeIn, type Locale } from '@ecole-saas/shared';

import type { Notice, NoticeOf, NoticeSubject } from './notice';
import { ar } from './texts/ar';
import type { Formats, NoticeCatalogue, NoticeWords } from './texts/catalogue';
import { en } from './texts/en';
import { es } from './texts/es';
import { fr } from './texts/fr';

const CATALOGUES: Record<Locale, NoticeCatalogue> = { fr, en, ar, es };
const NUMBER_LOCALES: Record<Locale, string> = {
  fr: 'fr-FR',
  en: 'en-GB',
  ar: 'ar-TN',
  es: 'es-ES',
};

/** Dinars are counted in thousandths. */
const DECIMALS = 3;

const DAY: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' };
const MOMENT: Intl.DateTimeFormatOptions = {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
};

export type NoticeText = Required<NoticeWords>;

interface ReaderSettings {
  locale: Locale;
  /** The one of the school. */
  timeZone: string;
}

/** What one reader is told, in their language and by the clock of their school. */
export function noticeText(notice: Notice, { locale, timeZone }: ReaderSettings): NoticeText {
  const formats: Formats = {
    money: (amount, currency) => writtenAmount(amount, currency, locale),
    // Days are stored at midnight UTC.
    day: (day) => formatDateTimeIn('UTC', day, locale, DAY),
    moment: (at) => formatDateTimeIn(timeZone, at, locale, MOMENT),
    quote: (words) => quoted(words, locale),
  };
  const words = write(CATALOGUES[locale], notice, formats);
  return { discreet: { title: words.title, body: words.body }, ...words };
}

/** The marks that make a screen lay out what is between them on its own; nobody sees them. */
const ISOLATE = { start: '\u2068', end: '\u2069' };

/** Words in the other script keep their order: in the middle of a sentence, they change places. */
function quoted(words: string, locale: Locale): string {
  const otherScript = locale === 'ar' ? /\p{Script=Latin}/u : /\p{Script=Arabic}/u;
  return otherScript.test(words) ? `${ISOLATE.start}${words}${ISOLATE.end}` : words;
}

function writtenAmount(amount: number, currency: string, locale: Locale): string {
  const readers = NUMBER_LOCALES[locale];
  try {
    return new Intl.NumberFormat(readers, { style: 'currency', currency }).format(amount);
  } catch {
    // Not the code of a currency: an invoice accepts any text, and "DT" is what people write.
    const digits = amount.toLocaleString(readers, { minimumFractionDigits: DECIMALS });
    return `${digits} ${currency}`;
  }
}

function write<S extends NoticeSubject>(
  catalogue: NoticeCatalogue,
  notice: NoticeOf<S>,
  formats: Formats,
): NoticeWords {
  return catalogue[notice.subject](notice, formats);
}
