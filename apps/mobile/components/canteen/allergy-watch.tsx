import { Ionicons } from '@expo/vector-icons';
import { Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import type { Meal } from '@/lib/api/canteen';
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
          À vérifier avant de servir
        </Text>
      </View>
      {toCheck.map((meal) => (
        <Text key={meal.id} style={{ fontSize: 13, color: colors.ink[900] }}>
          <Text style={{ fontWeight: '700' }}>{meal.studentName}</Text>
          {meal.className ? ` (${meal.className})` : ''} : {dishesToCheck(meal.warnings)}. Noté :{' '}
          {notedAbout(meal)}.
        </Text>
      ))}
      <Text style={{ fontSize: 12, color: colors.ink[700] }}>
        Les plats du jour sont comparés avec les allergies notées. Un enfant qui n&apos;est pas ici
        peut quand même être allergique à un plat : lisez aussi la liste des repas.
      </Text>
    </View>
  );
}
