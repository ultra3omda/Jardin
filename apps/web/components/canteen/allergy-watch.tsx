'use client';

import { useTranslations } from 'next-intl';

import { Notice } from '@/components/ui/notice';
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
    <Notice role="negative">
      <h2 className="text-base font-semibold">{t('checkFirst')}</h2>
      <ul className="mt-2 space-y-2">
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
      <p className="mt-3">{t('notAll')}</p>
    </Notice>
  );
}
