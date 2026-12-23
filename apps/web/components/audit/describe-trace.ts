import { formatDay, type SchoolClock } from '@/lib/api/school-clock';
import type { SchoolTerms } from '@/lib/school/use-school-terms';

import { CODES, CODES_OF, detailNames, TECHNICAL_DETAILS } from './detail-names';

/** What an action left in the audit trail, as the API gives it. */
export interface Trace {
  details: Record<string, unknown>;
  /** How long the lists that the API shortened were, by the way to them: `moves.0.studentIds`. */
  listLengths: Record<string, number>;
}

/** What is needed to say it in words. */
export interface Words {
  /** What the ids of the details are called. */
  names: Record<string, string>;
  terms: SchoolTerms;
  clock: SchoolClock;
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

const EMPTY = 'vide';
const ID = /^[a-z][a-z0-9]{23}$/;
const DAY = /^\d{4}-\d{2}-\d{2}(T00:00:00\.000Z)?$/;
const INSTANT = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/;

export function describeTrace(trace: Trace, words: Words) {
  return describe(trace.details, trace.listLengths, words, '');
}

function describe(
  { fields, updatedFields, values, ...others }: Record<string, unknown>,
  lengths: Record<string, number>,
  words: Words,
  path: string,
): { changes: TracedChange[]; lines: TraceLine[] } {
  const labels = detailNames(words.terms);
  const order = Object.keys(labels);
  const rank = (key: string) => (key in labels ? order.indexOf(key) : order.length);
  const lines = Object.keys(others)
    .filter((key) => words.isTechnical || !TECHNICAL_DETAILS.includes(key))
    .sort((one, other) => rank(one) - rank(other))
    .map((key) => ({
      key,
      label: labels[key] ?? key,
      texts: textsOf(others[key], key, lengths, words, path + key),
    }));
  return {
    changes: changesOf(fields ?? updatedFields, values, words, labels),
    lines: lines.filter(({ texts }) => texts.length > 0),
  };
}

function changesOf(
  fields: unknown,
  values: unknown,
  words: Words,
  labels: Record<string, string>,
): TracedChange[] {
  const kept = isRecord(values) ? values : {};
  const named = Array.isArray(fields) ? fields.map(String) : [];
  return [...new Set([...named, ...Object.keys(kept)])].map((field) => {
    const change = kept[field];
    const { from, to } = isRecord(change) ? change : { from: null, to: null };
    const say = (value: unknown) => textsOf(value, field, {}, words, '').join(', ') || EMPTY;
    return {
      key: field,
      label: labels[field] ?? field,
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
  if (Array.isArray(value)) return textsOfList(value, key, lengths, words, path);
  if (isRecord(value)) return textsOfRecord(value, lengths, words, `${path}.`);
  const text = textOf(value, key, words);
  return text ? [text] : [];
}

function textsOfList(
  list: unknown[],
  key: string,
  lengths: Record<string, number>,
  words: Words,
  path: string,
): string[] {
  const texts = list.flatMap(
    (item, index) => textsOf(item, key, lengths, words, `${path}.${index}`).join(', ') || [],
  );
  if (texts.length === 0) return [];
  const left = (lengths[path] ?? list.length) - texts.length;
  const others = left > 0 ? `${left} autre${left > 1 ? 's' : ''}` : '';
  if (list.some(isRecord)) return others ? [...texts, `et ${others}`] : texts;
  return [others ? `${texts.join(', ')} et ${others}` : texts.join(', ')];
}

function textsOfRecord(
  record: Record<string, unknown>,
  lengths: Record<string, number>,
  words: Words,
  path: string,
): string[] {
  const { changes, lines } = describe(record, lengths, words, path);
  const texts = [
    ...lines.map(({ label, texts }) => `${label} : ${texts.join(', ')}`),
    ...changes.map(({ label, before, after, isKept }) =>
      isKept ? `${label} : ${before} → ${after}` : `${label} modifié`,
    ),
  ];
  return texts.length > 0 ? [texts.join(' ; ')] : [];
}

function textOf(value: unknown, key: string, { names, clock, isTechnical }: Words): string | null {
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
  if (typeof value === 'number') return String(value).replace('.', ',');
  if (typeof value !== 'string' || value === '') return null;
  if (names[value]) return names[value];
  if (ID.test(value)) return isTechnical ? value : null;
  if (DAY.test(value)) return formatDay(value);
  if (INSTANT.test(value)) return clock.show(value);
  return CODES_OF[key]?.[value] ?? CODES[value] ?? value;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
