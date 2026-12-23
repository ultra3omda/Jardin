import { schoolYearOf } from '@ecole-saas/shared';
import { z } from 'zod';

/** The limits of the API, so that a refusal is known before sending. */
const MAX_TITLE_LENGTH = 120;
const MIN_SCALE = 0.01;
const MAX_SCALE = 1000;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A whole day: a date field also accepts a year of five digits. */
const day = (missing: string) => z.string().regex(ISO_DAY, missing);

/** The school year of a day, once it was typed whole. */
export function schoolYearOfDay(typed: string): string | undefined {
  return ISO_DAY.test(typed) ? schoolYearOf(typed) : undefined;
}

export const evaluationDetailsSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Donnez un titre à l'évaluation.")
    .max(MAX_TITLE_LENGTH, `Le titre est limité à ${MAX_TITLE_LENGTH} caractères.`),
  date: day('Choisissez une date.'),
  maxScore: z
    .number({ invalid_type_error: 'Indiquez le barème.' })
    .min(MIN_SCALE, 'Le barème doit être supérieur à 0.')
    .max(MAX_SCALE, `Le barème est limité à ${MAX_SCALE}.`),
});
export type EvaluationDetailsValues = z.infer<typeof evaluationDetailsSchema>;

export const newEvaluationSchema = evaluationDetailsSchema.extend({
  classId: z.string().min(1, 'Choisissez une classe.'),
  subjectId: z.string().min(1, 'Choisissez une matière.'),
  gradePeriodId: z.string().min(1, 'Choisissez une période.'),
});
export type NewEvaluationValues = z.infer<typeof newEvaluationSchema>;

const MAX_SUBJECT_NAME_LENGTH = 80;
/** An emoji can be several characters long. */
const MAX_EMOJI_LENGTH = 8;
const COEFFICIENT_RANGE = 'Le coefficient va de 1 à 10.';
const MAX_LEVELS = 30;
const MAX_LEVEL_LENGTH = 30;

/** The levels typed one after the other: "CP, CE1", with a French or an Arabic comma. */
export function levelsOf(typed: string): string[] {
  const levels = typed.split(/[,،]/).map((level) => level.trim());
  return [...new Set(levels.filter(Boolean))];
}

export const subjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Donnez un nom à la matière.')
    .max(MAX_SUBJECT_NAME_LENGTH, `Le nom est limité à ${MAX_SUBJECT_NAME_LENGTH} caractères.`),
  emoji: z.string().trim().max(MAX_EMOJI_LENGTH, 'Un seul emoji suffit.'),
  coefficient: z
    .number({ invalid_type_error: 'Indiquez le coefficient.' })
    .min(1, COEFFICIENT_RANGE)
    .max(10, COEFFICIENT_RANGE),
  levels: z
    .string()
    .refine(
      (typed) => levelsOf(typed).every((level) => level.length <= MAX_LEVEL_LENGTH),
      'Séparez les niveaux par des virgules.',
    )
    .refine(
      (typed) => levelsOf(typed).length <= MAX_LEVELS,
      `Une matière est limitée à ${MAX_LEVELS} niveaux.`,
    ),
});
export type SubjectValues = z.infer<typeof subjectSchema>;

const MAX_TERM_NAME_LENGTH = 40;

const newTermSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Donnez un nom à la période.')
      .max(MAX_TERM_NAME_LENGTH, `Le nom est limité à ${MAX_TERM_NAME_LENGTH} caractères.`),
    startDate: day('Choisissez la date de début.'),
    endDate: day('Choisissez la date de fin.'),
  })
  .refine(({ startDate, endDate }) => !startDate || !endDate || startDate < endDate, {
    path: ['endDate'],
    message: 'La date de fin doit être après la date de début.',
  });
export type TermValues = z.infer<typeof newTermSchema>;

/**
 * A term that exists stays in its school year: moved to the next one to be used
 * again, it would take the marks of the classes of its own year along.
 */
export function termSchema(existing?: { schoolYear: string; startDate: string }) {
  if (!existing) return newTermSchema;
  const { schoolYear, startDate: initial } = existing;
  return newTermSchema.refine(
    ({ startDate }) =>
      startDate === initial || [undefined, schoolYear].includes(schoolYearOfDay(startDate)),
    {
      path: ['startDate'],
      message: `Cette date n'est pas dans l'année ${schoolYear} : créez plutôt une nouvelle période.`,
    },
  );
}
