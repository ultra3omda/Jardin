import { localDateTimeToIso } from '@ecole-saas/shared';
import { z } from 'zod';

import type { Activity, CreateActivityInput } from '@/lib/api/activities';
import { localDateTimeIn } from '@/lib/api/classroom';

export const CATEGORIES = ['ART', 'MUSIC', 'SPORT', 'OUTING', 'OTHER'] as const;

const NAME_MAX = 160;
const DESCRIPTION_MAX = 2000;
const MINUTES_IN_A_DAY = 24 * 60;

/** An empty field means that nothing is known about it: only the name is needed. */
export const activitySchema = z.object({
  name: z.string().trim().min(1).max(NAME_MAX),
  description: z.string().trim().max(DESCRIPTION_MAX),
  category: z.enum(CATEGORIES),
  scheduledAt: z.string(),
  durationMin: z.union([z.literal(''), z.coerce.number().int().min(1).max(MINUTES_IN_A_DAY)]),
  location: z.string().trim().max(NAME_MAX),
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
