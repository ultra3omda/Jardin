import { readNumber } from '@/lib/ui/read-number';

/** Why what was typed is not a mark on this scale. */
export type ScoreProblem = 'not-a-number' | 'out-of-scale' | 'too-precise';

export type ReadScore =
  | { kind: 'empty' }
  | { kind: 'score'; score: number }
  | { kind: 'refused'; problem: ScoreProblem };

/** Quarters and tenths: nobody marks finer, a third decimal is a slip of the finger. */
const DECIMALS = 2;

/** Reads a mark, typed on any keyboard. Nothing typed is not a zero: it is no mark. */
export function readScore(typed: string, maxScore: number): ReadScore {
  const score = readNumber(typed);
  if (score === null) return { kind: 'empty' };
  if (Number.isNaN(score)) return { kind: 'refused', problem: 'not-a-number' };
  if (score < 0 || score > maxScore) return { kind: 'refused', problem: 'out-of-scale' };
  if (Number(score.toFixed(DECIMALS)) !== score) return { kind: 'refused', problem: 'too-precise' };
  return { kind: 'score', score };
}

/** A mark or a scale as a French reader writes it: 12,5. */
export function scoreText(score: number): string {
  return String(score).replace('.', ',');
}

/** An average, always with two decimals: 12,50. */
export function averageText(average: number | null): string {
  return average === null ? '—' : average.toFixed(2).replace('.', ',');
}
