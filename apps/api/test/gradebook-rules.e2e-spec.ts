/**
 * The rules of the gradebook: a closed term no longer moves, a scale is final
 * once there are grades, a grade is for a pupil of the class, and every change
 * leaves a trace.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import type { Class, Evaluation, Student, Subject, User } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';
import { dayFromToday, Gradebook, isoDay, LAST_YEAR } from './support/gradebook';

describe('Rules of the gradebook (e2e)', () => {
  let harness: AccountsHarness;
  let book: Gradebook;
  let klass: Class;
  let maths: Subject;
  let teacher: User;
  let pupil: Student;
  let test: Evaluation;

  const refusal = (code: string) => ({ code, message: expect.stringMatching(/^[A-ZÉ].+\.$/) });
  const gradesOf = (evaluationId: string) =>
    harness.prisma.grade.findMany({ where: { evaluationId }, orderBy: { score: 'asc' } });

  beforeAll(async () => {
    harness = await AccountsHarness.start('gradebook-rules');
  });

  // Each scenario has its own school, so that what one records never shows in another.
  beforeEach(async () => {
    book = await Gradebook.open(harness);
    klass = await book.addClass('CP-A');
    maths = await book.addSubject('Mathématiques', 4);
    teacher = await book.addTeacher({ klass, subject: maths.name });
    pupil = await book.addPupil(klass);
    test = await book.addTest(klass, maths, { title: 'Contrôle 3' });
    return () => book.clear();
  });

  afterAll(() => harness?.stop());

  describe('a closed term', () => {
    it('refuses to change or delete a test, for the teacher and for the direction', async () => {
      await book.grade(test, pupil, 14);
      await book.close(book.term1);

      for (const person of [teacher, book.director]) {
        const call = await book.as(person);
        const renamed = await call('patch', `evaluations/${test.id}`, { title: 'Autre' });
        const moved = await call('patch', `evaluations/${test.id}`, { date: '2026-01-05' });
        const removed = await call('delete', `evaluations/${test.id}`);

        for (const res of [renamed, moved, removed]) {
          expect(res.status).toBe(400);
          expect(res.body).toMatchObject(refusal('PERIOD_CLOSED'));
        }
      }
      expect(await gradesOf(test.id)).toMatchObject([{ score: 14 }]);
      expect(await book.trail('evaluation')).toEqual([]);
    });

    it('refuses to add, change or remove a grade, and to add a test', async () => {
      await book.grade(test, pupil, 14);
      await book.close(book.term1);
      const call = await book.as(teacher);

      const answers = [
        await call('put', `evaluations/${test.id}/grades`, { studentId: pupil.id, score: 15 }),
        await call('delete', `evaluations/${test.id}/grades/${pupil.id}`),
        await call('post', 'evaluations', {
          classId: klass.id,
          subjectId: maths.id,
          gradePeriodId: book.term1.id,
          title: 'Rattrapage',
          date: isoDay(dayFromToday(0)),
          maxScore: 20,
        }),
      ];

      for (const res of answers) {
        expect(res.status).toBe(400);
        expect(res.body).toMatchObject(refusal('PERIOD_CLOSED'));
      }
      expect(await gradesOf(test.id)).toMatchObject([{ score: 14 }]);
    });
  });

  describe('the scale of a test', () => {
    it('is final once a grade exists, up as well as down', async () => {
      await book.grade(test, pupil, 14);
      const call = await book.as(teacher);

      for (const maxScore of [10, 40]) {
        const res = await call('patch', `evaluations/${test.id}`, { maxScore });
        expect(res.status).toBe(409);
        expect(res.body).toMatchObject(refusal('EVALUATION_HAS_GRADES'));
      }
      // The form always sends the scale back with the title: unchanged, it is not in the way.
      const renamed = await call('patch', `evaluations/${test.id}`, {
        title: 'Bilan',
        maxScore: 20,
      });
      expect(renamed.body).toMatchObject({ title: 'Bilan', maxScore: 20 });
    });

    it('can still be corrected before the first grade', async () => {
      const call = await book.as(teacher);

      const res = await call('patch', `evaluations/${test.id}`, { maxScore: 10 });

      expect(res.body).toMatchObject({ maxScore: 10 });
    });
  });

  describe('a new test', () => {
    const newTest = (gradePeriodId: string, classId = klass.id) => ({
      classId,
      subjectId: maths.id,
      gradePeriodId,
      title: 'Dictée',
      date: isoDay(dayFromToday(0)),
      maxScore: 10,
    });

    it("is refused in a term of another year than the class, where its sheet wouldn't show it", async () => {
      const past = await book.addTerm();
      const lastYearClass = await book.addClass('CP-A', LAST_YEAR);
      const call = await book.as(book.director);

      for (const body of [newTest(past.id), newTest(book.term1.id, lastYearClass.id)]) {
        const res = await call('post', 'evaluations', body);
        expect(res.status).toBe(400);
        expect(res.body).toMatchObject(refusal('PERIOD_YEAR_MISMATCH'));
      }
    });

    it('is accepted in any open term of the year of the class', async () => {
      const call = await book.as(teacher);

      const res = await call('post', 'evaluations', newTest(book.term2.id));

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({ gradePeriodId: book.term2.id, maxScore: 10 });
    });
  });

  describe('a grade', () => {
    const save = async (studentId: string, score: unknown) =>
      (await book.as(teacher))('put', `evaluations/${test.id}/grades`, { studentId, score });

    it('is only read from a number: an erased mark is not a zero', async () => {
      for (const score of ['', ' ', null, true, []]) {
        expect((await save(pupil.id, score)).status).toBe(400);
      }

      expect(await gradesOf(test.id)).toEqual([]);
    });

    it('is refused for a pupil of another class', async () => {
      const outsider = await book.addPupil(await book.addClass('CM2-B'));

      const res = await save(outsider.id, 0);

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject(refusal('STUDENT_NOT_IN_CLASS'));
      expect(await gradesOf(test.id)).toEqual([]);
    });

    it('can be corrected for a pupil who has left the class since', async () => {
      await book.grade(test, pupil, 8);
      await harness.prisma.student.update({
        where: { id: pupil.id },
        data: { classId: (await book.addClass('CP-B')).id, classroom: 'CP-B' },
      });

      const res = await save(pupil.id, 18);

      expect(res.body).toMatchObject({ score: 18 });
    });

    it('is refused above the scale, with the scale in the sentence', async () => {
      const res = await save(pupil.id, 20.5);

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject(refusal('SCORE_OUT_OF_RANGE'));
      expect(res.body.message).toContain('20');
    });
  });

  describe('the trace', () => {
    it('keeps who changed a grade and both values, and nothing when nothing changed', async () => {
      const call = await book.as(teacher);
      const save = (score: number) =>
        call('put', `evaluations/${test.id}/grades`, { studentId: pupil.id, score });

      await save(14);
      await save(14);
      await save(9);
      await call('delete', `evaluations/${test.id}/grades/${pupil.id}`);

      const about = { evaluationId: test.id, studentId: pupil.id, maxScore: 20 };
      const entry = (action: string, from: number | null, to: number | null) => ({
        action,
        userId: teacher.id,
        metadata: { ...about, values: { score: { from, to } } },
      });
      expect(await book.trail('grade')).toMatchObject([
        entry('grade.created', null, 14),
        entry('grade.updated', 14, 9),
        entry('grade.deleted', 9, null),
      ]);
    });

    it('keeps every mark of a deleted test', async () => {
      const other = await book.addPupil(klass);
      await book.grade(test, pupil, 12);
      await book.grade(test, other, 15.5);

      const res = await (await book.as(teacher))('delete', `evaluations/${test.id}`);

      expect(res.status).toBe(204);
      const [entry, ...rest] = await book.trail('evaluation');
      expect(rest).toEqual([]);
      expect(entry).toMatchObject({
        action: 'evaluation.deleted',
        userId: teacher.id,
        metadata: {
          evaluationId: test.id,
          title: 'Contrôle 3',
          classId: klass.id,
          subjectId: maths.id,
          gradePeriodId: book.term1.id,
          maxScore: 20,
          gradeCount: 2,
          grades: expect.arrayContaining([
            { studentId: pupil.id, score: 12 },
            { studentId: other.id, score: 15.5 },
          ]),
        },
      });
    });

    it('keeps what a test was before it was changed', async () => {
      const call = await book.as(teacher);

      await call('patch', `evaluations/${test.id}`, { title: 'Bilan', maxScore: 10 });
      await call('patch', `evaluations/${test.id}`, { title: 'Bilan', maxScore: 10 });

      expect(await book.trail('evaluation')).toMatchObject([
        {
          action: 'evaluation.updated',
          userId: teacher.id,
          metadata: {
            evaluationId: test.id,
            fields: ['title', 'maxScore'],
            values: { title: { from: 'Contrôle 3', to: 'Bilan' }, maxScore: { from: 20, to: 10 } },
          },
        },
      ]);
    });
  });
});
