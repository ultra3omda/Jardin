import { TriangleAlert } from 'lucide-react';

import { REGIME_LABELS } from '@/lib/api/canteen';
import type {
  AllergySource,
  AllergyWarning,
  DeclaredAllergy,
  Meal,
} from '@/lib/api/canteen-reservation';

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

/** "Couscous royal (amandes), Gâteau aux noix": a dish, then what it contains when its name does not say it. */
export function dishesToCheck(warnings: AllergyWarning[]): string {
  return warnings
    .map(({ dish, contains }) => (contains === dish ? dish : `${dish} (${contains})`))
    .join(', ');
}

/** What the kitchen must know of the child who eats this meal. */
export function PupilDiet({ meal }: { meal: Meal }) {
  const isServed = meal.status !== 'CANCELLED';
  return (
    <div className="space-y-1 text-sm">
      <p>
        {REGIME_LABELS[meal.regime]}
        {meal.dietNotes && <span className="text-muted-foreground"> : {meal.dietNotes}</span>}
      </p>
      {gather(meal.allergies).map(({ label, text, places }) => (
        <p key={label + text}>
          <strong className="font-semibold">{label} :</strong> {text}{' '}
          <span className="text-xs text-muted-foreground">({places})</span>
        </p>
      ))}
      {isServed && meal.warnings.length > 0 && (
        <p className="flex items-start gap-1.5 font-medium text-destructive">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />À vérifier&nbsp;:{' '}
          {dishesToCheck(meal.warnings)}
        </p>
      )}
    </div>
  );
}
