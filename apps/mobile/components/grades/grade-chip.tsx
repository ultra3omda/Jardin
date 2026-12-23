import { Text, View } from 'react-native';

import { GRADE_TONES, gradeTone } from '@/lib/grades/grade-tone';
import { averageText } from '@/lib/grades/marks';

/** An average, on a tint that tells how good it is. */
export function GradeChip({ value, outOf = 20 }: { value: number; outOf?: number }) {
  const { color, backgroundColor } = GRADE_TONES[gradeTone(value, outOf)];
  return (
    <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor }}>
      <Text style={{ fontWeight: '700', fontSize: 14, color }}>
        {averageText(value)}/{outOf}
      </Text>
    </View>
  );
}
