import { asWritten } from './as-written';
import { intlLocaleOf } from './calendar';
import type { Locale } from './index';
import {
  NAMED_REFUSALS,
  NAMED_TEXTS,
  NURSERY_TEXTS,
  type NamedRefusal,
  type NamedTexts,
} from './named-refusals-texts';

export { NAMED_REFUSALS, type NamedRefusal };

/** What the API sends beside the code of these refusals. */
interface Details {
  /** The lesson that is in the way. */
  conflict?: {
    className: string;
    subject: string;
    /** 1 is Monday. */
    dayOfWeek: number;
    periodStart: string;
    periodEnd: string;
    teacherName: string | null;
    room: string | null;
  };
  studentCount?: number;
  /** That a subscription is for. */
  maxStudents?: number;
  /** `2027-03-01` */
  date?: string;
  /** Of the account that has the address. */
  role?: string;
  /** What a file of this kind may weigh. */
  megabytes?: number;
  /** Of the invoice on which something was received, or its title for the few that have none. */
  invoiceNumber?: string;
}

const PLACEHOLDER = /\{(\w+)\}/g;

/**
 * Says a refusal with what it names, « Rim Gharbi enseigne déjà… », in the language of the reader,
 * and in the words of a nursery when the school is one. None when the answer does not hold it
 * all: the plain sentence of the code is left to say it.
 */
export function namedRefusal(
  language: Locale,
  code: string,
  body: unknown,
  isNursery = false,
): string | undefined {
  const named = NAMED_REFUSALS.find((known) => known === code);
  if (!named || !body) return undefined;
  const texts = textsOf(language, isNursery);
  const template = templateOf(texts, named, body);
  const values = valuesOf(texts, language, body);
  const isWhole = [...template.matchAll(PLACEHOLDER)].every(([, name]) => values[name]);
  return isWhole ? template.replace(PLACEHOLDER, (_, name) => values[name] ?? '') : undefined;
}

function textsOf(language: Locale, isNursery: boolean): NamedTexts {
  const usual = NAMED_TEXTS[language];
  if (!isNursery) return usual;
  const { sentences, accounts } = NURSERY_TEXTS[language];
  return {
    ...usual,
    sentences: { ...usual.sentences, ...sentences },
    accounts: { ...usual.accounts, ...accounts },
  };
}

function templateOf(texts: NamedTexts, code: NamedRefusal, { role }: Details): string {
  const { sentences, directionDeactivated } = texts;
  const isForKlasso = code === 'ACCOUNT_DEACTIVATED' && role === 'SCHOOL_ADMIN';
  return isForKlasso ? directionDeactivated : sentences[code];
}

function valuesOf(
  texts: NamedTexts,
  language: Locale,
  { conflict, studentCount, maxStudents, date, role, megabytes, invoiceNumber }: Details,
): Record<string, string | null | undefined> {
  const accounts = new Map(Object.entries(texts.accounts));
  return {
    account: role && accounts.get(role),
    class: conflict?.className,
    count: studentCount?.toString(),
    day: date && inWords(language, date, { day: 'numeric', month: 'long', year: 'numeric' }),
    from: conflict?.periodStart,
    invoice: invoiceNumber && asWritten(invoiceNumber, language),
    limit: maxStudents?.toString(),
    megabytes: megabytes?.toString(),
    room: conflict?.room,
    subject: conflict?.subject,
    teacher: conflict?.teacherName,
    to: conflict?.periodEnd,
    // The first of January 2024 was a Monday.
    weekday: conflict && inWords(language, `2024-01-0${conflict.dayOfWeek}`, { weekday: 'long' }),
  };
}

function inWords(language: Locale, isoDate: string, options: Intl.DateTimeFormatOptions): string {
  const format = new Intl.DateTimeFormat(intlLocaleOf(language), { ...options, timeZone: 'UTC' });
  return format.format(new Date(isoDate));
}
