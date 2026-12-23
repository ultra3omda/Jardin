import { z } from 'zod';

import type { Observation, ObservationWords } from '@/lib/api/observations';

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
  title: z.string().trim().min(1, 'Titre requis').max(TITLE_MAX, `${TITLE_MAX} caractères au plus`),
  content: z
    .string()
    .trim()
    .min(1, 'Texte requis')
    .max(CONTENT_MAX, `${CONTENT_MAX} caractères au plus`),
  visibleToParent: z.boolean(),
});
export type ObservationValues = z.infer<typeof observationSchema>;

export const newObservationSchema = observationSchema
  .extend({
    isGroup: z.boolean(),
    studentId: z.string(),
    classId: z.string(),
    studentIds: z.array(z.string()),
    observedAt: z.string().min(1, 'Date requise'),
    media: z.array(z.object({ kind: z.enum(['PHOTO', 'VIDEO']), url: z.string() })),
  })
  .superRefine(({ isGroup, studentId, classId, studentIds }, ctx) => {
    const isMissing = (field: string, message: string) =>
      ctx.addIssue({ code: 'custom', path: [field], message });
    if (!isGroup && !studentId) isMissing('studentId', 'Élève requis');
    if (isGroup && !classId) isMissing('classId', 'Classe requise');
    if (isGroup && classId && studentIds.length === 0) {
      isMissing('studentIds', 'Cochez au moins un élève');
    }
  });
export type NewObservationValues = z.infer<typeof newObservationSchema>;

/** Only what differs, so that what someone else corrected meanwhile is left alone. */
export function observationChanges(
  observation: Observation,
  values: ObservationValues,
): Partial<ObservationWords> {
  const fields = Object.keys(values) as (keyof ObservationValues)[];
  const changed = fields.filter((field) => values[field] !== observation[field]);
  return Object.fromEntries(changed.map((field) => [field, values[field]]));
}
