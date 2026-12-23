/**
 * What the first screen says of the day: register, journal, activities, services
 * and announcements. "Today" is the day at the school, and a day when nothing was
 * recorded says so.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { isoDateIn } from '@ecole-saas/shared';
import { type Class, type Student, type Tenant, TenantType, UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import type { DashboardOverviewDto } from '../src/dashboard/dto/dashboard.dto';
import { SchoolDay } from './support/school-day';
import { type Account, SchoolHarness } from './support/school-harness';

const TUNIS = 'Africa/Tunis';
const NOTHING_RECORDED = { present: null, absent: null, late: null, excused: null };

describe('Dashboard of the day (e2e)', () => {
  let harness: SchoolHarness;

  beforeAll(async () => {
    harness = await SchoolHarness.start('dashboard-today');
  });

  afterAll(async () => {
    await harness?.stop();
  });

  async function open(overrides: Parameters<SchoolHarness['openSchool']>[0] = {}) {
    const school = await harness.openSchool(overrides);
    const director = await harness.account(school, UserRole.SCHOOL_ADMIN);
    return { school, director, day: new SchoolDay(harness.prisma, school, director.user) };
  }

  async function overview(reader: Account): Promise<DashboardOverviewDto> {
    const res = await harness.as(reader).get('/api/dashboard/overview');
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body as DashboardOverviewDto;
  }

  describe('the register', () => {
    let school: Tenant;
    let director: Account;
    let day: SchoolDay;
    let classA: Class;
    let classB: Class;

    beforeAll(async () => {
      ({ school, director, day } = await open());
      classA = await harness.addClass(school, { name: 'CP-A' });
      classB = await harness.addClass(school, { name: 'CP-B' });
    });

    it('says that nobody was marked today rather than showing the last register', async () => {
      const pupil = await harness.addPupil(school, classA);
      await day.mark(pupil, 'ABSENT', -3);

      const seen = await overview(director);

      expect(seen.today).toBe(isoDateIn(TUNIS));
      expect(seen.attendanceTaken).toBe(false);
      expect(seen.attendanceRate).toBeNull();
      expect(seen.presentToday).toBeNull();
      expect(seen.todayAttendance).toEqual(NOTHING_RECORDED);
      expect(seen.absentStudents).toEqual([]);
      expect(seen.classesMarked).toBe(0);
    });

    it('counts the pupils of today, a late one being at school', async () => {
      const add = (firstName: string) => harness.addPupil(school, classB, { firstName });
      const [here, late, away, excused, gone] = [
        await add('Présent'),
        await add('Retard'),
        await add('Absent'),
        await add('Excusé'),
        await add('Parti'),
      ];
      await day.mark(here, 'PRESENT');
      await day.mark(late, 'LATE');
      await day.mark(away, 'ABSENT');
      await day.mark(excused, 'EXCUSED');
      await day.mark(gone, 'ABSENT');
      await harness.prisma.student.update({
        where: { id: gone.id },
        data: { deletedAt: new Date() },
      });

      const seen = await overview(director);

      expect(seen.attendanceTaken).toBe(true);
      expect(seen.todayAttendance).toEqual({ present: 1, absent: 1, late: 1, excused: 1 });
      expect(seen.presentToday).toBe(2);
      expect(seen.attendanceRate).toBe(50);
      expect(seen.absentStudents).toEqual([
        { name: 'Absent Ben Salem', className: 'CP-B', status: 'ABSENT' },
        { name: 'Retard Ben Salem', className: 'CP-B', status: 'LATE' },
        { name: 'Excusé Ben Salem', className: 'CP-B', status: 'EXCUSED' },
      ]);
      // Half of the school has not been called yet: the figures above are not the whole school.
      expect(seen.classesMarked).toBe(1);
      expect(seen.classesCount).toBe(2);
    });

    it('gives a teacher their classes only, and a parent their children only', async () => {
      const teacher = await harness.account(school, UserRole.TEACHER);
      await harness.assignTeacher(teacher, classA);
      const parent = await harness.account(school, UserRole.PARENT);
      const child = await harness.addPupil(school, classB, { firstName: 'Sana' });
      await harness.linkParent(parent, child);
      await day.mark(child, 'PRESENT');

      expect((await overview(teacher)).attendanceTaken).toBe(false);
      expect((await overview(parent)).todayAttendance).toEqual({
        present: 1,
        absent: 0,
        late: 0,
        excused: 0,
      });
    });

    // Whatever the hour, one of these two is on another day than Tunis.
    it.each(['Pacific/Kiritimati', 'Pacific/Pago_Pago'])(
      'takes the day of the school: %s',
      async (timezone) => {
        const far = await open({ timezone });
        const pupil = await harness.addPupil(far.school, await harness.addClass(far.school));
        await far.day.mark(pupil, 'PRESENT');

        const seen = await overview(far.director);

        expect(seen.today).toBe(isoDateIn(timezone));
        expect(seen.presentToday).toBe(1);
      },
    );
  });

  describe('a nursery', () => {
    let school: Tenant;
    let director: Account;
    let day: SchoolDay;
    let group: Class;
    let child: Student;
    let other: Student;

    beforeAll(async () => {
      ({ school, director, day } = await open({ type: TenantType.KINDERGARTEN }));
      group = await harness.addClass(school, { name: 'Papillons' });
      const elsewhere = await harness.addClass(school, { name: 'Coccinelles' });
      child = await harness.addPupil(school, group);
      other = await harness.addPupil(school, elsewhere, { firstName: 'Omar' });
      await day.writeJournal(child, { photoUrl: 'https://files.example/photo.jpg' });
      await day.writeJournal(child, {
        photoUrl: 'https://files.example/veille.jpg',
        date: day.day(-1),
      });
      await day.writeJournal(other);
      await day.plan({ classId: group.id });
      await day.plan({ classId: elsewhere.id });
      await day.plan({ classId: group.id, scheduledAt: day.noon(-1) });
      await day.plan({ classId: group.id, scheduledAt: null });
      await day.plan({ classId: group.id, deletedAt: new Date() });
    });

    it('counts the entries, the photos and the activities of today', async () => {
      const seen = await overview(director);

      expect(seen.journalToday).toBe(2);
      expect(seen.photosToday).toBe(1);
      expect(seen.activitiesToday).toBe(2);
    });

    it('tells a parent and an educator only about their children', async () => {
      const parent = await harness.account(school, UserRole.PARENT);
      await harness.linkParent(parent, other);
      const educator = await harness.account(school, UserRole.TEACHER);
      await harness.assignTeacher(educator, group);

      expect(await overview(parent)).toMatchObject({
        journalToday: 1,
        photosToday: 0,
        activitiesToday: 1,
      });
      expect(await overview(educator)).toMatchObject({
        journalToday: 1,
        photosToday: 1,
        activitiesToday: 1,
      });
    });

    it('has no grade to show, and leaves the journal to those who may open it', async () => {
      const staff = await harness.account(school, UserRole.STAFF);

      expect(await overview(director)).toMatchObject({
        averageGrade: null,
        averageTerm: null,
        recentGrades: [],
      });
      expect(await overview(staff)).toMatchObject({
        journalToday: null,
        photosToday: null,
        activitiesToday: null,
      });
    });
  });

  it('gives the staff what waits for them today, and nobody else', async () => {
    const { school, director, day } = await open();
    const staff = await harness.account(school, UserRole.STAFF);
    const group = await harness.addClass(school);
    const [first, second, third] = [
      await harness.addPupil(school, group),
      await harness.addPupil(school, group),
      await harness.addPupil(school, group),
    ];
    await day.bookMeal(first);
    await day.bookMeal(second, { status: 'SERVED' });
    await day.bookMeal(third, { status: 'CANCELLED' });
    await day.bookMeal(first, { date: day.day(1) });
    await day.bookMeal(await harness.addPupil(school, group, { status: 'ALUMNI' }));
    await day.addBus();
    await day.addBus({ status: 'INACTIVE' });
    await day.addBus({ deletedAt: new Date() });
    await day.treat(first);
    await day.treat(first, { visitedAt: day.noon(-1) });
    await day.treat(second, { deletedAt: new Date() });

    expect(await overview(staff)).toMatchObject({
      canteenToday: 2,
      busesActive: 1,
      infirmaryToday: 1,
    });
    expect(await overview(await harness.account(school, UserRole.PARENT))).toMatchObject({
      canteenToday: null,
      busesActive: null,
      infirmaryToday: null,
    });
    expect((await overview(director)).infirmaryToday).toBeNull();
  });

  it('announces only what is published and meant for the reader', async () => {
    const { school, director, day } = await open();
    await day.announce('Pour tous');
    await day.announce('Pour les parents', { audience: 'PARENTS' });
    await day.announce('Pour les enseignants', { audience: 'TEACHERS' });
    await day.announce('Pour le personnel', { audience: 'STAFF' });
    await day.announce('Demain', { publishAt: day.noon(2) });
    await day.announce('Retirée', { deletedAt: new Date() });
    const titlesFor = async (role: UserRole) =>
      (await overview(await harness.account(school, role))).announcements
        .map(({ title }) => title)
        .sort();

    expect(await titlesFor(UserRole.PARENT)).toEqual(['Pour les parents', 'Pour tous']);
    expect(await titlesFor(UserRole.TEACHER)).toEqual(['Pour les enseignants', 'Pour tous']);
    expect(await titlesFor(UserRole.STAFF)).toEqual(['Pour le personnel', 'Pour tous']);
    const all = (await overview(director)).announcements.map(({ title }) => title);
    expect(all).toHaveLength(3);
    expect(all).not.toContain('Demain');
  });
});
