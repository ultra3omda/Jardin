/**
 * The figures of the year on the first screen: pupils, classes, averages, work
 * that waits for a teacher, unpaid invoices. Each role gets those it is entitled
 * to, about the people it is in charge of.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { createId } from '@paralleldrive/cuid2';
import { type Class, StudentStatus, type Subject, type User, UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { DashboardOverviewDto } from '../src/dashboard/dto/dashboard.dto';
import { AccountsHarness } from './support/accounts-harness';
import { dayFromToday, Gradebook, LAST_YEAR } from './support/gradebook';
import { SchoolDay } from './support/school-day';

const NO_INVOICE_FIGURE = {
  pendingPayments: null,
  amountDue: null,
  overduePayments: null,
  overdueAmount: null,
};

/** 1 is Monday, 7 is Sunday. */
const isoWeekday = (day: Date): number => day.getUTCDay() || 7;

describe('Dashboard of the year (e2e)', () => {
  let harness: AccountsHarness;

  beforeAll(async () => {
    harness = await AccountsHarness.start('dashboard-figures');
  });

  afterAll(async () => {
    await harness?.stop();
  });

  async function overview(reader: User): Promise<DashboardOverviewDto> {
    const { accessToken } = await harness.login(reader);
    const res = await harness.http
      .get('/api/dashboard/overview')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body as DashboardOverviewDto;
  }

  describe('grades', () => {
    let book: Gradebook;
    let klass: Class;
    let maths: Subject;
    let french: Subject;

    beforeAll(async () => {
      book = await Gradebook.open(harness);
      klass = await book.addClass('CP-A');
      maths = await book.addSubject('Mathématiques', 3);
      french = await book.addSubject('Français', 1);
      const pupil = await book.addPupil(klass, { firstName: 'Lina' });

      const lastYear = await book.addTerm();
      const oldClass = await book.addClass('CP-A', LAST_YEAR);
      const old = await book.addTest(oldClass, maths, { gradePeriodId: lastYear.id });
      await book.grade(old, pupil, 2);

      await book.grade(await book.addTest(klass, maths, { maxScore: 10 }), pupil, 8);
      await book.grade(await book.addTest(klass, french), pupil, 12);
    });

    it('averages the current term only, weighed like the report cards', async () => {
      const seen = await overview(book.director);

      // (16 x 3 + 12 x 1) / 4: last year's 2/20 plays no part.
      expect(seen.averageGrade).toBe(15);
      expect(seen.averageTerm).toBe('Trimestre 1');
      expect(seen.recentGrades.map(({ subject, score }) => [subject, score])).toEqual([
        ['Français', 12],
        ['Mathématiques', 8],
      ]);
    });

    it('leaves out the pupils who left and the classes that were removed', async () => {
      const left = await book.addPupil(klass, { status: StudentStatus.ALUMNI });
      const erased = await book.addPupil(klass, { deletedAt: new Date() });
      const test = await book.addTest(klass, maths);
      await book.grade(test, left, 0);
      await book.grade(test, erased, 0);
      const removedClass = await book.addClass('CP-Z');
      const moved = await book.addPupil(klass, { firstName: 'Omar' });
      await book.grade(await book.addTest(removedClass, maths), moved, 0);
      await harness.prisma.class.update({
        where: { id: removedClass.id },
        data: { deletedAt: new Date() },
      });

      const seen = await overview(book.director);

      expect(seen.averageGrade).toBe(15);
      expect(seen.recentGrades).toHaveLength(2);
      expect(seen.totalStudents).toBe(2);
      expect(seen.classesCount).toBe(1);
    });

    it('has no average until the terms of the year are there, whatever the last one was', async () => {
      const late = await Gradebook.open(harness);
      await harness.prisma.gradePeriod.deleteMany({ where: { tenantId: late.tenantId } });
      const lastTerm = await late.addTerm();
      const oldClass = await late.addClass('CP-A', LAST_YEAR);
      const test = await late.addTest(oldClass, await late.addSubject('Mathématiques'), {
        gradePeriodId: lastTerm.id,
      });
      await late.grade(test, await late.addPupil(oldClass), 14);

      expect(await overview(late.director)).toMatchObject({
        totalStudents: 1,
        classesCount: 0,
        averageGrade: null,
        averageTerm: null,
        recentGrades: [],
      });
    });

    it('never gives the average of the school to a family', async () => {
      const childless = await harness.createAccount(book.tenantId, UserRole.PARENT);
      const child = await book.addPupil(await book.addClass('CE1-A'), { firstName: 'Sami' });
      const parent = await book.addParentOf(child);

      expect(await overview(childless)).toMatchObject({
        totalStudents: 0,
        averageGrade: null,
        newGrades: 0,
        recentGrades: [],
      });
      expect(await overview(parent)).toMatchObject({ totalStudents: 1, averageGrade: null });
    });

    it('counts for a parent the grades received in the last two weeks', async () => {
      const group = await book.addClass('CE2-A');
      const [child, classmate] = [await book.addPupil(group), await book.addPupil(group)];
      const parent = await book.addParentOf(child);
      const test = await book.addTest(group, maths);
      await book.grade(test, child, 14);
      await book.grade(test, classmate, 9);
      const older = await book.grade(await book.addTest(group, french), child, 11);
      await harness.prisma.grade.update({
        where: { id: older.id },
        data: { createdAt: dayFromToday(-20) },
      });

      const seen = await overview(parent);

      expect(seen.newGrades).toBe(1);
      expect(seen.recentGrades.map(({ score }) => score)).toEqual([14, 11]);
    });
  });

  describe('the work of a teacher', () => {
    let book: Gradebook;
    let mine: Class;
    let maths: Subject;
    let teacher: User;

    beforeAll(async () => {
      book = await Gradebook.open(harness);
      mine = await book.addClass('CM1-A');
      maths = await book.addSubject('Mathématiques');
      const lastYears = await book.addClass('CM1-A', LAST_YEAR);
      const removed = await book.addClass('CM1-Z');
      teacher = await book.addTeacher(
        { klass: mine, subject: 'Mathématiques' },
        { klass: lastYears, subject: 'Mathématiques' },
        { klass: removed, subject: 'Mathématiques' },
      );
      await book.addPupil(mine);
      await book.addPupil(lastYears);
      await book.addPupil(removed);
      await harness.prisma.class.update({
        where: { id: removed.id },
        data: { deletedAt: new Date() },
      });
      await book.addClass('CM2-A');
    });

    it('is about the classes of this year', async () => {
      expect(await overview(teacher)).toMatchObject({ classesCount: 1, totalStudents: 1 });
      expect((await overview(book.director)).classesCount).toBe(2);
    });

    it('counts the tests given where a pupil still has no grade', async () => {
      const [pupil] = await harness.prisma.student.findMany({ where: { classId: mine.id } });
      const french = await book.addSubject('Français');
      const waiting = await book.addTest(mine, maths);
      await book.addTest(mine, maths, { date: dayFromToday(4) });
      // Of a colleague, in another subject.
      await book.addTest(mine, french);
      await book.addTest(mine, french, { createdById: teacher.id });
      await book.grade(await book.addTest(mine, maths), pupil!, 13);

      expect((await overview(teacher)).evalsToGrade).toBe(2);
      expect((await overview(book.director)).evalsToGrade).toBeNull();

      await book.grade(waiting, pupil!, 10);
      expect((await overview(teacher)).evalsToGrade).toBe(1);
    });

    it('counts the tests of every subject for whoever has the whole class', async () => {
      const klass = await book.addClass('CE2-A');
      await book.addPupil(klass);
      await book.addTest(klass, maths);
      await book.addTest(klass, await book.addSubject('Éveil'));
      const homeroom = await book.addTeacher();
      const direction = await book.as(book.director);
      await direction('post', `classes/${klass.id}/teachers`, {
        teacherUserId: homeroom.id,
      }).expect(201);

      expect((await overview(homeroom)).evalsToGrade).toBe(2);
    });

    it('counts the lessons of today', async () => {
      const lesson = (dayOfWeek: number, teacherUserId: string | null, classId = mine.id) =>
        harness.prisma.timeSlot.create({
          data: {
            id: createId(),
            tenantId: book.tenantId,
            classId,
            dayOfWeek,
            periodStart: '08:00',
            periodEnd: '09:00',
            subject: 'Mathématiques',
            teacherUserId,
          },
        });
      const lastYears = await book.addClass('CM1-B', LAST_YEAR);
      await lesson(isoWeekday(dayFromToday(0)), teacher.id);
      await lesson(isoWeekday(dayFromToday(1)), teacher.id);
      await lesson(isoWeekday(dayFromToday(0)), null);
      await lesson(isoWeekday(dayFromToday(0)), teacher.id, lastYears.id);

      expect((await overview(teacher)).todayLessons).toBe(1);
    });

    it('holds nothing for a teacher without a class', async () => {
      const newcomer = await harness.createAccount(book.tenantId, UserRole.TEACHER);

      expect(await overview(newcomer)).toMatchObject({
        totalStudents: 0,
        classesCount: 0,
        averageGrade: null,
        evalsToGrade: 0,
        todayLessons: 0,
        recentGrades: [],
      });
    });
  });

  describe('unpaid invoices', () => {
    let book: Gradebook;
    let child: Awaited<ReturnType<Gradebook['addPupil']>>;

    beforeAll(async () => {
      book = await Gradebook.open(harness);
      const klass = await book.addClass('CP-A');
      child = await book.addPupil(klass);
      const day = new SchoolDay(
        harness.prisma,
        { id: book.tenantId, timezone: 'Africa/Tunis' },
        book.director,
      );
      for (let month = 1; month <= 4; month += 1) await day.bill(null, '100.500', month * 30);
      // Due today: there is still the whole day to pay it.
      await day.bill(null, '100.500', 0);
      await day.bill(child, '200.250', -1, { paid: '50.125' });
      await day.bill(child, '900.000', -10, { status: 'PAID' });
      await day.bill(child, '900.000', -10, { status: 'CANCELLED' });
    });

    it('calls late only what is past its due day, to the millime', async () => {
      expect(await overview(book.director)).toMatchObject({
        pendingPayments: 6,
        amountDue: 652.625,
        overduePayments: 1,
        overdueAmount: 150.125,
      });
    });

    it('gives a parent the invoices of their children', async () => {
      expect(await overview(await book.addParentOf(child))).toMatchObject({
        pendingPayments: 1,
        amountDue: 150.125,
        overduePayments: 1,
        overdueAmount: 150.125,
      });
    });

    it('keeps the money of the school from those who cannot open the invoices', async () => {
      const staff = await harness.createAccount(book.tenantId, UserRole.STAFF);

      expect(await overview(staff)).toMatchObject(NO_INVOICE_FIGURE);
      expect(await overview(await book.addTeacher())).toMatchObject(NO_INVOICE_FIGURE);
    });

    it('says nothing of another school', async () => {
      const elsewhere = await Gradebook.open(harness);

      expect(await overview(elsewhere.director)).toMatchObject({
        totalStudents: 0,
        classesCount: 0,
        averageGrade: null,
        pendingPayments: 0,
        amountDue: 0,
        overduePayments: 0,
        overdueAmount: 0,
        attendanceTaken: false,
        announcements: [],
      });
    });
  });
});
