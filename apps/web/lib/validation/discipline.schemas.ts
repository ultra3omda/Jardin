import { z } from 'zod';

import type { DisciplineIncident, IncidentInput } from '@/lib/api/discipline';
import { changedFields } from './changed-fields';

export const SEVERITIES = ['MINOR', 'MAJOR', 'SUSPENSION'] as const;

const DESCRIPTION_MAX = 5000;
const SANCTION_MAX = 500;

/** The sanction is the only field that may stay empty. */
export const disciplineSchema = z.object({
  studentId: z.string().min(1, 'Élève requis'),
  type: z.enum(SEVERITIES),
  occurredAt: z.string().min(1, 'Date requise'),
  description: z
    .string()
    .trim()
    .min(1, 'Description requise')
    .max(DESCRIPTION_MAX, `${DESCRIPTION_MAX} caractères au plus`),
  sanction: z.string().trim().max(SANCTION_MAX, `${SANCTION_MAX} caractères au plus`),
});
export type DisciplineValues = z.infer<typeof disciplineSchema>;

/** The fields of the form for an incident. */
export function disciplineValues(incident: DisciplineIncident): DisciplineValues {
  const { studentId, type, occurredAt, description, sanction } = incident;
  // The day comes with a midnight that a date field cannot show.
  const day = occurredAt.slice(0, 10);
  return { studentId, type, occurredAt: day, description, sanction: sanction ?? '' };
}

/** An incident still to be reported: a sanction not decided yet is left out. */
export function disciplineInput({ sanction, ...required }: DisciplineValues): IncidentInput {
  return { ...required, sanction: sanction || undefined };
}

export function disciplineChanges(
  incident: DisciplineIncident,
  values: DisciplineValues,
): Partial<IncidentInput> {
  const changed = changedFields(disciplineValues(incident), values);
  return Object.fromEntries(changed.map((field) => [field, values[field] || null]));
}
