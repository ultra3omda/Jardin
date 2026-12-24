import { changedFields } from '@ecole-saas/shared';
import { z } from 'zod';

import type { Observation, ObservationWords } from '@/lib/api/observations';
import { say, type FieldSentence } from './say';

export const OBSERVATION_CATEGORIES = [
  'LANGAGE',
  'MOTRICITE',
  'SOCIAL',
  'AUTONOMIE',
  'COGNITIF',
  'ARTISTIQUE',
  'AUTRE',
] as const;

export const MAX_OBSERVATION_MEDIA = 10;
const TITLE_MAX = 160;
const CONTENT_MAX = 5000;

export const observationSchema = z.object({
  category: z.enum(OBSERVATION_CATEGORIES),
  title: z.string().trim().min(1).max(TITLE_MAX),
  content: z.string().trim().min(1).max(CONTENT_MAX),
  visibleToParent: z.boolean(),
});
export type ObservationValues = z.infer<typeof observationSchema>;

export const newObservationSchema = observationSchema
  .extend({
    isGroup: z.boolean(),
    studentId: z.string(),
    classId: z.string(),
    studentIds: z.array(z.string()),
    observedAt: z.string().min(1),
    media: z.array(z.object({ kind: z.enum(['PHOTO', 'VIDEO']), url: z.string() })),
  })
  .superRefine(({ isGroup, studentId, classId, studentIds }, ctx) => {
    const refuse = (field: string, sentence: FieldSentence) =>
      ctx.addIssue({ code: 'custom', path: [field], ...say(sentence) });
    if (!isGroup && !studentId) refuse('studentId', 'required');
    if (isGroup && !classId) refuse('classId', 'required');
    if (isGroup && classId && studentIds.length === 0) refuse('studentIds', 'chooseSome');
  });
export type NewObservationValues = z.infer<typeof newObservationSchema>;

/** The fields of the form for an observation. */
export function observationValues(observation: Observation): ObservationValues {
  const { category, title, content, visibleToParent } = observation;
  return { category, title, content, visibleToParent };
}

export function observationChanges(
  observation: Observation,
  values: ObservationValues,
): Partial<ObservationWords> {
  const changed = changedFields(observationValues(observation), values);
  return Object.fromEntries(changed.map((field) => [field, values[field]]));
}
