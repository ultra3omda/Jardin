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

interface ClassProgress {
  className: string;
  subjectName: string;
  period: { name: string };
  average: number | null;
  studentCount: number;
  doneCount: number;
}

interface ClassPerformance {
  className: string;
  period: { name: string };
  overall: number | null;
  topSubject: string;
  studentCount: number;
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

  describe("a teacher's progress", () => {
    it('lists the classes of this year only, each with its own pupils', async () => {
      const book = await openGradebook();
      const maths = await book.addSubject('Mathématiques');
      const lastYear = await book.addClass('CP-A', LAST_YEAR);
      const klass = await book.addClass('CP-A');
      const [graded] = [await book.addPupil(klass), await book.addPupil(klass)];
      await book.addPupil(lastYear, { status: 'ALUMNI' });
      await book.grade(await book.addTest(klass, maths, { maxScore: 10 }), graded, 7);
      const teacher = await book.addTeacher(
        { klass: lastYear, subject: 'Mathématiques' },
        { klass, subject: 'Mathématiques' },
      );

      expect(await read<ClassProgress[]>(teacher, 'my-classes')).toMatchObject([
        {
          className: 'CP-A',
          subjectName: 'Mathématiques',
          period: { name: 'Trimestre 1' },
          average: 14,
          studentCount: 2,
          doneCount: 1,
        },
      ]);
    });

    it('still knows the pupils of a class that was renamed', async () => {
      const book = await openGradebook();
      const klass = await book.addClass('CP-A');
      await book.addPupil(klass);
      await harness.prisma.class.update({ where: { id: klass.id }, data: { name: 'CP Jasmin' } });
      const teacher = await book.addTeacher({ klass, subject: 'Mathématiques' });

      expect(await read<ClassProgress[]>(teacher, 'my-classes')).toMatchObject([
        { className: 'CP Jasmin', studentCount: 1 },
      ]);
    });

    it('counts neither the pupils who were removed nor their grades', async () => {
      const book = await openGradebook();
      const maths = await book.addSubject('Mathématiques');
      const klass = await book.addClass('CP-A');
      const test = await book.addTest(klass, maths);
      await book.grade(test, await book.addPupil(klass), 12);
      await book.grade(test, await book.addPupil(klass, { deletedAt: new Date() }), 2);
      const teacher = await book.addTeacher({ klass, subject: 'Mathématiques' });

      expect(await read<ClassProgress[]>(teacher, 'my-classes')).toMatchObject([
        { average: 12, studentCount: 1, doneCount: 1 },
      ]);
    });

    it('counts a pupil who left the class in its average, not in the grades still to enter', async () => {
      const book = await openGradebook();
      const maths = await book.addSubject('Mathématiques');
      const klass = await book.addClass('CP-A');
      const test = await book.addTest(klass, maths);
      await book.addPupil(klass);
      await book.grade(test, await book.addPupil(await book.addClass('CP-B')), 16);
      const teacher = await book.addTeacher({ klass, subject: 'Mathématiques' });

      expect(await read<ClassProgress[]>(teacher, 'my-classes')).toMatchObject([
        { average: 16, studentCount: 1, doneCount: 0 },
      ]);
    });

    it('follows every subject for whoever has the whole class', async () => {
      const book = await openGradebook();
      const klass = await book.addClass('CP-A');
      const [graded] = [await book.addPupil(klass), await book.addPupil(klass)];
      const maths = await book.addSubject('Mathématiques', 3);
      const drawing = await book.addSubject('Dessin', 1);
      await book.grade(await book.addTest(klass, maths), graded, 10);
      await book.grade(await book.addTest(klass, drawing), graded, 18);
      const teacher = await book.addTeacher();
      const direction = await book.as(book.director);
      await direction('post', `classes/${klass.id}/teachers`, { teacherUserId: teacher.id }).expect(
        201,
      );

      expect(await read<ClassProgress[]>(teacher, 'my-classes')).toMatchObject([
        { className: 'CP-A', average: 12, studentCount: 2, doneCount: 1 },
      ]);
    });

    it('shows no average for a subject that no longer exists, not the one of all the others', async () => {
      const book = await openGradebook();
      const maths = await book.addSubject('Mathématiques');
      const klass = await book.addClass('CE1-A');
      await book.grade(await book.addTest(klass, maths), await book.addPupil(klass), 18);
      const teacher = await book.addTeacher({ klass, subject: 'Dessin' });

      expect(await read<ClassProgress[]>(teacher, 'my-classes')).toMatchObject([
        { subjectName: 'Dessin', average: null, doneCount: 0, studentCount: 1 },
      ]);
    });

    it('leaves out a class that was removed', async () => {
      const book = await openGradebook();
      const klass = await book.addClass('CE1-A');
      await harness.prisma.class.update({
        where: { id: klass.id },
        data: { deletedAt: new Date() },
      });
      const teacher = await book.addTeacher({ klass, subject: 'Dessin' });

      expect(await read<ClassProgress[]>(teacher, 'my-classes')).toEqual([]);
    });
  });

  describe("the direction's view", () => {
    it('has one row per class of this year, weighed like the report cards', async () => {
      const book = await openGradebook();
      const maths = await book.addSubject('Mathématiques', 5);
      const drawing = await book.addSubject('Dessin', 1);
      const lastYear = await book.addClass('CP-A', LAST_YEAR);
      await book.addPupil(lastYear, { status: 'ALUMNI' });
      const klass = await book.addClass('CP-A');
      const pupils = [await book.addPupil(klass), await book.addPupil(klass)];
      const removed = await book.addPupil(klass, { deletedAt: new Date() });
      await book.addClass('CP-B');
      const [outOf10, outOf20, picture] = [
        await book.addTest(klass, maths, { maxScore: 10 }),
        await book.addTest(klass, maths),
        await book.addTest(klass, drawing),
      ];
      // Maths: 4, 8 and 12 out of 20 → 8. Drawing: 17.5.
      await book.grade(outOf10, pupils[0]!, 2);
      await book.grade(outOf10, pupils[1]!, 4);
      await book.grade(outOf20, pupils[0]!, 12);
      await book.grade(picture, pupils[1]!, 17.5);
      await book.grade(picture, removed, 0);

      expect(await read<ClassPerformance[]>(book.director, 'admin-perf')).toMatchObject([
        {
          className: 'CP-A',
          period: { name: 'Trimestre 1' },
          overall: 9.58,
          topSubject: 'Dessin 17,50',
          studentCount: 2,
        },
        { className: 'CP-B', overall: null, topSubject: '', studentCount: 0 },
      ]);
    });
  });
});
