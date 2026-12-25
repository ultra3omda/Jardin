/**
 * Report cards: what the direction issues is what families read, for good.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import type { Class, Evaluation, Student, Subject, User } from '@prisma/client';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from 'vitest';

import { BulletinPdfService } from '../src/bulletins/bulletin-pdf.service';
import { AccountsHarness } from './support/accounts-harness';
import { Gradebook, LAST_YEAR } from './support/gradebook';

// Each card is really printed, and a busy machine takes its time.
vi.setConfig({ testTimeout: 20_000 });

// Vitest cannot run the loader of the API, which hides its import() from the compiler. Loaded
// here, the library does not take its seconds from the first test that prints a card.
vi.mock('../src/common/pdf/react-pdf', async (original) => {
  const { withArabic } = await original<typeof import('../src/common/pdf/react-pdf')>();
  const library = await import('@react-pdf/renderer');
  const pdf = withArabic(library as unknown as Parameters<typeof withArabic>[0]);
  return { loadReactPdf: () => pdf };
});

interface ClassCards {
  className: string;
  period: { id: string } | null;
  canIssue: boolean;
  pupils: {
    studentId: string;
    status: string;
    average: number | null;
    issuedAverage: number | null;
    generatedAt: string | null;
  }[];
}

/** The fonts a PDF draws with, without the prefix of those it holds only in part. */
function fontsOf(pdf: Buffer): string[] {
  const names = pdf.toString('latin1').matchAll(/\/BaseFont \/(?:[A-Z]{6}\+)?([\w-]+)/g);
  return [...new Set([...names].map(([, name = '']) => name))].sort();
}

describe('Report cards (e2e)', () => {
  let harness: AccountsHarness;
  let render: MockInstance<BulletinPdfService['render']>;
  let book: Gradebook;
  let klass: Class;
  let maths: Subject;
  let test: Evaluation;
  let pupil: Student;
  let parent: User;

  beforeAll(async () => {
    harness = await AccountsHarness.start('report-cards');
    render = vi.spyOn(harness.moduleRef.get(BulletinPdfService), 'render');
  });

  beforeEach(async () => {
    render.mockClear();
    book = await Gradebook.open(harness);
    klass = await book.addClass('CP-A');
    maths = await book.addSubject('Mathématiques', 4);
    test = await book.addTest(klass, maths);
    pupil = await book.addPupil(klass, { firstName: 'Lina', lastName: 'Aloui' });
    parent = await book.addParentOf(pupil);
    return () => book.clear();
  });

  afterAll(() => harness?.stop());

  const issue = async (who: User, studentId = pupil.id, gradePeriodId = book.term1.id) =>
    (await book.as(who))('post', 'bulletins/generate', { studentId, gradePeriodId });
  const download = async (who: User, studentId = pupil.id, gradePeriodId = book.term1.id) =>
    (await book.as(who))('get', `bulletins/${studentId}/${gradePeriodId}/pdf`);
  const correct = (score: number, studentId = pupil.id) =>
    harness.prisma.grade.updateMany({
      where: { evaluationId: test.id, studentId },
      data: { score },
    });
  /** The cards of the last PDF that was made. */
  const printed = () => [render.mock.calls.at(-1)?.[0]].flat();
  const stored = () => harness.prisma.bulletin.findFirstOrThrow({ where: { studentId: pupil.id } });

  describe('for a family', () => {
    it('exists only once the school has issued it', async () => {
      await book.grade(test, pupil, 6);

      const early = await download(parent);
      await issue(book.director);
      const issued = await download(parent);

      expect(early.status).toBe(404);
      expect(early.body).toMatchObject({
        code: 'BULLETIN_NOT_ISSUED',
        message: expect.stringMatching(/\.$/),
      });
      expect(issued.status).toBe(200);
      expect(issued.headers['content-type']).toContain('application/pdf');
      expect(issued.body.subarray(0, 4).toString()).toBe('%PDF');
    });

    it('is written in Arabic as well as in French', async () => {
      const name = 'مدرسة الأمل';
      await harness.prisma.tenant.update({ where: { id: book.tenantId }, data: { name } });
      const arabic = await book.addSubject('اللغة العربية', 5);
      const sami = await book.addPupil(klass, { firstName: 'سامي', lastName: 'Ben Salah' });
      await book.grade(await book.addTest(klass, arabic), sami, 15);
      await issue(book.director, sami.id);

      const card: Buffer = (await download(await book.addParentOf(sami), sami.id)).body;

      // The built-in fonts of a PDF have no Arabic letter: they would print other signs.
      expect(fontsOf(card)).toEqual(
        expect.arrayContaining([
          'Helvetica',
          'Helvetica-Bold',
          'KlassoArabic-Bold',
          'KlassoArabic-Regular',
        ]),
      );
    });

    it('is listed with the class of its term, and not for a pupil record that was removed', async () => {
      await book.grade(test, pupil, 12);
      const duplicate = await book.addPupil(klass, { firstName: 'Lina', lastName: 'Aloui' });
      await book.grade(test, duplicate, 12);
      const mother = await book.addParentOf(pupil, duplicate);
      await issue(book.director);
      await issue(book.director, duplicate.id);
      await harness.prisma.student.update({
        where: { id: duplicate.id },
        data: { deletedAt: new Date() },
      });
      const next = await book.addClass('CE1-B');
      await harness.prisma.student.update({
        where: { id: pupil.id },
        data: { classId: next.id, classroom: next.name },
      });

      const { body } = await (await book.as(mother))('get', 'bulletins/my-children');

      expect(body).toMatchObject([
        {
          studentId: pupil.id,
          className: 'CE1-B',
          bulletins: [{ gradePeriodName: 'Trimestre 1', className: 'CP-A' }],
        },
      ]);
    });
  });

  describe('once issued', () => {
    it('no longer moves, whatever happens to the grades, the class or the pupil', async () => {
      await book.grade(test, pupil, 12);
      await issue(book.director);
      const { generatedAt } = await stored();
      await correct(18);
      const next = await book.addClass('CE1-B');
      await harness.prisma.student.update({
        where: { id: pupil.id },
        data: { classId: next.id, classroom: next.name, lastName: 'Autre' },
      });

      const staff = await harness.createAccount(book.tenantId, 'STAFF');
      for (const reader of [parent, book.director, await book.addTeacher(), staff]) {
        expect((await download(reader)).status).toBe(200);
        expect(printed()).toMatchObject([
          {
            studentLastName: 'Aloui',
            studentClassroom: 'CP-A',
            overallAverage: 12,
            generatedAt: generatedAt.toISOString(),
            isPreview: false,
          },
        ]);
      }
    });

    it('is issued again after a correction, and what it said before is kept', async () => {
      await book.grade(test, pupil, 12.4);
      await issue(book.director);
      const before = await stored();
      const colleague = await harness.createAccount(book.tenantId, 'SCHOOL_ADMIN');
      await correct(11.8);

      const res = await issue(colleague);

      expect(res.status).toBe(200);
      expect(printed()).toMatchObject([{ overallAverage: 11.8 }]);
      expect((await stored()).generatedById).toBe(colleague.id);
      expect(await book.trail('bulletin')).toMatchObject([
        {
          action: 'bulletin.issued',
          userId: book.director.id,
          metadata: { studentId: pupil.id, gradePeriodId: book.term1.id, overallAverage: 12.4 },
        },
        {
          action: 'bulletin.reissued',
          userId: colleague.id,
          metadata: {
            overallAverage: 11.8,
            previous: {
              overallAverage: 12.4,
              generatedAt: before.generatedAt.toISOString(),
              generatedById: book.director.id,
              subjects: [{ subjectId: maths.id, average: 12.4 }],
            },
          },
        },
      ]);
    });

    it('keeps its date and its author when it is asked for again without any change', async () => {
      await book.grade(test, pupil, 12);
      await issue(book.director);
      const before = await stored();
      const colleague = await harness.createAccount(book.tenantId, 'SCHOOL_ADMIN');

      expect((await issue(colleague)).status).toBe(200);

      expect(await stored()).toEqual(before);
      expect(await book.trail('bulletin')).toHaveLength(1);
    });

    it('answers clearly when what was stored cannot be read', async () => {
      await harness.prisma.bulletin.create({
        data: {
          id: `odd-${pupil.id}`,
          tenantId: book.tenantId,
          studentId: pupil.id,
          gradePeriodId: book.term1.id,
          data: { average: 12 },
          generatedById: book.director.id,
        },
      });

      const res = await download(parent);

      expect(res.status).toBe(409);
      expect(res.body).toMatchObject({ code: 'BULLETIN_UNREADABLE' });
    });
  });

  describe('before it is issued', () => {
    it('can be previewed by the direction and teachers, marked as such, and not by staff', async () => {
      await book.grade(test, pupil, 12);
      const staff = await harness.createAccount(book.tenantId, 'STAFF');

      for (const reader of [book.director, await book.addTeacher()]) {
        expect((await download(reader)).status).toBe(200);
        expect(printed()).toMatchObject([{ overallAverage: 12, isPreview: true }]);
      }
      expect((await download(staff)).body).toMatchObject({ code: 'BULLETIN_NOT_ISSUED' });
      expect(await harness.prisma.bulletin.count({ where: { studentId: pupil.id } })).toBe(0);
    });

    it('has no issue date to give', async () => {
      await book.grade(test, pupil, 12);
      const director = await book.as(book.director);
      const latest = `bulletins/${pupil.id}/${book.term1.id}/latest`;

      const before = await director('get', latest);
      await director('post', 'bulletins/generate', {
        studentId: pupil.id,
        gradePeriodId: book.term1.id,
      });
      const after = await director('get', latest);

      expect(before.status).toBe(404);
      expect(before.body).toMatchObject({ code: 'BULLETIN_NOT_ISSUED' });
      expect(after.body).toMatchObject({
        studentId: pupil.id,
        generatedById: book.director.id,
        generatedAt: expect.any(String) as string,
      });
    });

    it('is never issued empty', async () => {
      const res = await issue(book.director);

      expect(res.status).toBe(400);
      expect(res.body).toMatchObject({ code: 'NO_GRADES_IN_PERIOD' });
      expect(await harness.prisma.bulletin.count({ where: { studentId: pupil.id } })).toBe(0);
    });

    it('carries the class of the term, not the one the pupil is in today', async () => {
      const past = await book.addTerm();
      const lastYearClass = await book.addClass('GS-B', LAST_YEAR);
      const old = await book.addTest(lastYearClass, maths, { gradePeriodId: past.id });
      await book.grade(old, pupil, 15);

      const newcomer = await book.addPupil(klass);

      await issue(book.director, pupil.id, past.id);
      expect(printed()).toMatchObject([{ studentClassroom: 'GS-B', schoolYear: LAST_YEAR }]);

      await download(book.director, newcomer.id, past.id);
      expect(printed()).toMatchObject([{ studentClassroom: '—', isPreview: true }]);
    });
  });

  describe('for a whole class', () => {
    const cards = async (who: User) => {
      const { status, body } = await (await book.as(who))('get', `bulletins?classId=${klass.id}`);
      expect(status, JSON.stringify(body)).toBe(200);
      return body as ClassCards;
    };
    const issueAll = async (studentIds?: string[]) =>
      (await book.as(book.director))('post', 'bulletins/generate-class', {
        classId: klass.id,
        gradePeriodId: book.term1.id,
        studentIds,
      });

    let graded: Student;
    let absent: Student;

    beforeEach(async () => {
      graded = await book.addPupil(klass, { lastName: 'Ben Salah' });
      absent = await book.addPupil(klass, { lastName: 'Chebbi' });
      await book.grade(test, pupil, 12);
      await book.grade(test, graded, 9);
    });

    it('says in one request where each pupil stands in the current term', async () => {
      await issue(book.director);
      await issue(book.director, graded.id);
      await correct(10, graded.id);

      const answer = await cards(book.director);

      expect(answer).toMatchObject({
        className: 'CP-A',
        period: { id: book.term1.id },
        canIssue: true,
        pupils: [
          { studentId: pupil.id, status: 'ISSUED', average: 12, issuedAverage: 12 },
          { studentId: graded.id, status: 'OUTDATED', average: 10, issuedAverage: 9 },
          { studentId: absent.id, status: 'NO_GRADES', average: null, issuedAverage: null },
        ],
      });
      expect(answer.pupils[2]?.generatedAt).toBeNull();
    });

    it('is read-only for teachers and staff, and closed to parents', async () => {
      expect(await cards(await book.addTeacher())).toMatchObject({
        canIssue: false,
        pupils: [{ status: 'READY' }, { status: 'READY' }, { status: 'NO_GRADES' }],
      });
      const call = await book.as(parent);
      expect((await call('get', `bulletins?classId=${klass.id}`)).status).toBe(403);
      const teacher = await book.as(await book.addTeacher({ klass, subject: maths.name }));
      expect((await teacher('post', 'bulletins/generate-class', {})).status).toBe(403);
    });

    it('issues every missing card at once and says who was left out', async () => {
      await issue(book.director);
      const first = await stored();
      await correct(20);

      const { status, body } = await issueAll();

      expect(status).toBe(200);
      expect(body).toMatchObject({
        issued: 1,
        reissued: 0,
        skipped: [{ studentId: absent.id, code: 'NO_GRADES_IN_PERIOD' }],
      });
      // A card already handed out is not replaced behind the director's back.
      expect(await stored()).toEqual(first);
    });

    it('issues again those that are named', async () => {
      await issueAll();
      await correct(20);

      const { body } = await issueAll([pupil.id, graded.id]);

      expect(body).toMatchObject({ issued: 0, reissued: 1, unchanged: 1, skipped: [] });
      expect((await cards(book.director)).pupils.map(({ status }) => status)).toEqual([
        'ISSUED',
        'ISSUED',
        'NO_GRADES',
      ]);
    });

    it('prints every issued card of the class in one file', async () => {
      const call = await book.as(book.director);
      const path = `bulletins/class-pdf?classId=${klass.id}&gradePeriodId=${book.term1.id}`;
      const nothingYet = await call('get', path);
      await issueAll();

      const res = await call('get', path);

      expect(nothingYet.body).toMatchObject({ code: 'BULLETIN_NOT_ISSUED' });
      expect(res.headers['content-type']).toContain('application/pdf');
      expect(printed().map((card) => card?.studentLastName)).toEqual(['Aloui', 'Ben Salah']);
    });

    it('is out of reach from another school', async () => {
      const elsewhere = await Gradebook.open(harness);
      const stranger = await elsewhere.as(elsewhere.director);
      const target = { classId: klass.id, gradePeriodId: book.term1.id };
      await issueAll();

      const answers = [
        await stranger('get', `bulletins?classId=${klass.id}`),
        await stranger(
          'get',
          `bulletins/class-pdf?classId=${klass.id}&gradePeriodId=${book.term1.id}`,
        ),
        await stranger('post', 'bulletins/generate-class', target),
        await stranger('post', 'bulletins/generate', {
          studentId: pupil.id,
          gradePeriodId: elsewhere.term1.id,
        }),
        await stranger('get', `bulletins/${pupil.id}/${book.term1.id}/pdf`),
        await stranger('get', `bulletins/${pupil.id}/${book.term1.id}/latest`),
      ];

      expect(answers.map(({ status }) => status)).toEqual([404, 404, 404, 404, 404, 404]);
      await elsewhere.clear();
    });
  });
});
