import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import type { AllergySource, AllergyWarning, DeclaredAllergy, Meal } from '@/lib/api/canteen';
import { listOf } from '@/lib/i18n/punctuation';

/** What the school wrote there: a restriction is not read as an allergy. */
const WRITTEN_AS: Record<AllergySource, 'allergy' | 'restriction'> = {
  MEAL_PLAN: 'allergy',
  HEALTH_RECORD: 'allergy',
  DIETARY_RESTRICTIONS: 'restriction',
};

function saysTheSame(one: DeclaredAllergy, other: DeclaredAllergy): boolean {
  return (
    WRITTEN_AS[one.source] === WRITTEN_AS[other.source] &&
    one.text.localeCompare(other.text, 'fr', { sensitivity: 'base' }) === 0
  );
}

/** Each allergy once, with every place where it was written. */
function gather(allergies: DeclaredAllergy[]) {
  return allergies
    .filter((allergy, i) => allergies.findIndex((other) => saysTheSame(other, allergy)) === i)
    .map((allergy) => ({
      kind: WRITTEN_AS[allergy.source],
      text: allergy.text,
      sources: allergies.filter((other) => saysTheSame(other, allergy)).map(({ source }) => source),
    }));
}

/** What the kitchen must know of the child who eats this meal. */
export function PupilDiet({ meal }: { meal: Meal }) {
  const { t } = useTranslation();
  const regime = t(`canteen.regimes.${meal.regime}`);
  return (
    <View style={{ gap: 2 }}>
      <Text style={{ fontSize: 13, color: colors.ink[700] }}>
        {meal.dietNotes ? t('common.labelled', { label: regime, value: meal.dietNotes }) : regime}
      </Text>
      {gather(meal.allergies).map(({ kind, text, sources }) => (
        <Text key={kind + text} style={{ fontSize: 13, color: colors.ink[700] }}>
          <Text style={{ fontWeight: '700' }}>
            {t('common.colon', { label: t(`canteen.${kind}`) })}
          </Text>{' '}
          {text} ({listOf(sources.map((source) => t(`canteen.places.${source}`)))})
        </Text>
      ))}
    </View>
  );
}

/**
 * "Couscous royal (amandes), Gâteau aux noix": what a dish contains when its name does not say
 * it. Once, even when it goes against an allergy and a restriction.
 */
export function dishesToCheck(warnings: AllergyWarning[]): string {
  const dishes = warnings.map(({ dish, contains }) =>
    contains === dish ? dish : `${dish} (${contains})`,
  );
  return listOf([...new Set(dishes)]);
}

/** The dishes of the day the child may be allergic to; nothing once the meal is cancelled. */
export function DishesToCheck({ meal }: { meal: Meal }) {
  const { t } = useTranslation();
  if (meal.status === 'CANCELLED' || meal.warnings.length === 0) return null;
  return (
    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ambre[700] }}>
      {t('canteen.toCheck', { dishes: dishesToCheck(meal.warnings) })}
    </Text>
  );
}
