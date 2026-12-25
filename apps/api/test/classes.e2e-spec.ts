/**
 * Classes: renaming one, correcting its year, deleting it, giving it a teacher,
 * and what a parent may see of it.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { currentSchoolYear, schoolYearFrom } from '@ecole-saas/shared';
import { createId } from '@paralleldrive/cuid2';
import {
  type Class,
  type Student,
  StudentStatus,
  type Tenant,
  TenantType,
  UserRole,
} from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { type Account, SchoolHarness } from './support/school-harness';

const THIS_YEAR = currentSchoolYear();
const NEXT_YEAR = schoolYearFrom(THIS_YEAR, 1);

describe('Classes (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let direction: Account;
  let cpA: Class;

  beforeAll(async () => {
    harness = await SchoolHarness.start('classes');
  });

  beforeEach(async () => {
    school = await harness.openSchool();
    direction = await harness.account(school, UserRole.SCHOOL_ADMIN);
    cpA = await harness.addClass(school, { name: 'CP-A' });
  });

  afterAll(async () => {
    await harness.stop();
  });

  describe('renaming', () => {
    it('keeps the pupils in the class and copies the new name on their files', async () => {
      const lastYear = await harness.addClass(school, {
        name: 'CP-A',
        schoolYear: schoolYearFrom(THIS_YEAR, -1),
      });
      const pupil = await harness.addPupil(school, cpA);
      const former = await harness.addPupil(school, lastYear);

      await change(cpA, { name: ' CP Jasmin ' }).expect(200);

      expect(await reload(pupil)).toMatchObject({ classId: cpA.id, classroom: 'CP Jasmin' });
      expect((await reload(former)).classroom).toBe('CP-A');
    });

    it('refuses a name another class of the year already has', async () => {
      await harness.addClass(school, { name: 'CP-B' });

      const { body } = await change(cpA, { name: 'CP-B' }).expect(409);

      expect(body).toMatchObject({ code: 'CLASS_ALREADY_EXISTS' });
      expect(body.message).toContain('CP-B');
    });
  });

  describe('school year', () => {
    it('can be corrected while nothing has been recorded in the class', async () => {
      const { body } = await change(cpA, { schoolYear: NEXT_YEAR }).expect(200);

      expect(body.schoolYear).toBe(NEXT_YEAR);
    });

    it.each(['evaluation', 'attendance'] as const)(
      'is locked as soon as the class has an %s',
      async (record) => {
        const pupil = await harness.addPupil(school, cpA);
        await (record === 'evaluation' ? addEvaluation() : addAttendance(pupil));

        const { body } = await change(cpA, { schoolYear: NEXT_YEAR }).expect(409);

        expect(body).toMatchObject({ code: 'CLASS_YEAR_LOCKED', message: expect.any(String) });
        await change(cpA, { schoolYear: THIS_YEAR, level: 'CE1' }).expect(200);
      },
    );

    it.each(['2026-2028', '2026-2025', '2026'])('refuses the impossible year %s', async (year) => {
      await change(cpA, { schoolYear: year }).expect(400);
      await add({ name: 'CE1-A', level: 'CE1', schoolYear: year }).expect(400);
    });
  });

  describe('deletion', () => {
    it('is refused while the class has pupils, and says what to do', async () => {
      await harness.addPupil(school, cpA);
      await harness.addPupil(school, cpA);
      await harness.addPupil(school, cpA, { deletedAt: new Date() });

      const { body } = await remove(cpA).expect(409);

      expect(body).toMatchObject({ code: 'CLASS_NOT_EMPTY', studentCount: 2 });
      expect(body.message).toMatch(/élèves encore dans cette classe : 2\./i);
      expect(await names()).toEqual(['CP-A']);
    });

    it('frees the name, with a class that starts empty', async () => {
      const teacher = await harness.account(school, UserRole.TEACHER);
      await harness.assignTeacher(teacher, cpA);

      await remove(cpA).expect(204);
      const { body } = await add({ name: 'CP-A', level: 'CP', schoolYear: THIS_YEAR }).expect(201);

      expect(body.id).not.toBe(cpA.id);
      const detail = await harness.as(direction).get(`/api/classes/${body.id}`).expect(200);
      expect(detail.body).toMatchObject({ name: 'CP-A', teachers: [], timeSlots: [] });
      expect(await names()).toEqual(['CP-A']);
    });

    it('frees the name of a class deleted before names were freed', async () => {
      await harness.prisma.class.update({ where: { id: cpA.id }, data: { deletedAt: new Date() } });
      const cpB = await harness.addClass(school, { name: 'CP-B' });

      await add({ name: 'CP-A', level: 'CP', schoolYear: THIS_YEAR }).expect(201);
      await remove(cpB).expect(204);

      expect(await names()).toEqual(['CP-A']);
    });

    it('refuses to create a class that already exists', async () => {
      const { body } = await add({ name: 'CP-A', level: 'CP', schoolYear: THIS_YEAR }).expect(409);

      expect(body).toMatchObject({ code: 'CLASS_ALREADY_EXISTS' });
    });
  });

  it('counts the pupils of today only', async () => {
    await harness.addPupil(school, cpA);
    await harness.addPupil(school, cpA, { status: StudentStatus.ALUMNI });
    await harness.addPupil(school, cpA, { deletedAt: new Date() });

    const { body } = await harness.as(direction).get('/api/classes').expect(200);

    expect(body.items[0].studentCount).toBe(1);
  });

  describe('teacher of a class', () => {
    it.each([
      [TenantType.KINDERGARTEN, 'Éducatrice du groupe'],
      [TenantType.PRIMARY_SCHOOL, 'Enseignant principal'],
    ])('can be given without a subject in a %s', async (type, subject) => {
      const place = await harness.openSchool({ type });
      const admin = await harness.account(place, UserRole.SCHOOL_ADMIN);
      const teacher = await harness.account(place, UserRole.TEACHER);
      const group = await harness.addClass(place, { name: 'Papillons', level: 'PS' });

      const { body } = await harness
        .as(admin)
        .post(`/api/classes/${group.id}/teachers`)
        .send({ teacherUserId: teacher.user.id, isMainTeacher: true })
        .expect(201);

      expect(body).toMatchObject({ subject, isMainTeacher: true });
      const mine = await harness.as(teacher).get('/api/classes?mine=true').expect(200);
      expect(mine.body.items).toMatchObject([{ id: group.id }]);
    });

    it('still stands for the direction once their account is closed, not for the others', async () => {
      const [gone, colleague] = await Promise.all([
        harness.account(school, UserRole.TEACHER, { lastName: 'Gharbi' }),
        harness.account(school, UserRole.TEACHER, { lastName: 'Zouari' }),
      ]);
      await harness.assignTeacher(gone, cpA, 'Maths');
      await addLesson(gone);
      await harness.as(direction).delete(`/api/users/teachers/${gone.user.id}`).expect(204);

      const forDirection = await harness.as(direction).get(`/api/classes/${cpA.id}`).expect(200);
      expect(forDirection.body.teachers).toMatchObject([
        { subject: 'Maths', teacher: { lastName: 'Gharbi', isActive: false } },
      ]);
      expect(forDirection.body.timeSlots).toMatchObject([
        { subject: 'Maths', teacher: { lastName: 'Gharbi', isActive: false } },
      ]);

      const forColleague = await harness.as(colleague).get(`/api/classes/${cpA.id}`).expect(200);
      expect(forColleague.body.teachers).toEqual([]);
      expect(forColleague.body.timeSlots).toMatchObject([{ subject: 'Maths', teacher: null }]);
      expect(JSON.stringify(forColleague.body)).not.toContain('Gharbi');
    });

    it('leaves lessons to hand over, which the list counts for the direction alone', async () => {
      const [gone, colleague] = await Promise.all([
        harness.account(school, UserRole.TEACHER),
        harness.account(school, UserRole.TEACHER),
      ]);
      const cpB = await harness.addClass(school, { name: 'CP-B' });
      await addLesson(gone);
      await harness.as(direction).delete(`/api/users/teachers/${gone.user.id}`).expect(204);

      const forDirection = await harness.as(direction).get('/api/classes').expect(200);
      expect(forDirection.body.items).toMatchObject([
        { id: cpA.id, lessonsToReassign: 1 },
        { id: cpB.id, lessonsToReassign: 0 },
      ]);

      const forColleague = await harness.as(colleague).get('/api/classes').expect(200);
      expect(forColleague.body.items).toHaveLength(2);
      expect(JSON.stringify(forColleague.body)).not.toContain('lessonsToReassign');
    });
  });

  describe('for a parent', () => {
    let parent: Account;

    beforeEach(async () => {
      const teacher = await harness.account(school, UserRole.TEACHER, { lastName: 'Gharbi' });
      await harness.assignTeacher(teacher, cpA);
      await addLesson(teacher);
      parent = await harness.account(school, UserRole.PARENT);
      await harness.linkParent(parent, await harness.addPupil(school, cpA));
    });

    it('lists only the classes of their children, whatever the request asks for', async () => {
      const cpB = await harness.addClass(school, { name: 'CP-B' });
      const archived = await harness.addPupil(school, cpB, { deletedAt: new Date() });
      await harness.linkParent(parent, archived);

      for (const query of ['', '?mine=true', '?mine=false']) {
        const { body } = await harness.as(parent).get(`/api/classes${query}`).expect(200);
        expect(body.items.map((item: { name: string }) => item.name)).toEqual(['CP-A']);
        expect(body.total).toBe(1);
      }
      await harness.as(parent).get(`/api/classes/${cpB.id}`).expect(404);
    });

    it('names the teachers of the class, without their address', async () => {
      const { body } = await harness.as(parent).get(`/api/classes/${cpA.id}`).expect(200);

      expect(body.teachers[0].teacher).toMatchObject({ lastName: 'Gharbi' });
      expect(body.timeSlots[0].teacher).toMatchObject({ lastName: 'Gharbi' });
      expect(body.teachers[0].teacher).not.toHaveProperty('email');
      expect(body.timeSlots[0].teacher).not.toHaveProperty('email');
    });
  });

  it('never reads, renames or deletes a class of another school', async () => {
    const elsewhere = await harness.openSchool();
    const foreign = await harness.addClass(elsewhere, { name: 'CP-A' });

    await harness.as(direction).get(`/api/classes/${foreign.id}`).expect(404);
    await change(foreign, { name: 'Volée' }).expect(404);
    await remove(foreign).expect(404);

    const kept = await harness.prisma.class.findUniqueOrThrow({ where: { id: foreign.id } });
    expect(kept).toEqual(foreign);
  });

  // ── Helpers ────────────────────────────────────────────────────────────────

  function add(data: object) {
    return harness.as(direction).post('/api/classes').send(data);
  }

  function change(schoolClass: Class, data: object) {
    return harness.as(direction).patch(`/api/classes/${schoolClass.id}`).send(data);
  }

  function remove(schoolClass: Class) {
    return harness.as(direction).delete(`/api/classes/${schoolClass.id}`);
  }

  async function names(): Promise<string[]> {
    const { body } = await harness.as(direction).get('/api/classes').expect(200);
    return (body.items as { name: string }[]).map((item) => item.name);
  }

  function reload(pupil: Student): Promise<Student> {
    return harness.prisma.student.findUniqueOrThrow({ where: { id: pupil.id } });
  }

  async function addLesson(teacher: Account): Promise<void> {
    await harness.prisma.timeSlot.create({
      data: {
        id: createId(),
        tenantId: school.id,
        classId: cpA.id,
        teacherUserId: teacher.user.id,
        dayOfWeek: 1,
        periodStart: '08:00',
        periodEnd: '09:00',
        subject: 'Maths',
      },
    });
  }

  async function addEvaluation(): Promise<void> {
    const period = await harness.prisma.gradePeriod.create({
      data: {
        id: createId(),
        tenantId: school.id,
        schoolYear: THIS_YEAR,
        name: 'Trimestre 1',
        startDate: new Date(`${THIS_YEAR.slice(0, 4)}-09-15`),
        endDate: new Date(`${THIS_YEAR.slice(0, 4)}-12-20`),
      },
    });
    const subject = await harness.prisma.subject.create({
      data: { id: createId(), tenantId: school.id, name: 'Maths', levels: ['CP'] },
    });
    await harness.prisma.evaluation.create({
      data: {
        id: createId(),
        tenantId: school.id,
        classId: cpA.id,
        subjectId: subject.id,
        gradePeriodId: period.id,
        createdById: direction.user.id,
        title: 'Contrôle',
        date: new Date(),
        maxScore: 20,
      },
    });
  }

  async function addAttendance(pupil: Student): Promise<void> {
    await harness.prisma.attendance.create({
      data: {
        id: createId(),
        tenantId: school.id,
        classId: cpA.id,
        studentId: pupil.id,
        date: new Date(),
        status: 'ABSENT',
        recordedById: direction.user.id,
      },
    });
  }
});
