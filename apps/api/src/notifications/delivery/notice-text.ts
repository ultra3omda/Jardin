import { formatDateTimeIn, formatMoney, type Locale } from '@ecole-saas/shared';

import type { Notice, NoticeOf, NoticeSubject } from './notice';
import { ar } from './texts/ar';
import type { Formats, NoticeCatalogue, NoticeWords } from './texts/catalogue';
import { en } from './texts/en';
import { es } from './texts/es';
import { fr } from './texts/fr';

const CATALOGUES: Record<Locale, NoticeCatalogue> = { fr, en, ar, es };

const DAY: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' };
const MONTH: Intl.DateTimeFormatOptions = { month: 'long', year: 'numeric' };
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
    money: (amount, currency) => formatMoney(amount, currency, locale),
    // Days are stored at midnight UTC.
    day: (day) => formatDateTimeIn('UTC', day, locale, DAY),
    month: (period) =>
      formatDateTimeIn('UTC', new Date(`${period}-01T00:00:00.000Z`), locale, MONTH),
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
  'employee',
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
  const isolate = (facts: object): object =>
    Object.fromEntries(
      Object.entries(facts).map(([name, fact]: [string, unknown]) => {
        if (Array.isArray(fact)) return [name, fact.map(isolate)];
        return TYPED_BY_PEOPLE.has(name) && typeof fact === 'string' && otherScript.test(fact)
          ? [name, `${ISOLATE.start}${fact}${ISOLATE.end}`]
          : [name, fact];
      }),
    );
  return isolate(notice) as Notice;
}

/** For an SMS: a phone that does not know these marks shows a square in their place. */
export function withoutMarks(text: string): string {
  return text.replace(MARKS, '');
}

function write<S extends NoticeSubject>(
  catalogue: NoticeCatalogue,
  notice: NoticeOf<S>,
  formats: Formats,
): NoticeWords {
  return catalogue[notice.subject](notice, formats);
}
