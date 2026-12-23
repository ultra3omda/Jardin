import { z } from 'zod';

/** The limits of the API, so that a refusal is known before sending. */
const MAX_TITLE_LENGTH = 120;
const MIN_SCALE = 0.01;
const MAX_SCALE = 1000;

export const evaluationDetailsSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Donnez un titre à l'évaluation.")
    .max(MAX_TITLE_LENGTH, `Le titre est limité à ${MAX_TITLE_LENGTH} caractères.`),
  date: z.string().min(1, 'Choisissez une date.'),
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
