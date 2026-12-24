import { STUDENT_IMPORT_RELATIONS } from '@ecole-saas/shared';
import { RelationType, Sex } from '@prisma/client';
import { z } from 'zod';

import { foldName } from '../../classes/class-lookup';
import type { ImportCells } from './import-columns';

const ISO_DAY = /^(\d{4})-(\d{1,2})-(\d{1,2})$/;
const FRENCH_DAY = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/;
const SCHOOL_YEAR = /^(\d{4})[-/](\d{4})$/;

/** Nurseries and primary schools: older than this, the year was mistyped. */
const MAX_AGE_YEARS = 20;
const MAX_SIBLINGS = 20;

/** What each of these words stands for, whatever the case and the accents. */
function meanings<T extends string>(words: Record<T, readonly string[]>): Map<string, T> {
  const entries = Object.entries(words) as [T, readonly string[]][];
  return new Map(entries.flatMap(([value, said]) => said.map((word) => [foldName(word), value])));
}

const SEXES = meanings<Sex>({
  M: ['M', 'Masculin', 'Garçon', 'G', 'H', 'Male', 'Boy', 'Masculino', 'Niño', 'ذكر', 'ولد'],
  F: ['F', 'Féminin', 'Fille', 'Female', 'Girl', 'Femenino', 'Niña', 'أنثى', 'بنت'],
});

/** The words of the model in every language, and the other ones people type. */
const inEveryLanguage = (relation: RelationType) =>
  Object.values(STUDENT_IMPORT_RELATIONS).map((words) => words[relation]);

const RELATIONS = meanings<RelationType>({
  FATHER: [...inEveryLanguage('FATHER'), 'Papa', 'أب'],
  MOTHER: [...inEveryLanguage('MOTHER'), 'Maman', 'أم'],
  LEGAL_GUARDIAN: [
    ...inEveryLanguage('LEGAL_GUARDIAN'),
    ...['Tuteur', 'Tutrice', 'Tutrice légale', 'Guardian', 'Tutor', 'Tutora', 'Tutora legal'],
    ...['الوصيّ', 'وصيّ'],
  ],
  OTHER: [...inEveryLanguage('OTHER'), 'Otra'],
});

/** `2018-09-15` or `15/09/2018`; `null` for anything else and for the days that do not exist. */
export function parseDay(text: string): Date | null {
  const iso = ISO_DAY.exec(text);
  const french = FRENCH_DAY.exec(text);
  const [year, month, day] = iso
    ? [iso[1], iso[2], iso[3]].map(Number)
    : [french?.[3], french?.[2], french?.[1]].map(Number);
  if (!year || !month || !day) return null;

  const date = new Date(Date.UTC(year, month - 1, day));
  const exists = date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return exists ? date : null;
}

function isPlausibleBirth(date: Date, today = new Date()): boolean {
  const oldest = new Date(today);
  oldest.setUTCFullYear(oldest.getUTCFullYear() - MAX_AGE_YEARS);
  return date <= today && date >= oldest;
}

/** A cell read by `read`, which gives nothing for what it does not recognise. */
function cell<T>(
  read: (text: string) => T | null | undefined,
  explain: (text: string) => string,
): z.ZodType<T, z.ZodTypeDef, string> {
  return z.string().transform((text, context) => {
    const value = read(text);
    if (value !== null && value !== undefined) return value;
    context.addIssue({ code: z.ZodIssueCode.custom, message: explain(text), fatal: true });
    return z.NEVER;
  });
}

const required = (label: string, max: number) =>
  z.string().min(1, `${label} : à remplir`).max(max, `${label} : ${max} caractères au plus`);

const optionalCode = (label: string, example: string, normalise: (text: string) => string) =>
  z
    .string()
    .transform(normalise)
    .refine((code) => /^([a-z]{2})?$/i.test(code), {
      message: `${label} : un code de deux lettres est attendu, ${example} par exemple`,
    })
    .transform((code) => code || null);

const upperCase = (text: string) => text.toUpperCase();
const lowerCase = (text: string) => text.toLowerCase();

const birthDate = cell(
  (text) => {
    const date = parseDay(text);
    return date && isPlausibleBirth(date) ? date : null;
  },
  (text) => {
    if (!text) return 'Date de naissance : à remplir';
    return parseDay(text)
      ? `Date de naissance : vérifiez l'année (${text})`
      : `Date de naissance : « ${text} » n'est pas une date (15/09/2018 ou 2018-09-15)`;
  },
);

const schoolYear = cell(
  (text) => {
    if (!text) return '';
    const years = SCHOOL_YEAR.exec(text);
    const isValid = years && Number(years[2]) === Number(years[1]) + 1;
    return isValid ? `${years[1]}-${years[2]}` : null;
  },
  (text) => `Année scolaire : « ${text} » n'est pas une année scolaire (2026-2027)`,
);

const rowSchema = z.object({
  firstName: required('Prénom', 100),
  lastName: required('Nom', 100),
  dateOfBirth: birthDate,
  sex: cell(
    (text) => SEXES.get(foldName(text)),
    (text) => (text ? `Sexe : « ${text} » n'est ni M ni F` : 'Sexe : à remplir'),
  ),
  classroom: required('Classe', 50),
  parentEmail: z
    .string()
    .min(1, 'Email parent : à remplir')
    .transform(lowerCase)
    .refine((email) => !email || z.string().email().safeParse(email).success, {
      message: "Email parent : ce n'est pas une adresse e-mail",
    }),
  relationType: cell(
    (text) => (text ? RELATIONS.get(foldName(text)) : RelationType.OTHER),
    (text) => `Lien parent : « ${text} » n'est ni père, ni mère, ni tuteur, ni autre`,
  ),
  schoolYear,
  nationality: optionalCode('Nationalité', 'TN', upperCase),
  city: z
    .string()
    .max(100, 'Ville : 100 caractères au plus')
    .transform((text) => text || null),
  country: optionalCode('Pays', 'TN', upperCase),
  motherTongue: optionalCode('Langue maternelle', 'ar', lowerCase),
  siblingsCount: cell(
    (text) => {
      const count = Number(text || 0);
      return Number.isInteger(count) && count >= 0 && count <= MAX_SIBLINGS ? count : null;
    },
    () => `Frères et sœurs : un nombre de 0 à ${MAX_SIBLINGS} est attendu`,
  ),
});

/** A pupil as described by a line. `schoolYear` is empty when the file does not say. */
export type PupilRow = z.output<typeof rowSchema>;

export type ReadRow = { pupil: PupilRow } | { problems: string[] };

/** One line of the file, or everything that is wrong with it at once. */
export function readRow(cells: ImportCells): ReadRow {
  const parsed = rowSchema.safeParse(cells);
  return parsed.success
    ? { pupil: parsed.data }
    : { problems: parsed.error.issues.map(({ message }) => message) };
}
