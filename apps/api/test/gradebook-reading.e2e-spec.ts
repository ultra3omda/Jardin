/**
 * Reading the gradebook: the list of tests (GET /evaluations), the grade sheet
 * of a class (GET /evaluations/grid) and one test (GET /evaluations/:id).
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import type { Class, Student, Subject, User } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';
import { dayFromToday, Gradebook, LAST_YEAR, THIS_YEAR } from './support/gradebook';

interface ListedTest {
  id: string;
  title: string;
  className: string;
  subjectName: string;
  gradePeriodName: string;
  schoolYear: string;
  isPeriodClosed: boolean;
  gradeCount: number;
}

interface SheetPupil {
  id: string;
  leftClass: boolean;
}

interface Sheet {
  className: string;
  schoolYear: string;
  period: { id: string; name: string; isClosed: boolean } | null;
  periods: { id: string }[];
  canEdit: boolean;
  pupils: SheetPupil[];
  evaluations: {
    id: string;
    subjectName: string;
    grades: { studentId: string; score: number }[];
  }[];
}

describe('Reading the gradebook (e2e)', () => {
  let harness: AccountsHarness;
  let book: Gradebook;
  let klass: Class;
  let maths: Subject;
  const books: Gradebook[] = [];

  async function openGradebook(): Promise<Gradebook> {
    const opened = await Gradebook.open(harness);
    books.push(opened);
    return opened;
  }

  async function read<T>(user: User, path: string): Promise<T> {
    const res = await (await book.as(user))('get', path);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body as T;
  }

  beforeAll(async () => {
    harness = await AccountsHarness.start('gradebook-reading');
  });

  beforeEach(async () => {
    book = await openGradebook();
    klass = await book.addClass('CP-A');
    maths = await book.addSubject('Mathématiques');
  });

  afterAll(async () => {
    for (const opened of books) await opened.clear();
    await harness?.stop();
  });

  describe('the list of tests', () => {
    const list = (user: User, query = '') =>
      read<{ items: ListedTest[]; total: number; page: number; pageSize: number }>(
        user,
        `evaluations${query}`,
      );

    it('says everything a row shows: class, subject, term, and the grades at stake', async () => {
      const test = await book.addTest(klass, maths, { title: 'Contrôle 1' });
      await book.grade(test, await book.addPupil(klass), 12);
      await book.close(book.term1);

      const { items } = await list(book.director);

      expect(items).toMatchObject([
        {
          id: test.id,
          title: 'Contrôle 1',
          className: 'CP-A',
          subjectName: 'Mathématiques',
          gradePeriodName: 'Trimestre 1',
          schoolYear: THIS_YEAR,
          isPeriodClosed: true,
          gradeCount: 1,
        },
      ]);
    });

    it('comes page by page, the latest tests first, with the real total', async () => {
      for (let n = 1; n <= 27; n += 1) {
        await book.addTest(klass, maths, { title: `Test ${n}`, date: dayFromToday(n - 60) });
      }

      const first = await list(book.director);
      const second = await list(book.director, '?page=2');

      expect(first).toMatchObject({ total: 27, page: 1, pageSize: 25 });
      expect(first.items).toHaveLength(25);
      expect(first.items[0]?.title).toBe('Test 27');
      expect(second.items.map(({ title }) => title)).toEqual(['Test 2', 'Test 1']);
      const res = await (await book.as(book.director))('get', 'evaluations?pageSize=5000');
      expect(res.status).toBe(400);
    });

    it('is about the current school year, unless a past class or term is asked for', async () => {
      const past = await book.addTerm();
      const lastYearClass = await book.addClass('CP-A', LAST_YEAR);
      await book.addTest(lastYearClass, maths, { title: 'Ancien', gradePeriodId: past.id });
      await book.addTest(klass, maths, { title: 'Nouveau' });
      const titles = async (query?: string) =>
        (await list(book.director, query)).items.map(({ title }) => title);

      expect(await titles()).toEqual(['Nouveau']);
      expect(await titles(`?classId=${lastYearClass.id}`)).toEqual(['Ancien']);
      expect(await titles(`?gradePeriodId=${past.id}`)).toEqual(['Ancien']);
      expect(await titles(`?schoolYear=${LAST_YEAR}`)).toEqual(['Ancien']);
    });

    it('shows a teacher the classes in their charge, and staff the whole school', async () => {
      const other = await book.addClass('CM2-B');
      await book.addTest(klass, maths, { title: 'Le mien' });
      await book.addTest(other, maths, { title: 'Un autre' });
      const teacher = await book.addTeacher({ klass, subject: maths.name });
      const staff = await harness.createAccount(book.tenantId, 'STAFF');

      expect((await list(teacher)).items.map(({ title }) => title)).toEqual(['Le mien']);
      expect((await list(teacher, `?classId=${other.id}`)).items).toEqual([]);
      expect((await list(staff)).total).toBe(2);
    });

    it('leaves out the tests of a class that was removed', async () => {
      const mistake = await book.addClass('CE2-C');
      await book.addTest(mistake, maths, { title: 'Sans classe' });
      await book.addTest(klass, maths, { title: 'Le mien' });
      const teacher = await book.addTeacher({ klass: mistake, subject: maths.name });
      await harness.prisma.class.update({
        where: { id: mistake.id },
        data: { deletedAt: new Date() },
      });

      expect(await list(book.director)).toMatchObject({ total: 1, items: [{ title: 'Le mien' }] });
      expect(await list(teacher)).toMatchObject({ total: 0, items: [] });
    });
  });

  describe('the grade sheet of a class', () => {
    const sheet = (user: User, classId = klass.id, term?: string) =>
      read<Sheet>(
        user,
        `evaluations/grid?classId=${classId}${term ? `&gradePeriodId=${term}` : ''}`,
      );
    const ids = (pupils: SheetPupil[]) => pupils.map(({ id }) => id);

    it('opens on the current term with its pupils, tests and grades in one answer', async () => {
      const pupil = await book.addPupil(klass);
      const test = await book.addTest(klass, maths);
      await book.addTest(klass, maths, { gradePeriodId: book.term2.id });
      await book.grade(test, pupil, 13.5);

      const answer = await sheet(book.director);

      expect(answer).toMatchObject({
        className: 'CP-A',
        schoolYear: THIS_YEAR,
        period: { id: book.term1.id, name: 'Trimestre 1', isClosed: false },
        canEdit: true,
        pupils: [{ id: pupil.id, leftClass: false }],
        evaluations: [
          {
            id: test.id,
            subjectName: 'Mathématiques',
            grades: [{ studentId: pupil.id, score: 13.5 }],
          },
        ],
      });
      expect(answer.periods.map(({ id }) => id)).toEqual([
        book.term1.id,
        book.term2.id,
        book.term3.id,
      ]);
    });

    it('keeps the pupils of a class that was renamed', async () => {
      const pupil = await book.addPupil(klass);
      await harness.prisma.class.update({ where: { id: klass.id }, data: { name: 'CP Jasmin' } });

      expect(ids((await sheet(book.director)).pupils)).toEqual([pupil.id]);
    });

    describe('one year later', () => {
      let past: string;
      let lastYearClass: Class;
      let moved: Student;
      let graduate: Student;

      beforeEach(async () => {
        past = (await book.addTerm()).id;
        lastYearClass = await book.addClass('CP-A', LAST_YEAR);
        moved = await book.addPupil(await book.addClass('CE1-A'), { lastName: 'Ayari' });
        graduate = await book.addPupil(null, {
          lastName: 'Zribi',
          classroom: 'CP-A',
          status: 'ALUMNI',
        });
        const test = await book.addTest(lastYearClass, maths, { gradePeriodId: past });
        await book.grade(test, moved, 11);
        await book.grade(test, graduate, 17);
        await book.addPupil(klass, { lastName: 'Nouveau' });
      });

      it("lists last year's pupils with their marks, not those of the class of the same name", async () => {
        const answer = await sheet(book.director, lastYearClass.id);

        expect(answer).toMatchObject({ period: { id: past }, schoolYear: LAST_YEAR });
        expect(answer.pupils).toMatchObject([
          { id: moved.id, leftClass: true },
          { id: graduate.id, leftClass: true },
        ]);
      });
    });

    it('still shows the marks of a pupil who changed class, but not those of a removed one', async () => {
      const [stays, leaves, removed] = [
        await book.addPupil(klass, { lastName: 'Aloui' }),
        await book.addPupil(klass, { lastName: 'Ben Salah' }),
        await book.addPupil(klass, { lastName: 'Chebbi' }),
      ];
      const test = await book.addTest(klass, maths);
      for (const pupil of [stays, leaves, removed]) await book.grade(test, pupil, 10);
      await harness.prisma.student.update({
        where: { id: leaves.id },
        data: { classId: (await book.addClass('CP-B')).id, classroom: 'CP-B' },
      });
      await harness.prisma.student.update({
        where: { id: removed.id },
        data: { deletedAt: new Date() },
      });

      const answer = await sheet(book.director);

      expect(answer.pupils).toMatchObject([
        { id: stays.id, leftClass: false },
        { id: leaves.id, leftClass: true },
      ]);
      expect(answer.evaluations[0]?.grades.map(({ studentId }) => studentId).sort()).toEqual(
        [stays.id, leaves.id].sort(),
      );
    });

    it('says who can write in it: not staff, not another teacher, nobody once closed', async () => {
      const mine = await book.addTeacher({ klass, subject: maths.name });
      const another = await book.addTeacher();
      const staff = await harness.createAccount(book.tenantId, 'STAFF');
      const canEdit = async (user: User) => (await sheet(user)).canEdit;

      expect(await canEdit(mine)).toBe(true);
      expect(await canEdit(another)).toBe(false);
      expect(await canEdit(staff)).toBe(false);
      await book.close(book.term1);
      expect(await canEdit(mine)).toBe(false);
      expect(await canEdit(book.director)).toBe(false);
    });

    it('brings back a test that was filed in a term of another year', async () => {
      const past = await book.addTerm({ startDate: dayFromToday(-250) });
      const lost = await book.addTest(klass, maths, { gradePeriodId: past.id });

      const answer = await sheet(book.director, klass.id, past.id);

      expect(answer.evaluations.map(({ id }) => id)).toEqual([lost.id]);
    });

    it('is not readable from another school', async () => {
      const elsewhere = await openGradebook();
      const theirs = await elsewhere.addClass('CP-A');
      const call = await book.as(book.director);

      for (const path of [
        `evaluations/grid?classId=${theirs.id}`,
        `evaluations/grid?classId=${klass.id}&gradePeriodId=${elsewhere.term1.id}`,
      ]) {
        expect((await call('get', path)).status).toBe(404);
      }
    });
  });

  it('gives with one test the pupils to grade, and whether this person may', async () => {
    const pupil = await book.addPupil(klass);
    const test = await book.addTest(klass, maths, { title: 'Dictée' });
    await book.grade(test, pupil, 7);

    const answer = await read<{ pupils: SheetPupil[]; canEdit: boolean }>(
      book.director,
      `evaluations/${test.id}`,
    );

    expect(answer).toMatchObject({
      evaluation: { title: 'Dictée', className: 'CP-A', gradePeriodName: 'Trimestre 1' },
      grades: [{ studentId: pupil.id, score: 7 }],
      pupils: [{ id: pupil.id, leftClass: false }],
      canEdit: true,
    });
  });
});
