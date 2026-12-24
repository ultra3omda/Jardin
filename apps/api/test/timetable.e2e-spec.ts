/**
 * Timetable: a class, a teacher or a room is in one place at a time, a lesson can
 * be corrected, and everybody looks at the current school year first.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { currentSchoolYear, schoolYearFrom } from '@ecole-saas/shared';
import { createId } from '@paralleldrive/cuid2';
import { type Class, type Prisma, type Tenant, type TimeSlot, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { type Account, SchoolHarness } from './support/school-harness';

const THIS_YEAR = currentSchoolYear();
const LAST_YEAR = schoolYearFrom(THIS_YEAR, -1);
const MONDAY = 1;
const SATURDAY = 6;

describe('Timetable (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let direction: Account;
  let teacher: Account;
  let cpA: Class;
  let cpB: Class;

  beforeAll(async () => {
    harness = await SchoolHarness.start('timetable');
  });

  beforeEach(async () => {
    school = await harness.openSchool();
    direction = await harness.account(school, UserRole.SCHOOL_ADMIN);
    teacher = await harness.account(school, UserRole.TEACHER, {
      firstName: 'Mounir',
      lastName: 'Gharbi',
    });
    cpA = await harness.addClass(school, { name: 'CP-A' });
    cpB = await harness.addClass(school, { name: 'CP-B' });
  });

  afterAll(async () => {
    await harness.stop();
  });

  describe('a class', () => {
    it('cannot have two lessons at the same time', async () => {
      const first = await insert(cpA, { subject: 'Maths' });

      const { body } = await add(cpA, { periodStart: '08:30', periodEnd: '09:30' }).expect(409);

      expect(body).toMatchObject({
        code: 'CLASS_ALREADY_HAS_LESSON',
        conflict: {
          slotId: first.id,
          className: 'CP-A',
          subject: 'Maths',
          dayOfWeek: MONDAY,
          periodStart: '08:00',
          periodEnd: '09:00',
        },
      });
      expect(body.message).toBe('CP-A a déjà « Maths » le lundi de 08:00 à 09:00.');
      expect(await lessonsOf(cpA)).toHaveLength(1);
    });

    it('takes one lesson of the two that are typed at the same moment', async () => {
      const answers = await Promise.all([add(cpA, { subject: 'Maths' }), add(cpA)]);

      expect(answers.map(({ status }) => status).sort()).toEqual([201, 409]);
      expect(await lessonsOf(cpA)).toHaveLength(1);
    });

    it.each([
      ['just after', { periodStart: '09:00', periodEnd: '10:00' }],
      ['just before', { periodStart: '07:15', periodEnd: '08:00' }],
      ['on another day', { dayOfWeek: SATURDAY }],
    ])('can have another lesson %s', async (_, when) => {
      await insert(cpA);

      await add(cpA, when).expect(201);
    });
  });

  describe('a teacher', () => {
    it('cannot be in two classes at the same time', async () => {
      await insert(cpA, { subject: 'Maths', teacherUserId: teacher.user.id });

      const { body } = await add(cpB, {
        periodStart: '08:15',
        periodEnd: '08:45',
        teacherUserId: teacher.user.id,
      }).expect(409);

      expect(body).toMatchObject({
        code: 'TEACHER_ALREADY_TEACHING',
        conflict: { className: 'CP-A', teacherName: 'Mounir Gharbi' },
      });
      expect(body.message).toBe(
        'Mounir Gharbi enseigne déjà « Maths » à CP-A le lundi de 08:00 à 09:00.',
      );
    });

    it('is free from the lessons of another year and of a deleted class', async () => {
      const former = await harness.addClass(school, { schoolYear: LAST_YEAR });
      const deleted = await harness.addClass(school, { name: 'CP-C', deletedAt: new Date() });
      await insert(former, { teacherUserId: teacher.user.id, room: 'Salle 1' });
      await insert(deleted, { teacherUserId: teacher.user.id, room: 'Salle 1' });

      await add(cpA, { teacherUserId: teacher.user.id, room: 'Salle 1' }).expect(201);
    });

    it.each(['post', 'patch'] as const)('must teach in the school (%s)', async (verb) => {
      const elsewhere = await harness.openSchool();
      const stranger = await harness.account(elsewhere, UserRole.TEACHER);
      const closed = await harness.account(school, UserRole.TEACHER, { deletedAt: null });
      await harness.prisma.user.update({
        where: { id: closed.user.id },
        data: { deletedAt: new Date() },
      });
      const parent = await harness.account(school, UserRole.PARENT);
      const lesson = await insert(cpB);
      const give = (account: Account) =>
        verb === 'post'
          ? add(cpA, { teacherUserId: account.user.id })
          : change(lesson, { teacherUserId: account.user.id });

      expect((await give(stranger).expect(404)).body.code).toBe('TEACHER_NOT_FOUND');
      expect((await give(closed).expect(404)).body.code).toBe('TEACHER_NOT_FOUND');
      expect((await give(parent).expect(400)).body.code).toBe('USER_NOT_TEACHER_ROLE');
      expect(await lessonsOf(cpA)).toHaveLength(0);
      expect((await lessonsOf(cpB))[0]?.teacherUserId).toBeNull();
    });
  });

  it('does not take a room for another one that looks like it', async () => {
    await insert(cpA, { room: 'Salle A1' });

    await add(cpB, { room: 'Salle _1' }).expect(201);
  });

  it('refuses a room already in use, unless the direction insists', async () => {
    await insert(cpA, { subject: 'Maths', room: 'Salle 12' });
    const lesson = { room: ' salle 12 ', periodStart: '08:30', periodEnd: '09:30' };

    const { body } = await add(cpB, lesson).expect(409);
    expect(body.code).toBe('ROOM_ALREADY_USED');
    expect(body.message).toBe('Salle 12 est déjà prise par CP-A le lundi de 08:00 à 09:00.');

    const { body: kept } = await add(cpB, { ...lesson, allowRoomConflict: true }).expect(201);
    expect(kept.room).toBe('salle 12');
    await change(kept, { periodEnd: '10:00' }).expect(409);
    await change(kept, { periodEnd: '10:00', allowRoomConflict: true }).expect(200);
  });

  it('does not take the text "false" for a yes', async () => {
    await insert(cpA, { room: 'Salle 12' });

    await add(cpB, { room: 'Salle 12', allowRoomConflict: 'false' }).expect(400);
    expect(await lessonsOf(cpB)).toEqual([]);
  });

  it('never lets the direction insist on a class or a teacher', async () => {
    await insert(cpA, { teacherUserId: teacher.user.id });

    await add(cpA, { allowRoomConflict: true }).expect(409);
    await add(cpB, { allowRoomConflict: true, teacherUserId: teacher.user.id }).expect(409);
  });

  describe('changing a lesson', () => {
    it('is checked like a new one, but never against itself', async () => {
      const maths = await insert(cpA, { subject: 'Maths', teacherUserId: teacher.user.id });
      await insert(cpA, { periodStart: '10:00', periodEnd: '11:00' });
      const art = await insert(cpB, { subject: 'Dessin' });

      await change(maths, { periodEnd: '09:30' }).expect(200);
      const late = await change(maths, { periodStart: '09:45', periodEnd: '10:15' }).expect(409);
      expect(late.body.code).toBe('CLASS_ALREADY_HAS_LESSON');
      const twice = await change(art, { teacherUserId: teacher.user.id }).expect(409);
      expect(twice.body.code).toBe('TEACHER_ALREADY_TEACHING');
    });

    it('is checked with the changes that a colleague makes at the same moment', async () => {
      await insert(cpA, { room: 'Salle 1', periodStart: '14:00', periodEnd: '15:00' });
      const lesson = await insert(cpB, { room: 'Salle 2' });

      const answers = await Promise.all([
        change(lesson, { room: 'Salle 1' }),
        change(lesson, { periodStart: '14:00', periodEnd: '15:00' }),
      ]);

      expect(answers.map(({ status }) => status).sort()).toEqual([200, 409]);
    });

    it('does not hold an old overlap against a change of subject', async () => {
      const maths = await insert(cpA, { subject: 'Maths' });
      await insert(cpA, { subject: 'Français' });

      const { body } = await change(maths, { subject: 'Calcul' }).expect(200);

      expect(body.subject).toBe('Calcul');
    });

    it('can take the teacher and the room away', async () => {
      const lesson = await insert(cpA, { teacherUserId: teacher.user.id, room: 'Salle 1' });

      const { body } = await change(lesson, { teacherUserId: null, room: null }).expect(200);

      expect(body).toMatchObject({ teacherUserId: null, room: null });
    });

    it('refuses hours that go backwards', async () => {
      const lesson = await insert(cpA);

      const { body } = await change(lesson, { periodEnd: '07:00' }).expect(400);

      expect(body).toMatchObject({ code: 'INVALID_TIME_RANGE', message: expect.any(String) });
    });
  });

  it("shows a teacher this year's lessons, and another year's on request", async () => {
    const former = await harness.addClass(school, { schoolYear: LAST_YEAR });
    await insert(former, { subject: 'Ancien', teacherUserId: teacher.user.id });
    await insert(cpA, { subject: 'Actuel', teacherUserId: teacher.user.id });

    const today = await harness.as(teacher).get('/api/classes/my-schedule').expect(200);
    expect(today.body).toMatchObject({
      schoolYear: THIS_YEAR,
      total: 1,
      items: [{ subject: 'Actuel', className: 'CP-A' }],
    });

    const before = await harness
      .as(teacher)
      .get(`/api/classes/my-schedule?schoolYear=${LAST_YEAR}`)
      .expect(200);
    expect(before.body).toMatchObject({ schoolYear: LAST_YEAR, items: [{ subject: 'Ancien' }] });
  });

  it('never touches the lessons of another school', async () => {
    const elsewhere = await harness.openSchool();
    const foreignClass = await harness.addClass(elsewhere);
    const foreign = await insert(foreignClass);

    await add(foreignClass).expect(404);
    await change(foreign, { subject: 'Volé' }).expect(404);
    await harness.as(direction).delete(`/api/classes/timeslots/${foreign.id}`).expect(404);

    expect(await lessonsOf(foreignClass)).toEqual([foreign]);
  });

  // ── Helpers ────────────────────────────────────────────────────────────────

  function add(schoolClass: Class, lesson: object = {}) {
    return harness
      .as(direction)
      .post(`/api/classes/${schoolClass.id}/timeslots`)
      .send({
        dayOfWeek: MONDAY,
        periodStart: '08:00',
        periodEnd: '09:00',
        subject: 'Français',
        ...lesson,
      });
  }

  function change(lesson: Pick<TimeSlot, 'id'>, data: object) {
    return harness.as(direction).patch(`/api/classes/timeslots/${lesson.id}`).send(data);
  }

  /** Straight into the database, as the lessons typed before any check existed. */
  function insert(
    schoolClass: Class,
    data: Partial<Prisma.TimeSlotUncheckedCreateInput> = {},
  ): Promise<TimeSlot> {
    return harness.prisma.timeSlot.create({
      data: {
        id: createId(),
        tenantId: schoolClass.tenantId,
        classId: schoolClass.id,
        dayOfWeek: MONDAY,
        periodStart: '08:00',
        periodEnd: '09:00',
        subject: 'Français',
        ...data,
      },
    });
  }

  function lessonsOf(schoolClass: Class): Promise<TimeSlot[]> {
    return harness.prisma.timeSlot.findMany({ where: { classId: schoolClass.id } });
  }
});
