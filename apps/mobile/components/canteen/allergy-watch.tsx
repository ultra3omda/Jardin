import { useTranslation } from 'react-i18next';

import { Notice, Text } from '@klasso/ui-mobile';
import type { Meal } from '@/lib/api/canteen';
import i18n from '@/lib/i18n';
import { listOf } from '@/lib/i18n/punctuation';
import { dishesToCheck } from './pupil-diet';

function notedAbout({ warnings }: Meal): string {
  const allergies = new Set(warnings.map(({ allergy }) => allergy));
  return listOf([...allergies].map((text) => i18n.t('common.quoted', { text })));
}

/** The children who may be allergic to a dish of the day: read before anything is served. */
export function AllergyWatch({ meals }: { meals: Meal[] }) {
  const { t } = useTranslation();
  const toCheck = meals.filter(
    ({ status, warnings }) => status === 'RESERVED' && warnings.length > 0,
  );
  if (toCheck.length === 0) return null;
  return (
    <Notice role="negative" title={t('canteen.checkFirst')} accessibilityRole="alert">
      {toCheck.map((meal) => (
        <Text key={meal.id} variant="hint" style={{ marginTop: 4 }}>
          <Text variant="hintStrong">
            {t('common.colon', {
              label: meal.className ? `${meal.studentName} (${meal.className})` : meal.studentName,
            })}
          </Text>{' '}
          {t('canteen.dishesAndNoted', {
            dishes: dishesToCheck(meal.warnings),
            allergies: notedAbout(meal),
          })}
        </Text>
      ))}
      <Text variant="hint" tone="muted" style={{ marginTop: 8 }}>
        {t('canteen.notAll')}
      </Text>
    </Notice>
  );
}
