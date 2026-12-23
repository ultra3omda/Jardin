import { TriangleAlert } from 'lucide-react';

import type { Meal } from '@/lib/api/canteen-reservation';

import { dishesToCheck } from './pupil-diet';

function notedAbout({ warnings }: Meal): string {
  return [...new Set(warnings.map(({ allergy }) => `« ${allergy} »`))].join(', ');
}

/** The children who may be allergic to a dish of the day: read before anything is served. */
export function AllergyWatch({ meals }: { meals: Meal[] }) {
  const toCheck = meals.filter(
    ({ status, warnings }) => status === 'RESERVED' && warnings.length > 0,
  );
  if (toCheck.length === 0) return null;
  return (
    <div
      role="alert"
      className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-destructive"
    >
      <h2 className="flex items-center gap-2 font-semibold">
        <TriangleAlert className="h-5 w-5 shrink-0" aria-hidden="true" />À vérifier avant de servir
      </h2>
      <ul className="mt-3 space-y-2 text-sm">
        {toCheck.map((meal) => (
          <li key={meal.id}>
            <strong className="font-semibold">{meal.studentName}</strong>
            {meal.className && ` (${meal.className})`} : {dishesToCheck(meal.warnings)}. Noté :{' '}
            {notedAbout(meal)}.
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs">
        Cette liste compare les plats du jour avec les allergies notées. Un enfant qui n&apos;y est
        pas peut quand même être allergique à un plat : lisez aussi le tableau.
      </p>
    </div>
  );
}
