import { colors } from '@klasso/ui-mobile';

const GOOD_AVERAGE = 14;
const PASSING_AVERAGE = 10;
const AVERAGE_SCALE = 20;

/** Green and red that can be read as a text: those of the tokens are made for icons and borders. */
export const SUCCESS_TEXT = '#166534';
export const PROBLEM_TEXT = '#991b1b';

export type GradeTone = 'good' | 'ok' | 'low';

/** The colours of the grade badge of the web: text that can be read on its tint. */
export const GRADE_TONES: Record<GradeTone, { color: string; backgroundColor: string }> = {
  good: { color: SUCCESS_TEXT, backgroundColor: colors.status.success100 },
  ok: { color: colors.ambre[700], backgroundColor: colors.ambre[50] },
  low: { color: PROBLEM_TEXT, backgroundColor: '#fee2e2' },
};

export function gradeTone(value: number, outOf: number): GradeTone {
  const average = outOf > 0 ? (value / outOf) * AVERAGE_SCALE : 0;
  if (average >= GOOD_AVERAGE) return 'good';
  return average >= PASSING_AVERAGE ? 'ok' : 'low';
}
