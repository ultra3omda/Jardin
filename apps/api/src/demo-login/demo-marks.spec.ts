import { describe, expect, it } from 'vitest';

import { demoSchoolOn, SOME_DAYS, type WrittenSchool } from '../../test/support/demo-rows';
import { buildSnapshot, hasSameResults, readSnapshot } from '../bulletins/bulletin-snapshot';

const DAY_MS = 24 * 60 * 60 * 1000;
const RECENT_DAYS = 14;

const dayOf = (date: Date | string): string => new Date(date).toISOString().slice(0, 10);

/** What the gradebook says of a pupil in a term, as a report card would. */
function cardFromGradebook({ of, school }: WrittenSchool, studentId: string, termId: string) {
  const pupil = school.pupils.find(({ id }) => id === studentId);
  if (!pupil) throw new Error(`Unknown pupil ${studentId}`);
  const evaluations = of('Evaluation')
    .filter(({ classId, gradePeriodId }) => classId === pupil.classId && gradePeriodId === termId)
    .map(({ id, title, date, maxScore, subjectId }) => {
      const subject = of('Subject').find((row) => row.id === subjectId);
      return {
        title,
        date: new Date(date),
        maxScore: maxScore ?? 20,
        subject: {
          id: subjectId,
          name: subject?.name ?? '',
          coefficient: subject?.coefficient ?? 1,
        },
        grades: of('Grade').filter((g) => g.evaluationId === id && g.studentId === studentId),
      };
    });
  return buildSnapshot({
    student: { ...pupil, classroom: pupil.className },
    period: { id: termId, name: '', schoolYear: '' },
    schoolName: school.name,
    evaluations,
  });
}

describe('The marks of the demo primary school', () => {
  it('are given in a term that has begun, on a day the class has that lesson', () => {
    for (const day of SOME_DAYS) {
      const { of, school } = demoSchoolOn('demo-ecole', day);
      const names = new Map(of('Subject').map(({ id, name }) => [id, name]));

      expect(of('Evaluation'), day).not.toEqual([]);
      for (const evaluation of of('Evaluation')) {
        const term = of('GradePeriod').find(({ id }) => id === evaluation.gradePeriodId);
        const date = dayOf(evaluation.date);
        expect(date >= dayOf(term?.startDate ?? ''), `${evaluation.id} on ${day}`).toBe(true);
        expect(date <= dayOf(term?.endDate ?? ''), `${evaluation.id} on ${day}`).toBe(true);
        expect(dayOf(term?.startDate ?? '') <= school.clock.today).toBe(true);
        const taught = of('TimeSlot').some(
          ({ classId, subject, dayOfWeek }) =>
            classId === evaluation.classId &&
            subject === names.get(evaluation.subjectId) &&
            dayOfWeek === new Date(date).getUTCDay(),
        );
        expect(taught, `${evaluation.id} on ${date}`).toBe(true);
      }
    }
  });

  it('never come from two tests of a subject on the same day', () => {
    for (const day of SOME_DAYS) {
      const { of } = demoSchoolOn('demo-ecole', day);

      const tests = of('Evaluation').map((t) => `${t.classId} ${t.subjectId} ${dayOf(t.date)}`);
      expect(new Set(tests).size, day).toBe(tests.length);
    }
  });

  it('are between nought and what the test is marked out of', () => {
    const { of } = demoSchoolOn('demo-ecole', '2026-12-23');
    const outOf = new Map(of('Evaluation').map(({ id, maxScore }) => [id, maxScore ?? 20]));

    const wrong = of('Grade').filter(
      ({ evaluationId, score }) => score < 0 || score > (outOf.get(evaluationId) ?? 0),
    );
    expect(wrong).toEqual([]);
  });

  it('are fresh enough for the parent to find new ones, on any day of the year', () => {
    for (const day of SOME_DAYS) {
      const { of, school } = demoSchoolOn('demo-ecole', day);
      const since = school.clock.now.getTime() - RECENT_DAYS * DAY_MS;

      for (const { id, firstName } of school.children) {
        const fresh = of('Grade').filter(
          ({ studentId, createdAt }) =>
            studentId === id && createdAt && new Date(createdAt).getTime() > since,
        );
        expect(fresh.length, `${firstName} on ${day}`).toBeGreaterThan(0);
      }
    }
  });

  it('leave the demo teacher a test to finish marking and one to come', () => {
    for (const day of SOME_DAYS) {
      const { of, school } = demoSchoolOn('demo-ecole', day);
      const mine = of('Evaluation').filter(
        ({ createdById }) => createdById === school.accountId('prof'),
      );
      const marked = (id: string) => of('Grade').filter((g) => g.evaluationId === id).length;
      const pupilsOf = (classId: string) =>
        school.pupils.filter((pupil) => pupil.classId === classId).length;

      const past = mine.filter(({ date }) => dayOf(date) < school.clock.today);
      const toFinish = past.filter(({ id, classId }) => marked(id ?? '') < pupilsOf(classId));
      expect(toFinish.length, day).toBeGreaterThan(0);
      const toCome = mine.filter(({ date }) => dayOf(date) > school.clock.today);
      expect(toCome.length, day).toBeGreaterThan(0);
      expect(
        toCome.map(({ id }) => marked(id ?? '')),
        day,
      ).toEqual(toCome.map(() => 0));
    }
  });
});

describe('The report cards of the demo primary school', () => {
  it('are issued for every pupil, for the last term that is over', () => {
    for (const day of SOME_DAYS) {
      const { of, school } = demoSchoolOn('demo-ecole', day);
      const over = school.clock.terms.filter(({ isClosed }) => isClosed);
      const expected = over.at(-1) ?? school.clock.term;

      const terms = new Map(of('GradePeriod').map(({ id, name }) => [id, name]));
      expect(new Set(of('Bulletin').map((card) => terms.get(card.gradePeriodId))), day).toEqual(
        new Set([expected.name]),
      );
      expect(
        of('Bulletin')
          .map(({ studentId }) => studentId)
          .sort(),
      ).toEqual(school.pupils.map(({ id }) => id).sort());
    }
  });

  it('say what the gradebook says', () => {
    for (const day of ['2027-02-09', '2027-05-20']) {
      const written = demoSchoolOn('demo-ecole', day);

      expect(written.of('Bulletin'), day).toHaveLength(written.school.pupils.length);
      for (const { studentId, gradePeriodId, data } of written.of('Bulletin')) {
        const fromGradebook = cardFromGradebook(written, studentId, gradePeriodId);
        expect(readSnapshot(data)?.overallAverage, studentId).toBeGreaterThan(0);
        expect(hasSameResults(data, fromGradebook), `${studentId} on ${day}`).toBe(true);
      }
    }
  });

  it('are dated from the day they were issued, not from the night they are written', () => {
    const { of } = demoSchoolOn('demo-ecole', '2027-02-09');

    expect(of('Bulletin')).not.toEqual([]);
    for (const { data, generatedAt } of of('Bulletin')) {
      expect(readSnapshot(data)?.generatedAt).toBe(new Date(generatedAt ?? '').toISOString());
    }
  });
});
