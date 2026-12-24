'use client';

import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { Meal } from '@/lib/api/canteen-reservation';
import { useFormats } from '@/lib/i18n/use-formats';

import { dishesToCheck } from './pupil-diet';

/** The children who may be allergic to a dish of the day: read before anything is served. */
export function AllergyWatch({ meals }: { meals: Meal[] }) {
  const t = useTranslations('canteen');
  const tCommon = useTranslations('common');
  const { list } = useFormats();
  const toCheck = meals.filter(
    ({ status, warnings }) => status === 'RESERVED' && warnings.length > 0,
  );
  if (toCheck.length === 0) return null;

  const notedAbout = ({ warnings }: Meal) => {
    const allergies = new Set(warnings.map(({ allergy }) => allergy));
    return list([...allergies].map((text) => tCommon('quoted', { text })));
  };
  return (
    <div
      role="alert"
      className="rounded-xl border border-destructive/30 bg-destructive/10 p-4 text-destructive"
    >
      <h2 className="flex items-center gap-2 font-semibold">
        <TriangleAlert className="h-5 w-5 shrink-0" aria-hidden="true" />
        {t('checkFirst')}
      </h2>
      <ul className="mt-3 space-y-2 text-sm">
        {toCheck.map((meal) => (
          <li key={meal.id}>
            <strong className="font-semibold">
              {tCommon('label', {
                label: meal.className
                  ? `${meal.studentName} (${meal.className})`
                  : meal.studentName,
              })}
            </strong>{' '}
            {t('dishesAndNoted', {
              dishes: list(dishesToCheck(meal.warnings)),
              allergies: notedAbout(meal),
            })}
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs">{t('notAll')}</p>
    </div>
  );
}
