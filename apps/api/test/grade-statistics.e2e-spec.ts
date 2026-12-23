/**
 * What parents, teachers and the direction read from the gradebook:
 * GET /evaluations/my-grades, /my-classes and /admin-perf.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import type { Class, Subject, User } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';
import { Gradebook, LAST_YEAR, THIS_YEAR } from './support/gradebook';

interface ChildGrades {
  studentId: string;
  childName: string;
  className: string;
  period: { id: string; name: string; schoolYear: string } | null;
  subjects: { subjectName: string; grade: number | null; coefficient: number }[];
  average: number | null;
}

describe('Grades read by families and by the school (e2e)', () => {
  let harness: AccountsHarness;
  const books: Gradebook[] = [];

  beforeAll(async () => {
    harness = await AccountsHarness.start('grade-statistics');
  });

  afterAll(async () => {
    for (const book of books) await book.clear();
    await harness?.stop();
  });

  async function openGradebook(): Promise<Gradebook> {
    const book = await Gradebook.open(harness);
    books.push(book);
    return book;
  }

  async function read<T>(user: User, path: string, status = 200): Promise<T> {
    const { accessToken } = await harness.login(user);
    const res = await harness.http
      .get(`/api/evaluations/${path}`)
      .set('Authorization', `Bearer ${accessToken}`);
    expect(res.status, JSON.stringify(res.body)).toBe(status);
    return res.body as T;
  }

  describe("a parent's page", () => {
    let book: Gradebook;
    let klass: Class;
    let maths: Subject;

    beforeAll(async () => {
      book = await openGradebook();
      // Last year's class came first and kept its name: names come back every year.
      await book.addClass('CP-A', LAST_YEAR);
      klass = await book.addClass('CP-A');
      maths = await book.addSubject('Mathématiques', 5);
    });

    it('shows the grades of the term that runs today, though the next ones are open too', async () => {
      const pupil = await book.addPupil(klass);
      await book.grade(await book.addTest(klass, maths), pupil, 15);

      const [child] = await read<ChildGrades[]>(await book.addParentOf(pupil), 'my-grades');

      expect(child).toMatchObject({
        studentId: pupil.id,
        className: 'CP-A',
        period: { id: book.term1.id, name: 'Trimestre 1', schoolYear: THIS_YEAR },
        average: 15,
      });
      expect(child?.subjects).toMatchObject([{ subjectName: 'Mathématiques', grade: 15 }]);
    });

    it('reads another term on request, and only a term of the school', async () => {
      const pupil = await book.addPupil(klass);
      const past = await book.addTerm();
      await book.grade(await book.addTest(klass, maths, { gradePeriodId: past.id }), pupil, 9);
      const parent = await book.addParentOf(pupil);
      const elsewhere = await openGradebook();

      const [child] = await read<ChildGrades[]>(parent, `my-grades?gradePeriodId=${past.id}`);

      expect(child).toMatchObject({ period: { id: past.id, schoolYear: LAST_YEAR }, average: 9 });
      await read(parent, `my-grades?gradePeriodId=${elsewhere.term1.id}`, 404);
    });

    it('weighs the average by the coefficients, whatever the tests were marked out of', async () => {
      const pupil = await book.addPupil(klass);
      const drawing = await book.addSubject('Dessin', 1);
      await book.grade(await book.addTest(klass, maths, { maxScore: 10 }), pupil, 2);
      await book.grade(await book.addTest(klass, maths), pupil, 12);
      await book.grade(await book.addTest(klass, drawing), pupil, 18);

      const [child] = await read<ChildGrades[]>(await book.addParentOf(pupil), 'my-grades');

      expect(child?.subjects).toMatchObject([
        { subjectName: 'Dessin', grade: 18, coefficient: 1 },
        { subjectName: 'Mathématiques', grade: 8, coefficient: 5 },
      ]);
      expect(child?.average).toBe(9.67);
    });

    it('keeps the earlier grades of a child who changed class during the term', async () => {
      const pupil = await book.addPupil(klass);
      await book.grade(await book.addTest(klass, maths), pupil, 13);
      const newClass = await book.addClass('CP-B');
      await harness.prisma.student.update({
        where: { id: pupil.id },
        data: { classId: newClass.id, classroom: newClass.name },
      });
      const music = await book.addSubject('Musique');
      await book.addTest(newClass, music);

      const [child] = await read<ChildGrades[]>(await book.addParentOf(pupil), 'my-grades');

      expect(child).toMatchObject({ className: 'CP-B', average: 13 });
      expect(child?.subjects.map((s) => [s.subjectName, s.grade])).toEqual([
        ['Mathématiques', 13],
        ['Musique', null],
      ]);
    });

    it('leaves out a pupil record that the office removed', async () => {
      const pupil = await book.addPupil(klass, { firstName: 'Yasmine' });
      const duplicate = await book.addPupil(klass, {
        firstName: 'Yasmine',
        deletedAt: new Date(),
      });
      await book.grade(await book.addTest(klass, maths), pupil, 14);

      const children = await read<ChildGrades[]>(
        await book.addParentOf(duplicate, pupil),
        'my-grades',
      );

      expect(children.map((c) => [c.studentId, c.average])).toEqual([[pupil.id, 14]]);
    });
  });
});
