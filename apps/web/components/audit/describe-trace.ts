import { asWritten, countryName, languageName } from '@ecole-saas/shared';

import type { Locale } from '@/i18n';
import type { Formats } from '@/lib/i18n/use-formats';

import {
  AMOUNTS,
  detailName,
  detailOfAction,
  inReadingOrder,
  TECHNICAL_DETAILS,
  wordFor,
} from './detail-names';
import type { JournalTexts } from './journal-texts';

/** What an action left in the audit trail, as the API gives it. */
export interface Trace {
  /** What was done: some of its details have a name of their own. */
  action?: string;
  details: Record<string, unknown>;
  /** How long the lists that the API shortened were, by the way to them: `moves.0.studentIds`. */
  listLengths: Record<string, number>;
}

/** What is needed to say it in words: see `useWords`. */
export interface Words {
  /** What the ids of the details are called. */
  names: Record<string, string>;
  t: JournalTexts;
  formats: Formats;
  locale: Locale;
  /** Shows the ids without a name and the technical details: for the platform. */
  isTechnical?: boolean;
}

export interface TracedChange {
  key: string;
  label: string;
  before: string;
  after: string;
  /** False for what only its name is kept of: medical notes, phone numbers. */
  isKept: boolean;
}

export interface TraceLine {
  key: string;
  label: string;
  /** One text, or one for each thing of a list. */
  texts: string[];
}

/** Details that hold the code of a language or of a country. */
const NAMED_CODES: Partial<Record<string, (code: string, locale: Locale) => string>> = {
  nationality: countryName,
  country: countryName,
  motherTongue: languageName,
  locale: languageName,
};
const ID = /^[a-z][a-z0-9]{23}$/;
const AMOUNT = /^-?\d+(\.\d+)?$/;
const MILLIMES = { minimumFractionDigits: 3, maximumFractionDigits: 3 };
/** How the rate of a school is kept: 50 is 0.5 %. */
const TEN_THOUSANDTHS = 10_000;
const PERCENT = { style: 'percent', maximumFractionDigits: 2 } as const;
const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY = /^\d{4}-\d{2}-\d{2}(T00:00:00\.000Z)?$/;
const INSTANT = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/;

export function describeTrace({ action = '', details, listLengths }: Trace, words: Words) {
  const { changes, lines } = describe(details, listLengths, words, '');
  const named = lines.map((line) => ({
    ...line,
    label: detailOfAction(action, line.key, words.t) ?? line.label,
  }));
  return { changes, lines: named };
}

function describe(
  { fields, updatedFields, values, ...others }: Record<string, unknown>,
  lengths: Record<string, number>,
  words: Words,
  path: string,
): { changes: TracedChange[]; lines: TraceLine[] } {
  const shown = Object.keys(others).filter(
    (key) => words.isTechnical || !TECHNICAL_DETAILS.includes(key),
  );
  const lines = inReadingOrder(shown, words.t).map((key) => ({
    key,
    label: detailName(key, words.t),
    texts: textsOf(others[key], key, lengths, words, path + key),
  }));
  return {
    changes: changesOf(fields ?? updatedFields, values, words),
    lines: lines.filter(({ texts }) => texts.length > 0),
  };
}

function changesOf(fields: unknown, values: unknown, words: Words): TracedChange[] {
  const { t, formats } = words;
  const kept = isRecord(values) ? values : {};
  const named = Array.isArray(fields) ? fields.map(String) : [];
  return [...new Set([...named, ...Object.keys(kept)])].map((field) => {
    const change = kept[field];
    const { from, to } = isRecord(change) ? change : { from: null, to: null };
    const say = (value: unknown) =>
      formats.list(textsOf(value, field, {}, words, '')) || t('empty');
    return {
      key: field,
      label: detailName(field, t),
      before: say(from),
      after: say(to),
      isKept: isRecord(change),
    };
  });
}

/** Nothing for what is empty, and for an id that means nothing to who reads. */
function textsOf(
  value: unknown,
  key: string,
  lengths: Record<string, number>,
  words: Words,
  path: string,
): string[] {
  const list = typeof value === 'string' ? listIn(value) : value;
  if (Array.isArray(list)) return textsOfList(list, key, lengths, words, path);
  if (isRecord(value)) return textsOfRecord(value, lengths, words, `${path}.`);
  const text = textOf(value, key, words);
  return text ? [text] : [];
}

/** What a list was before and after a change is kept as JSON text. */
function listIn(text: string): unknown {
  if (!text.startsWith('[')) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function textsOfList(
  list: unknown[],
  key: string,
  lengths: Record<string, number>,
  words: Words,
  path: string,
): string[] {
  const { t, formats } = words;
  const texts = list.flatMap(
    (item, index) => formats.list(textsOf(item, key, lengths, words, `${path}.${index}`)) || [],
  );
  if (texts.length === 0) return [];
  const count = (lengths[path] ?? list.length) - texts.length;
  if (list.some(isRecord)) return count > 0 ? [...texts, t('andOthers', { count })] : texts;
  const names = formats.list(texts);
  return [count > 0 ? t('namesAndOthers', { names, others: t('others', { count }) }) : names];
}

function textsOfRecord(
  record: Record<string, unknown>,
  lengths: Record<string, number>,
  words: Words,
  path: string,
): string[] {
  const { t, formats } = words;
  const { changes, lines } = describe(record, lengths, words, path);
  const texts = [
    ...lines.map(({ label, texts }) => t('said', { label, text: formats.list(texts) })),
    ...changes.map(({ label, before, after, isKept }) =>
      isKept ? t('changed', { label, before, after }) : t('changedOnly', { label }),
    ),
  ];
  return texts.length > 0 ? [texts.reduce((said, next) => t('then', { said, next }))] : [];
}

function textOf(value: unknown, key: string, words: Words): string | null {
  const { names, t, formats, locale, isTechnical } = words;
  if (AMOUNTS.includes(key) && AMOUNT.test(String(value))) {
    return formats.number(Number(value), MILLIMES);
  }
  if (typeof value === 'boolean') return value ? t('yes') : t('no');
  if (typeof value === 'number') {
    if (key === 'workAccidentRate') return formats.number(value / TEN_THOUSANDTHS, PERCENT);
    return key === 'dayOfWeek' ? formats.weekdayTitle(value) : formats.number(value);
  }
  if (typeof value !== 'string' || value === '') return null;
  if (Object.hasOwn(names, value)) return names[value];
  if (ID.test(value)) return isTechnical ? value : null;
  if (key === 'period' && MONTH.test(value)) {
    return formats.day(`${value}-01`, { month: 'long', year: 'numeric' });
  }
  if (DAY.test(value)) return formats.day(value);
  if (INSTANT.test(value)) return formats.moment(value);
  return NAMED_CODES[key]?.(value, locale) ?? wordFor(key, value, t) ?? asWritten(value, locale);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
