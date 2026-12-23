import { z } from 'zod';

import { foldName } from '../classes/class-lookup';
import { parseDay } from '../students/import/import-row';

/**
 * How the cells of a file are read. A blank cell never gets here: it says nothing,
 * like a column the file does not have, and what the school wrote stays as it is.
 * The sentences come after the title of the column: « Départ : à remplir ».
 */
const REQUIRED = { required_error: 'à remplir' };

const CLOCK = /^(\d{1,2})\s*[:h]\s*(\d{2})?(?::\d{2})?$/i;
const SCHOOL_YEAR = /^(\d{4})\s*[-/]\s*(\d{4})$/;
const LAST_HOUR = 23;
const LAST_MINUTE = 59;

const YES_OR_NO: [boolean, string[]][] = [
  [true, ['oui', 'o', 'vrai', 'yes', 'y', 'true', '1', 'x', 'actif']],
  [false, ['non', 'n', 'faux', 'no', 'false', '0', 'inactif']],
];

/** A cell read by `read`, which gives nothing for what it does not recognise. */
function cell<T>(read: (text: string) => T | null, explain: (text: string) => string) {
  return z.string(REQUIRED).transform((text, context) => {
    const value = read(text);
    if (value !== null) return value;
    context.addIssue({ code: z.ZodIssueCode.custom, message: explain(text) });
    return z.NEVER;
  });
}

const amongWords = <T>(meanings: readonly (readonly [T, readonly string[]])[]) => {
  const byWord = new Map(
    meanings.flatMap(([value, spoken]) => spoken.map((word) => [foldName(word), value] as const)),
  );
  return (text: string): T | null => byWord.get(foldName(text)) ?? null;
};

export const words = (max: number) => z.string(REQUIRED).max(max, `${max} caractères au plus`);

/**
 * One of a few values, by the words people use for it. Its code is one of them:
 * the older templates ask for codes.
 */
export const oneOf = <Code extends string>(spoken: Record<Code, string[]>, expected: string) => {
  const meanings = (Object.keys(spoken) as Code[]).map(
    (code) => [code, [code, ...spoken[code]]] as const,
  );
  return cell(amongWords(meanings), (text) => `« ${text} » n'est pas reconnu (${expected})`);
};

export const yesOrNo = cell(amongWords(YES_OR_NO), () => 'écrivez oui ou non');

const numberCell = (min: number, max: number, isAllowed: (value: number) => boolean) =>
  cell(
    (text) => {
      const value = Number(text.replace(',', '.'));
      return isAllowed(value) && value >= min && value <= max ? value : null;
    },
    () => `un nombre de ${min} à ${max} est attendu`,
  );

export const wholeNumber = (min: number, max: number) => numberCell(min, max, Number.isInteger);
export const decimalNumber = (min: number, max: number) => numberCell(min, max, Number.isFinite);

/** `07:30`, however it is typed. */
export const clock = cell(
  (text) => {
    const [, hour, minute = '00'] = CLOCK.exec(text) ?? [];
    if (!hour || Number(hour) > LAST_HOUR || Number(minute) > LAST_MINUTE) return null;
    return `${hour.padStart(2, '0')}:${minute}`;
  },
  (text) => `« ${text} » n'est pas une heure (07:30 par exemple)`,
);

export const day = cell(
  parseDay,
  (text) => `« ${text} » n'est pas une date (15/09/2026 ou 2026-09-15)`,
);

export const schoolYear = cell(
  (text) => {
    const [, first, second] = SCHOOL_YEAR.exec(text) ?? [];
    return Number(second) === Number(first) + 1 ? `${first}-${second}` : null;
  },
  (text) => `« ${text} » n'est pas une année scolaire (2026-2027)`,
);

export const emailAddress = cell(
  (text) => {
    const address = text.toLowerCase();
    return z.string().email().safeParse(address).success ? address : null;
  },
  (text) => `« ${text} » n'est pas une adresse e-mail`,
);
