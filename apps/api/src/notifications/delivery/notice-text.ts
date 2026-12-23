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
  };
  const words = write(CATALOGUES[locale], isolated(notice, locale), formats);
  return { discreet: { title: words.title, body: words.body }, ...words };
}

/** The facts that people typed: names, titles, reasons. The others are codes, days and amounts. */
const TYPED_BY_PEOPLE: ReadonlySet<string> = new Set([
  'sender',
  'other',
  'student',
  'title',
  'activity',
  'course',
  'period',
  'fee',
  'instalment',
  'reason',
]);

/** The marks that make a screen lay out what is between them on its own; nobody sees them. */
const ISOLATE = { start: '\u2068', end: '\u2069' };
const MARKS = /[\u2068\u2069]/g;

/**
 * What people typed in the other script keeps its order. Left bare, it changes
 * places with the numbers next to it, and a sentence that begins with a name
 * runs the way of the name.
 */
function isolated(notice: Notice, locale: Locale): Notice {
  const otherScript = locale === 'ar' ? /\p{Script=Latin}/u : /\p{Script=Arabic}/u;
  const facts = Object.entries(notice).map(([name, fact]: [string, unknown]) =>
    TYPED_BY_PEOPLE.has(name) && typeof fact === 'string' && otherScript.test(fact)
      ? [name, `${ISOLATE.start}${fact}${ISOLATE.end}`]
      : [name, fact],
  );
  return Object.fromEntries(facts) as Notice;
}

/** For an SMS: a phone that does not know these marks shows a square in their place. */
export function withoutMarks(text: string): string {
  return text.replace(MARKS, '');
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
