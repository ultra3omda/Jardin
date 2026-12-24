import { schoolYearOf } from '@ecole-saas/shared';
import { z } from 'zod';

import { say } from './say';

/** The limits of the API, so that a refusal is known before sending. */
const MAX_TITLE_LENGTH = 120;
const MAX_SCALE = 1000;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** A whole day: a date field also accepts a year of five digits. */
const day = z.string().refine((typed) => ISO_DAY.test(typed), say('day'));

/** The school year of a day, once it was typed whole. */
export function schoolYearOfDay(typed: string): string | undefined {
  return ISO_DAY.test(typed) ? schoolYearOf(typed) : undefined;
}

export const evaluationDetailsSchema = z.object({
  title: z.string().trim().min(1).max(MAX_TITLE_LENGTH),
  date: day,
  maxScore: z.number().gt(0).max(MAX_SCALE),
});
export type EvaluationDetailsValues = z.infer<typeof evaluationDetailsSchema>;

export const newEvaluationSchema = evaluationDetailsSchema.extend({
  classId: z.string().min(1),
  subjectId: z.string().min(1),
  gradePeriodId: z.string().min(1),
});
export type NewEvaluationValues = z.infer<typeof newEvaluationSchema>;

const MAX_SUBJECT_NAME_LENGTH = 80;
/** An emoji can be several characters long. */
const MAX_EMOJI_LENGTH = 8;
const MAX_COEFFICIENT = 10;
const MAX_LEVELS = 30;
const MAX_LEVEL_LENGTH = 30;

/** The levels typed one after the other: "CP, CE1", with a French or an Arabic comma. */
export function levelsOf(typed: string): string[] {
  const levels = typed.split(/[,،]/).map((level) => level.trim());
  return [...new Set(levels.filter(Boolean))];
}

function areLevels(typed: string): boolean {
  const levels = levelsOf(typed);
  return levels.length <= MAX_LEVELS && levels.every(({ length }) => length <= MAX_LEVEL_LENGTH);
}

export const subjectSchema = z.object({
  name: z.string().trim().min(1).max(MAX_SUBJECT_NAME_LENGTH),
  emoji: z
    .string()
    .trim()
    .refine(({ length }) => length <= MAX_EMOJI_LENGTH, say('oneEmoji')),
  coefficient: z.number().min(1).max(MAX_COEFFICIENT),
  levels: z.string().refine(areLevels, say('commas', { max: MAX_LEVELS })),
});
export type SubjectValues = z.infer<typeof subjectSchema>;

const MAX_TERM_NAME_LENGTH = 40;

const newTermSchema = z
  .object({
    name: z.string().trim().min(1).max(MAX_TERM_NAME_LENGTH),
    startDate: day,
    endDate: day,
  })
  .refine(({ startDate, endDate }) => !startDate || !endDate || startDate < endDate, {
    path: ['endDate'],
    ...say('endBeforeStart'),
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
    { path: ['startDate'], ...say('otherYear', { year: schoolYear }) },
  );
}
