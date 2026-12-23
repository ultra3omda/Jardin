import { Text, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import type { AllergySource, AllergyWarning, DeclaredAllergy, Meal } from '@/lib/api/canteen';
import { MEAL_REGIME_LABELS } from '@/lib/api/meal-plans';

const WRITTEN_AS: Record<AllergySource, { label: string; place: string }> = {
  MEAL_PLAN: { label: 'Allergie', place: 'fiche régime' },
  HEALTH_RECORD: { label: 'Allergie', place: 'dossier médical' },
  DIETARY_RESTRICTIONS: { label: 'Restriction', place: 'dossier médical' },
};

function saysTheSame(one: DeclaredAllergy, other: DeclaredAllergy): boolean {
  return (
    WRITTEN_AS[one.source].label === WRITTEN_AS[other.source].label &&
    one.text.localeCompare(other.text, 'fr', { sensitivity: 'base' }) === 0
  );
}

/** Each allergy once, with every place where it was written. */
function gather(allergies: DeclaredAllergy[]) {
  return allergies
    .filter((allergy, i) => allergies.findIndex((other) => saysTheSame(other, allergy)) === i)
    .map((allergy) => ({
      label: WRITTEN_AS[allergy.source].label,
      text: allergy.text,
      places: allergies
        .filter((other) => saysTheSame(other, allergy))
        .map(({ source }) => WRITTEN_AS[source].place)
        .join(', '),
    }));
}

/** What the kitchen must know of the child who eats this meal. */
export function PupilDiet({ meal }: { meal: Meal }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={{ fontSize: 13, color: colors.ink[700] }}>
        {MEAL_REGIME_LABELS[meal.regime]}
        {meal.dietNotes ? ` : ${meal.dietNotes}` : ''}
      </Text>
      {gather(meal.allergies).map(({ label, text, places }) => (
        <Text key={label + text} style={{ fontSize: 13, color: colors.ink[700] }}>
          <Text style={{ fontWeight: '700' }}>{label} :</Text> {text} ({places})
        </Text>
      ))}
    </View>
  );
}

/** "Couscous royal (amandes), Gâteau aux noix": what a dish contains when its name does not say it. */
export function dishesToCheck(warnings: AllergyWarning[]): string {
  return warnings
    .map(({ dish, contains }) => (contains === dish ? dish : `${dish} (${contains})`))
    .join(', ');
}

/** The dishes of the day the child may be allergic to; nothing once the meal is cancelled. */
export function DishesToCheck({ meal }: { meal: Meal }) {
  if (meal.status === 'CANCELLED' || meal.warnings.length === 0) return null;
  return (
    <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ambre[700] }}>
      À vérifier : {dishesToCheck(meal.warnings)}
    </Text>
  );
}
