/**
 * The one way Klasso computes an average: report card, parent's page, teacher's
 * and direction's statistics all come here, so that the same grades give the
 * same figure everywhere (ADR 0012).
 */

/** The scale every average is given on. */
export const AVERAGE_SCALE = 20;

export interface ScoredGrade {
  score: number;
  /** What the test was marked out of. */
  maxScore: number;
}

export interface WeightedSubject {
  average: number | null;
  coefficient: number;
}

/** The score brought to 20; null when the test has no usable scale. */
export function scoreOutOf20({ score, maxScore }: ScoredGrade): number | null {
  return maxScore > 0 ? (score / maxScore) * AVERAGE_SCALE : null;
}

/** Mean of the grades of one subject, each test counting the same. Not rounded. */
export function subjectAverage(grades: readonly ScoredGrade[]): number | null {
  const scores = grades.map(scoreOutOf20).filter((score) => score !== null);
  if (scores.length === 0) return null;
  return scores.reduce((sum, score) => sum + score, 0) / scores.length;
}

/** Mean of the subjects weighed by their coefficient; those without a grade do not count. Not rounded. */
export function weightedAverage(subjects: readonly WeightedSubject[]): number | null {
  let sum = 0;
  let weight = 0;
  for (const { average, coefficient } of subjects) {
    if (average === null || !(coefficient > 0)) continue;
    sum += average * coefficient;
    weight += coefficient;
  }
  return weight > 0 ? sum / weight : null;
}

/** An average as it is shown and stored: two decimals. */
export function roundAverage(average: number | null): number | null {
  return average === null ? null : Math.round(average * 100) / 100;
}

/** An average as French texts write it: 12,50. */
export function averageText(average: number): string {
  return average.toFixed(2).replace('.', ',');
}

/**
 * The average of each subject and the general one, for a pupil or for a whole
 * class. Rounding comes last: the general average starts from the exact ones.
 */
export function computeAverages<S extends { coefficient: number; grades: readonly ScoredGrade[] }>(
  subjects: readonly S[],
): { subjects: (S & { average: number | null })[]; overall: number | null } {
  const exact = subjects.map((subject) => ({
    ...subject,
    average: subjectAverage(subject.grades),
  }));
  return {
    subjects: exact.map((subject) => ({ ...subject, average: roundAverage(subject.average) })),
    overall: roundAverage(weightedAverage(exact)),
  };
}
