import { localDateTimeToIso } from '@ecole-saas/shared';
import { z } from 'zod';

import type { Activity, CreateActivityInput } from '@/lib/api/activities';
import { localDateTimeIn } from '@/lib/api/classroom';

export const CATEGORIES = ['ART', 'MUSIC', 'SPORT', 'OUTING', 'OTHER'] as const;

/** An empty field means that nothing is known about it: only the name is needed. */
export const activitySchema = z.object({
  name: z.string().trim().min(1, 'Nom requis').max(160, '160 caractères au plus'),
  description: z.string().trim().max(2000, '2000 caractères au plus'),
  category: z.enum(CATEGORIES),
  scheduledAt: z.string(),
  durationMin: z.union([
    z.literal(''),
    z.coerce
      .number()
      .int('Un nombre entier de minutes')
      .min(1, 'Une minute au moins')
      .max(1440, 'Une journée au plus (1440 minutes)'),
  ]),
  location: z.string().trim().max(160, '160 caractères au plus'),
  responsibleUserId: z.string(),
  classId: z.string(),
});
export type ActivityValues = z.infer<typeof activitySchema>;

/** The fields of the form for an activity, or for one still to be written. */
export function activityValues(activity: Activity | undefined, timeZone: string): ActivityValues {
  return {
    name: activity?.name ?? '',
    description: activity?.description ?? '',
    category: activity?.category ?? 'OTHER',
    scheduledAt: activity?.scheduledAt ? localDateTimeIn(timeZone, activity.scheduledAt) : '',
    durationMin: activity?.durationMin ?? '',
    location: activity?.location ?? '',
    responsibleUserId: activity?.responsibleUserId ?? '',
    classId: activity?.classId ?? '',
  };
}

/** What the form says, `null` for a field left empty. Its time is the one of a clock at the school. */
export function activityInput(
  { name, category, scheduledAt, ...rest }: ActivityValues,
  timeZone: string,
): Required<CreateActivityInput> {
  return {
    name,
    category,
    scheduledAt: scheduledAt ? localDateTimeToIso(scheduledAt, timeZone) : null,
    description: rest.description || null,
    durationMin: rest.durationMin || null,
    location: rest.location || null,
    responsibleUserId: rest.responsibleUserId || null,
    classId: rest.classId || null,
  };
}
