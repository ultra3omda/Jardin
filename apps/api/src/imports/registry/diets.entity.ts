import { createId } from '@paralleldrive/cuid2';
import { MealRegime, type Prisma, UserRole } from '@prisma/client';
import { z } from 'zod';

import { saysNothing } from '../../canteen/allergens';
import { foldName } from '../../classes/class-lookup';
import { changedFields } from '../../student-health/shared/entry-trace';
import type { ImportContext } from '../import-types';
import { oneOf, words, yesOrNo } from '../read-cells';
import { pupilsByName } from './pupil-names';
import { earlierLines, recordsEntity, type Verdict } from './records-entity';

const MAX_ALLERGIES = 2000;

/** Words that say, beyond doubt, that a pupil has no allergy: « aucune », « pas d'allergie »… */
const NO_ALLERGY = /^(aucun|neant|pas|sans|لا)/;
/** A dash or a zero, which people type where there is nothing to write. */
const NOTHING_WRITTEN = /^[^\p{L}1-9]*$/u;

const dietRow = z.object({
  student: words(160),
  regime: oneOf(
    {
      [MealRegime.STANDARD]: ['normal'],
      [MealRegime.VEGETARIAN]: ['végétarien', 'végétarienne'],
      [MealRegime.HALAL]: [],
      [MealRegime.NO_PORK]: ['sans porc'],
      [MealRegime.OTHER]: ['autre'],
    },
    'Standard, Végétarien, Halal, Sans porc ou Autre',
  ),
  allergies: words(MAX_ALLERGIES).optional(),
  active: yesOrNo.optional(),
});
type DietRow = z.infer<typeof dietRow>;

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
  label: 'Cantine (régimes et allergies)',
  roles: [UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN, UserRole.STAFF],
  columns: [
    {
      key: 'student',
      label: 'Élève',
      required: true,
      example: 'Lina Ben Ali',
      hint: 'Prénom puis nom d’un élève déjà inscrit',
    },
    {
      key: 'regime',
      label: 'Régime',
      required: true,
      example: 'Standard',
      hint: 'Standard, Végétarien, Halal, Sans porc ou Autre',
    },
    {
      key: 'allergies',
      label: 'Allergies',
      required: false,
      example: 'Arachides, lactose',
      hint: 'Vide : ce qui est déjà noté reste. « aucune » l’efface.',
    },
    {
      key: 'active',
      label: 'Actif',
      required: false,
      example: 'oui',
      hint: 'oui ou non. Vide : rien ne change (oui pour un nouveau régime).',
    },
  ],
  rowSchema: dietRow,
  async judge(_rows, context) {
    const { tenantId, db } = context;
    const findPupil = await pupilsByName(context);
    const diets = await db.mealPlan.findMany({ where: { tenantId }, select: DIET_SELECT });
    const dietOf = new Map(diets.map((diet) => [diet.studentId, diet]));
    const earlierLine = earlierLines();

    return ({ row, data }) => {
      const pupil = findPupil(data.student);
      if ('error' in pupil) return pupil;
      const earlier = earlierLine(pupil.id, row);
      if (earlier) {
        return { error: `Élève : déjà à la ligne ${earlier}. Gardez une seule ligne par élève.` };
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
  { tenantId, db }: ImportContext,
): Verdict {
  const allergies = readAllergies(typed) ?? null;
  const content = { regime, allergies, active, notes: null };
  const forgotten = erasesAllergies(typed) ? null : removed?.allergies;
  return {
    notice:
      forgotten && forgotten !== allergies
        ? `Allergies : le régime supprimé de cet élève notait « ${forgotten} ». Écrivez-le dans le fichier si c'est encore vrai.`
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
  { db }: ImportContext,
): Verdict {
  const { id, studentId } = diet;
  const changes = { regime, active, allergies: readAllergies(typed) };
  const fields = changedFields(diet, changes);
  return {
    notice: aboutAllergies(diet.allergies, typed),
    write:
      fields.length === 0
        ? undefined
        : async () => {
            await db.mealPlan.update({ where: { id }, data: changes });
            return { id, studentId, fields };
          },
  };
}

/** `null` erases what is stored, `undefined` leaves it: only a plain « aucune » erases. */
function readAllergies(typed: string | undefined): string | null | undefined {
  if (!typed) return undefined;
  if (!NOTHING_WRITTEN.test(typed) && !saysNothing(typed)) return typed;
  return erasesAllergies(typed) ? null : undefined;
}

const erasesAllergies = (typed: string | undefined): boolean =>
  typed !== undefined && saysNothing(typed) && NO_ALLERGY.test(foldName(typed));

/** An allergy that is lost or changed must be seen before the import, not after. */
function aboutAllergies(stored: string | null, typed: string | undefined): string | undefined {
  const wanted = readAllergies(typed);
  if (!typed || wanted === stored) return undefined;
  if (!stored) return wanted ? `Allergies : « ${wanted} » sera ajouté.` : undefined;
  if (wanted === null) return `Allergies : « ${stored} » sera effacé.`;
  return wanted
    ? `Allergies : « ${stored} » devient « ${wanted} ».`
    : `Allergies : « ${stored} » reste noté. Pour l'effacer, écrivez « aucune » au lieu de « ${typed} ».`;
}
