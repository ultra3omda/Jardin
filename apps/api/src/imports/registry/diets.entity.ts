import { createId } from '@paralleldrive/cuid2';
import { MealRegime, type Prisma, UserRole } from '@prisma/client';
import { z } from 'zod';

import { changedFields } from '../../student-health/shared/entry-trace';
import type { CellReader } from '../cell-reader';
import type { ImportContext } from '../import-types';
import type { ImportTexts } from '../texts';
import { pupilsByName } from './pupil-names';
import { earlierLines, recordsEntity, type Said, type Verdict } from './records-entity';
import { erasesAllergies, readAllergies } from './typed-allergies';

const MAX_ALLERGIES = 2000;

const dietRow = (read: CellReader) =>
  z.object({
    student: read.words(160),
    regime: read.oneOf(({ words }) => words.regimes, {
      [MealRegime.STANDARD]: ['normal'],
      [MealRegime.VEGETARIAN]: ['végétarienne', 'vegetariana'],
    }),
    allergies: read.words(MAX_ALLERGIES).optional(),
    active: read.yesOrNo().optional(),
  });
type DietRow = z.infer<ReturnType<typeof dietRow>>;

const DIET_SELECT = {
  id: true,
  studentId: true,
  regime: true,
  allergies: true,
  active: true,
  deletedAt: true,
} satisfies Prisma.MealPlanSelect;

type Diet = Prisma.MealPlanGetPayload<{ select: typeof DIET_SELECT }>;

export const MEAL_PLANS_ENTITY = recordsEntity<DietRow>({
  id: 'meal-plans',
  roles: [UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN, UserRole.STAFF],
  columns: [
    { key: 'student', required: true },
    { key: 'regime', required: true },
    { key: 'allergies', required: false },
    { key: 'active', required: false },
  ],
  rowSchema: dietRow,
  async judge(_rows, context) {
    const { tenantId, db, texts } = context;
    const findPupil = await pupilsByName(context);
    const diets = await db.mealPlan.findMany({ where: { tenantId }, select: DIET_SELECT });
    const dietOf = new Map(diets.map((diet) => [diet.studentId, diet]));
    const earlierLine = earlierLines();

    return ({ row, data }) => {
      const pupil = findPupil(data.student);
      if ('problem' in pupil) return { error: { column: 'student', remark: pupil.problem } };
      const earlier = earlierLine(pupil.id, row);
      if (earlier) {
        return { error: { column: 'student', remark: texts.line.onlyOne(earlier) } };
      }
      const diet = dietOf.get(pupil.id);
      if (!diet || diet.deletedAt) return newDiet(pupil.id, data, diet, context);
      return changedDiet(diet, data, context);
    };
  },
});

/** A first diet, or the return of a removed one: nothing comes back that the file does not say. */
function newDiet(
  studentId: string,
  { regime, active = true, allergies: typed }: DietRow,
  removed: Diet | undefined,
  { tenantId, db, texts }: ImportContext,
): Verdict {
  const allergies = readAllergies(typed) ?? null;
  const content = { regime, allergies, active, notes: null };
  const forgotten = erasesAllergies(typed) ? null : removed?.allergies;
  return {
    notice:
      forgotten && forgotten !== allergies
        ? { column: 'allergies', remark: texts.allergy.forgotten(forgotten) }
        : undefined,
    async write() {
      const { id } = removed
        ? await db.mealPlan.update({
            where: { id: removed.id },
            data: { ...content, createdAt: new Date(), deletedAt: null },
            select: { id: true },
          })
        : await db.mealPlan.create({
            data: { id: createId(), tenantId, studentId, ...content },
            select: { id: true },
          });
      return { id, studentId, fields: changedFields({}, content) };
    },
  };
}

function changedDiet(
  diet: Diet,
  { regime, active, allergies: typed }: DietRow,
  { db, texts }: ImportContext,
): Verdict {
  const { id, studentId } = diet;
  const changes = { regime, active, allergies: readAllergies(typed) };
  const fields = changedFields(diet, changes);
  return {
    notice: aboutAllergies(diet.allergies, typed, texts),
    write:
      fields.length === 0
        ? undefined
        : async () => {
            await db.mealPlan.update({ where: { id }, data: changes });
            return { id, studentId, fields };
          },
  };
}

/** An allergy that is lost or changed must be seen before the import, not after. */
function aboutAllergies(
  stored: string | null,
  typed: string | undefined,
  { allergy }: ImportTexts,
): Said | undefined {
  const wanted = readAllergies(typed);
  if (!typed || wanted === stored) return undefined;
  const about = (remark: string) => ({ column: 'allergies', remark });
  if (!stored) return wanted ? about(allergy.added(wanted)) : undefined;
  if (wanted === null) return about(allergy.erased(stored));
  return about(wanted ? allergy.changed(stored, wanted) : allergy.kept(stored, typed));
}
