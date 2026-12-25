import { MealRegime, type Prisma } from '@prisma/client';

import { saysNothing } from './allergens';
import type { DeclaredAllergyDto, PupilDietDto } from './dto/reservation.dto';

/** What the kitchen reads of a pupil: nothing else of their health record. */
export const kitchenView = (tenantId: string) =>
  ({
    firstName: true,
    lastName: true,
    classroom: true,
    class: { select: { name: true } },
    mealPlans: {
      where: { tenantId, deletedAt: null },
      select: { regime: true, allergies: true, active: true, notes: true },
    },
    healthRecords: {
      where: { tenantId, deletedAt: null },
      select: { allergies: true, dietaryRestrictions: true },
    },
  }) satisfies Prisma.StudentSelect;

export type KitchenPupil = Prisma.StudentGetPayload<{ select: ReturnType<typeof kitchenView> }>;

/**
 * The diet in force and every allergy written about the pupil, whoever wrote it.
 * Suspending a diet does not hide the allergy written with it: it takes an
 * emptied field for the kitchen to stop reading it.
 */
export function dietOf({ mealPlans, healthRecords }: KitchenPupil): PupilDietDto {
  const [plan] = mealPlans;
  const [record] = healthRecords;
  const followed = plan?.active ? plan : undefined;
  const written: Array<[DeclaredAllergyDto['source'], string | null | undefined]> = [
    ['MEAL_PLAN', plan?.allergies],
    ['HEALTH_RECORD', record?.allergies],
    ['DIETARY_RESTRICTIONS', record?.dietaryRestrictions],
  ];
  return {
    regime: followed?.regime ?? MealRegime.STANDARD,
    dietNotes: followed?.notes?.trim() || null,
    allergies: written.flatMap(([source, text]) =>
      text && !saysNothing(text) ? [{ source, text: text.trim() }] : [],
    ),
  };
}
