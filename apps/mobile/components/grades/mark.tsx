import { Text } from '@klasso/ui-mobile';

import { averageText } from '@/lib/grades/marks';

/**
 * An average, written in ink whatever it is: a mark is neither red nor green (MASTER.md § 4.3).
 * A family took the colour of 13 out of 20 for a failure.
 */
export function Mark({ value, outOf = 20 }: { value: number; outOf?: number }) {
  return (
    <Text variant="cardTitle">
      {averageText(value)}/{outOf}
    </Text>
  );
}
