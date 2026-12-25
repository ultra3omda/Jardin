import { describe, expect, it } from 'vitest';

import {
  averageText,
  computeAverages,
  roundAverage,
  subjectAverage,
  weightedAverage,
} from './averages';

const outOf = (maxScore: number, ...scores: number[]) =>
  scores.map((score) => ({ score, maxScore }));

describe('subjectAverage', () => {
  it('brings every grade to 20 before taking the mean, whatever the scale of the test', () => {
    expect(subjectAverage([...outOf(10, 10), ...outOf(20, 10)])).toBe(15);
    expect(subjectAverage([...outOf(10, 5), ...outOf(20, 18)])).toBe(14);
  });

  it('is unknown without any grade', () => {
    expect(subjectAverage([])).toBeNull();
  });

  it('counts a zero as a grade', () => {
    expect(subjectAverage(outOf(20, 0, 10))).toBe(5);
  });

  it('leaves out a grade whose test has no usable scale instead of giving Infinity', () => {
    expect(subjectAverage([...outOf(0, 5), ...outOf(20, 12)])).toBe(12);
    expect(subjectAverage(outOf(0, 5))).toBeNull();
  });
});

describe('weightedAverage', () => {
  it('weighs each subject by its coefficient', () => {
    expect(
      weightedAverage([
        { average: 16, coefficient: 4 },
        { average: 6, coefficient: 1 },
      ]),
    ).toBe(14);
    expect(
      weightedAverage([
        { average: 8, coefficient: 4 },
        { average: 18, coefficient: 1 },
      ]),
    ).toBe(10);
  });

  it('ignores the coefficient of a subject that has no grade yet', () => {
    expect(
      weightedAverage([
        { average: 12, coefficient: 2 },
        { average: null, coefficient: 5 },
      ]),
    ).toBe(12);
  });

  it('is unknown when nothing can be weighed', () => {
    expect(weightedAverage([])).toBeNull();
    expect(weightedAverage([{ average: null, coefficient: 3 }])).toBeNull();
    expect(weightedAverage([{ average: 12, coefficient: 0 }])).toBeNull();
  });
});

describe('computeAverages', () => {
  it('gives each subject and the general average, rounded only at the end', () => {
    const { subjects, overall } = computeAverages([
      { name: 'Mathématiques', coefficient: 5, grades: outOf(20, 8) },
      { name: 'Dessin', coefficient: 1, grades: outOf(20, 18) },
      { name: 'Musique', coefficient: 2, grades: [] },
    ]);

    expect(subjects.map(({ name, average }) => [name, average])).toEqual([
      ['Mathématiques', 8],
      ['Dessin', 18],
      ['Musique', null],
    ]);
    expect(overall).toBe(9.67);
  });

  it('does not carry the rounding of the subjects into the general average', () => {
    const { subjects, overall } = computeAverages([
      { coefficient: 5, grades: outOf(3, 1) },
      { coefficient: 1, grades: outOf(20, 10) },
    ]);

    expect(subjects.map(({ average }) => average)).toEqual([6.67, 10]);
    // 7.2222…; starting from the 6.67 shown for the subject would give 7.23.
    expect(overall).toBe(7.22);
  });
});

describe('averageText', () => {
  it('writes an average the way the screens do', () => {
    expect([12.5, 16, 9.67].map(averageText)).toEqual(['12,50', '16,00', '9,67']);
  });
});

describe('roundAverage', () => {
  it('keeps two decimals, and nothing when there is nothing', () => {
    expect(roundAverage(9.666666)).toBe(9.67);
    expect(roundAverage(14)).toBe(14);
    expect(roundAverage(null)).toBeNull();
  });
});
