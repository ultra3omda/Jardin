import { z } from 'zod';

import type { Homework, HomeworkInput } from '@/lib/api/homework';

const TITLE_MAX = 200;
const INSTRUCTIONS_MAX = 5000;

/** The subject and the file are the only fields that may stay empty. */
export const homeworkSchema = z.object({
  classId: z.string().min(1, 'Classe requise'),
  subjectId: z.string(),
  title: z.string().trim().min(1, 'Titre requis').max(TITLE_MAX, `${TITLE_MAX} caractères au plus`),
  instructions: z
    .string()
    .trim()
    .min(1, 'Consigne requise')
    .max(INSTRUCTIONS_MAX, `${INSTRUCTIONS_MAX} caractères au plus`),
  dueDate: z.string().min(1, 'Échéance requise'),
  attachmentUrl: z.string(),
});
export type HomeworkValues = z.infer<typeof homeworkSchema>;

/** The fields of the form for a homework. */
export function homeworkValues(homework: Homework): HomeworkValues {
  return {
    classId: homework.classId,
    subjectId: homework.subjectId ?? '',
    title: homework.title,
    instructions: homework.instructions,
    dueDate: homework.dueDate.slice(0, 10),
    attachmentUrl: homework.attachmentUrl ?? '',
  };
}

/** A homework still to be given: what is empty is left out. */
export function homeworkInput({
  subjectId,
  attachmentUrl,
  ...required
}: HomeworkValues): HomeworkInput {
  return {
    ...required,
    subjectId: subjectId || undefined,
    attachmentUrl: attachmentUrl || undefined,
  };
}

/** Only what differs, so that what a colleague corrected meanwhile is left alone. */
export function homeworkChanges(
  homework: Homework,
  values: HomeworkValues,
): Partial<HomeworkInput> {
  const stored = homeworkValues(homework);
  const changed = (Object.keys(stored) as (keyof HomeworkValues)[]).filter(
    (field) => values[field] !== stored[field],
  );
  return Object.fromEntries(changed.map((field) => [field, values[field] || null]));
}
