import { colors } from '@klasso/ui-mobile';

const GOOD_AVERAGE = 14;
const PASSING_AVERAGE = 10;
const AVERAGE_SCALE = 20;

export type GradeTone = 'good' | 'ok' | 'low';

/** The colours of the grade badge of the web: text that can be read on its tint. */
export const GRADE_TONES: Record<GradeTone, { color: string; backgroundColor: string }> = {
  good: { color: '#166534', backgroundColor: colors.status.success100 },
  ok: { color: colors.ambre[700], backgroundColor: colors.ambre[50] },
  low: { color: '#991b1b', backgroundColor: '#fee2e2' },
};

export function gradeTone(value: number, outOf: number): GradeTone {
  const average = outOf > 0 ? (value / outOf) * AVERAGE_SCALE : 0;
  if (average >= GOOD_AVERAGE) return 'good';
  return average >= PASSING_AVERAGE ? 'ok' : 'low';
}
