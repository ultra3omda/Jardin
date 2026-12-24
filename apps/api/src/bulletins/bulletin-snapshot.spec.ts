import { describe, expect, it } from 'vitest';

import {
  type BulletinSnapshot,
  buildSnapshot,
  type GradedEvaluation,
  hasSameResults,
  readSnapshot,
  saysTheSame,
} from './bulletin-snapshot';

const maths = { id: 'sub-math', name: 'Mathématiques', coefficient: 4 };
const drawing = { id: 'sub-draw', name: 'Dessin', coefficient: 1 };

const graded = (
  subject: GradedEvaluation['subject'],
  score: number,
  maxScore = 20,
): GradedEvaluation => ({
  title: 'Contrôle',
  date: new Date('2026-10-15'),
  maxScore,
  subject,
  grades: [{ score }],
});

const cardWith = (evaluations: GradedEvaluation[], schoolName = 'École Demo') =>
  buildSnapshot({
    student: { id: 'st1', firstName: 'Lina', lastName: 'Bouaziz', classroom: 'CP-A' },
    period: { id: 'p1', name: 'Trimestre 1', schoolYear: '2026-2027' },
    schoolName,
    evaluations,
  });

/** What the database gives back: the same content, its keys in another order. */
const fromDatabase = (card: BulletinSnapshot): unknown =>
  JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(card).reverse())));

describe('what a report card says', () => {
  it('weighs the general average by the coefficient the school gave each subject', () => {
    const card = cardWith([graded(maths, 16), graded(drawing, 6)]);

    expect(card.overallAverage).toBe(14);
    expect(card.subjects.map((s) => [s.subjectName, s.coefficient, s.average])).toEqual([
      ['Dessin', 1, 6],
      ['Mathématiques', 4, 16],
    ]);
  });

  it('counts every test of a subject the same, whatever it was marked out of', () => {
    const card = cardWith([graded(maths, 10, 10), graded(maths, 10, 20)]);

    expect(card.subjects).toHaveLength(1);
    expect(card.subjects[0]).toMatchObject({ average: 15 });
    expect(card.subjects[0]?.grades.map((g) => g.scaledScore)).toEqual([20, 10]);
    expect(card.overallAverage).toBe(15);
  });

  it('leaves out the tests the pupil has no grade in', () => {
    const missed = { ...graded(maths, 0), grades: [] };

    expect(cardWith([missed])).toMatchObject({ subjects: [], overallAverage: null });
  });
});

describe('a stored report card', () => {
  const card = cardWith([graded(maths, 16), graded(drawing, 6)]);

  it('is read back, even from before coefficients existed', () => {
    const old = {
      ...card,
      subjects: card.subjects.map(({ coefficient: _, ...subject }) => subject),
    };

    expect(readSnapshot(fromDatabase(card))).toEqual(card);
    expect(readSnapshot(fromDatabase(old))?.subjects[0]).not.toHaveProperty('coefficient');
  });

  it('is told apart from a row that is not one', () => {
    expect(readSnapshot({ average: 12 })).toBeNull();
    expect(readSnapshot(null)).toBeNull();
  });

  it('says the same as a new one that only differs by its date', () => {
    const later = { ...card, generatedAt: '2027-01-08T09:00:00.000Z' };

    expect(saysTheSame(fromDatabase(card), later)).toBe(true);
    expect(saysTheSame(fromDatabase(card), { ...later, schoolName: 'École Horizon' })).toBe(false);
  });

  it('is out of date when a grade or a coefficient changed, not when the school is renamed', () => {
    const corrected = cardWith([graded(maths, 17), graded(drawing, 6)]);
    const reweighted = cardWith([graded({ ...maths, coefficient: 2 }, 16), graded(drawing, 6)]);
    const renamed = cardWith([graded(maths, 16), graded(drawing, 6)], 'École Horizon');

    expect(hasSameResults(fromDatabase(card), corrected)).toBe(false);
    expect(hasSameResults(fromDatabase(card), reweighted)).toBe(false);
    expect(hasSameResults(fromDatabase(card), renamed)).toBe(true);
    expect(hasSameResults({ average: 12 }, card)).toBe(false);
  });
});
