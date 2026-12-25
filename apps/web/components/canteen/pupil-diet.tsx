'use client';

import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type {
  AllergySource,
  AllergyWarning,
  DeclaredAllergy,
  Meal,
} from '@/lib/api/canteen-reservation';
import { useFormats } from '@/lib/i18n/use-formats';

/** What was written there is an allergy, or something the child does not eat. */
const kindOf = (source: AllergySource): 'restriction' | 'allergy' =>
  source === 'DIETARY_RESTRICTIONS' ? 'restriction' : 'allergy';

function saysTheSame(one: DeclaredAllergy, other: DeclaredAllergy): boolean {
  return (
    kindOf(one.source) === kindOf(other.source) &&
    one.text.localeCompare(other.text, 'fr', { sensitivity: 'base' }) === 0
  );
}

/** Each allergy once, with every place where it was written. */
function gather(allergies: DeclaredAllergy[]) {
  return allergies
    .filter((allergy, i) => allergies.findIndex((other) => saysTheSame(other, allergy)) === i)
    .map((allergy) => ({
      kind: kindOf(allergy.source),
      text: allergy.text,
      sources: allergies.filter((other) => saysTheSame(other, allergy)).map(({ source }) => source),
    }));
}

/**
 * "Couscous royal (amandes)", "Gâteau aux noix": a dish, then what it contains when its name
 * does not say it. Once, even when it goes against an allergy and a restriction.
 */
export function dishesToCheck(warnings: AllergyWarning[]): string[] {
  const dishes = warnings.map(({ dish, contains }) =>
    contains === dish ? dish : `${dish} (${contains})`,
  );
  return [...new Set(dishes)];
}

/** What the kitchen must know of the child who eats this meal. */
export function PupilDiet({ meal }: { meal: Meal }) {
  const t = useTranslations('canteen');
  const tCommon = useTranslations('common');
  const { list } = useFormats();
  const regime = t(`regimes.${meal.regime}`);
  const isServed = meal.status !== 'CANCELLED';
  return (
    <div className="space-y-1 text-sm">
      <p>
        {meal.dietNotes ? tCommon('label', { label: regime }) : regime}
        {meal.dietNotes && <span className="text-muted-foreground"> {meal.dietNotes}</span>}
      </p>
      {gather(meal.allergies).map(({ kind, text, sources }) => (
        <p key={kind + text}>
          <strong className="font-semibold">{tCommon('label', { label: t(kind) })}</strong> {text}{' '}
          <span className="text-xs text-muted-foreground">
            ({list(sources.map((source) => t(`places.${source}`)))})
          </span>
        </p>
      ))}
      {isServed && meal.warnings.length > 0 && (
        <p className="flex items-start gap-1.5 font-medium text-destructive">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {t('toCheck', { dishes: list(dishesToCheck(meal.warnings)) })}
        </p>
      )}
    </div>
  );
}
