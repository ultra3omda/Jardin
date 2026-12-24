import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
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
    <View
      accessibilityRole="alert"
      style={{
        gap: 8,
        padding: 14,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.ambre[100],
        backgroundColor: colors.ambre[50],
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Ionicons name="warning" size={20} color={colors.ambre[700]} />
        <Text style={{ flex: 1, fontSize: 15, fontWeight: '700', color: colors.ambre[700] }}>
          {t('canteen.checkFirst')}
        </Text>
      </View>
      {toCheck.map((meal) => (
        <Text key={meal.id} style={{ fontSize: 13, color: colors.ink[900] }}>
          <Text style={{ fontWeight: '700' }}>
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
      <Text style={{ fontSize: 12, color: colors.ink[700] }}>{t('canteen.notAll')}</Text>
    </View>
  );
}
