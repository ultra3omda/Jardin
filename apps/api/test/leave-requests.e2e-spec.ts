/** Leave: asked for by the employee, answered by the direction, and what each of them learns. */
import type { Tenant } from '@prisma/client';
import { UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { itIs } from './support/clock';
import { type Account, SchoolHarness } from './support/school-harness';

const LEAVES = '/api/hr/leaves';
const TEN_DAYS = { type: 'PAID', startDate: '2026-07-01', endDate: '2026-07-10' };

describe('Leave requests (e2e)', () => {
  itIs('2026-12-15T09:00:00Z');

  let harness: SchoolHarness;
  let school: Tenant;
  let direction: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('leave');
    school = await harness.openSchool();
    direction = await harness.account(school, UserRole.SCHOOL_ADMIN);
  }, 60_000);

  afterAll(() => harness.stop());

  const teacherOf = (names: { firstName?: string; lastName?: string } = {}) =>
    harness.account(school, UserRole.TEACHER, names);
  const ask = (by: Account, data: object = {}) =>
    harness
      .as(by)
      .post(LEAVES)
      .send({ ...TEN_DAYS, ...data });
  const asked = async (by: Account, data: object = {}): Promise<{ id: string }> =>
    (await ask(by, data).expect(201)).body;
  const answer = (leave: { id: string }, data: object, by = direction) =>
    harness.as(by).post(`${LEAVES}/${leave.id}/review`).send(data);
  const cancel = (leave: { id: string }, by = direction) =>
    harness.as(by).delete(`${LEAVES}/${leave.id}`);
  const listOf = async (reader: Account, query = '') =>
    (await harness.as(reader).get(`${LEAVES}${query}`).expect(200)).body;
  const daysTaken = async (reader: Account, year: number) =>
    (await harness.as(reader).get(`${LEAVES}/balance?year=${year}`).expect(200)).body.takenDays;
  /** What somebody was told, oldest first, once they have been told `count` things. */
  const noticesOf = ({ user }: Account, count: number) =>
    harness.accounts.eventually(
      () =>
        harness.prisma.notification.findMany({
          where: { userId: user.id },
          orderBy: { createdAt: 'asc' },
        }),
      (notices) => notices.length === count,
    );

  describe('a request', () => {
    it('is always for oneself when an employee files it', async () => {
      const [teacher, colleague] = [await teacherOf(), await teacherOf()];

      await ask(teacher, { userId: teacher.user.id }).expect(201);
      const { body } = await ask(teacher, { userId: colleague.user.id }).expect(400);

      expect(body.code).toBe('LEAVE_FOR_SOMEONE_ELSE');
      expect((await listOf(colleague)).total).toBe(0);
    });

    it('can be filed by the direction for one of its employees, and nobody else', async () => {
      const teacher = await teacherOf({ firstName: 'Olfa', lastName: 'Ben Ali' });
      const parent = await harness.account(school, UserRole.PARENT);
      const elsewhere = await harness.account(await harness.openSchool(), UserRole.TEACHER);

      const { body } = await ask(direction, { userId: teacher.user.id }).expect(201);
      expect(body).toMatchObject({ employeeName: 'Olfa Ben Ali', status: 'PENDING', days: 10 });
      for (const { user } of [parent, elsewhere]) {
        const refused = await ask(direction, { userId: user.id }).expect(404);
        expect(refused.body.code).toBe('EMPLOYEE_NOT_FOUND');
      }
    });

    it('refuses an end before the start and a day that does not exist', async () => {
      const teacher = await teacherOf();

      const { body } = await ask(teacher, { endDate: '2026-06-30' }).expect(400);
      expect(body.code).toBe('END_BEFORE_START');
      await ask(teacher, { startDate: '2026-06-31' }).expect(400);
      await ask(teacher, { endDate: '2026-07-01' }).expect(201);
    });

    it.each([
      ['in 2062 instead of 2026', { endDate: '2062-07-10' }],
      ['years ago', { startDate: '2019-07-01', endDate: '2019-07-10' }],
      ['longer than a year', { startDate: '2026-12-15', endDate: '2027-12-16' }],
    ])('refuses days that were typed wrong: %s', async (_, days) => {
      const { body } = await ask(await teacherOf(), days).expect(400);
      expect(body.code).toBe('LEAVE_DAYS_TOO_FAR');
    });

    it('answers 400 to a time that cannot be read', async () => {
      const { body } = await ask(await teacherOf(), { startDate: '2026-07-01T10' }).expect(400);
      expect(body.code).toBe('DAY_NOT_READABLE');
    });

    it('is for days that are not asked for already, by the same person', async () => {
      const [teacher, colleague] = [await teacherOf(), await teacherOf()];
      const first = await asked(teacher);

      const again = { startDate: '2026-07-10', endDate: '2026-07-12' };
      const { body } = await ask(teacher, again).expect(409);
      expect(body.code).toBe('LEAVE_OVERLAP');
      await ask(colleague, again).expect(201);
      await ask(teacher, { startDate: '2026-07-11', endDate: '2026-07-12' }).expect(201);

      await answer(first, { status: 'REJECTED', reviewNote: 'Examens' }).expect(201);
      await ask(teacher, { startDate: '2026-07-10', endDate: '2026-07-10' }).expect(201);
    });

    it('is written once when it is sent twice at the same moment', async () => {
      const teacher = await teacherOf();

      const answers = await Promise.all([ask(teacher), ask(teacher)]);

      expect(answers.map(({ status }) => status).sort()).toEqual([201, 409]);
      expect((await listOf(teacher)).total).toBe(1);
    });

    it('is announced to the direction', async () => {
      const own = await harness.openSchool();
      const [director, teacher] = [
        await harness.account(own, UserRole.SCHOOL_ADMIN),
        await harness.account(own, UserRole.TEACHER, { firstName: 'Rym', lastName: 'Jaziri' }),
      ];

      const { id } = await asked(teacher);

      const [notice] = await noticesOf(director, 1);
      expect(notice).toMatchObject({ title: 'Demande de congé', data: { leaveId: id } });
      expect(notice?.body).toBe('Rym Jaziri, du 1 juillet 2026 au 10 juillet 2026.');
    });
  });

  describe('the answer', () => {
    it('is given once', async () => {
      const leave = await asked(await teacherOf());

      const answers = await Promise.all([
        answer(leave, { status: 'APPROVED' }),
        answer(leave, { status: 'REJECTED', reviewNote: 'Examens' }),
      ]);
      expect(answers.map(({ status }) => status).sort()).toEqual([201, 409]);

      const { body } = await answer(leave, { status: 'APPROVED' }).expect(409);
      expect(body.code).toBe('LEAVE_ALREADY_REVIEWED');
    });

    it('needs a reason to be a refusal, and is nothing else than yes or no', async () => {
      const leave = await asked(await teacherOf());

      for (const reviewNote of [undefined, '   ']) {
        const { body } = await answer(leave, { status: 'REJECTED', reviewNote }).expect(400);
        expect(body.code).toBe('LEAVE_REFUSAL_REASON_REQUIRED');
      }
      await answer(leave, { status: 'PENDING' }).expect(400);
      const { body } = await answer(leave, { status: 'REJECTED', reviewNote: ' Examens ' });
      expect(body).toMatchObject({ status: 'REJECTED', reviewNote: 'Examens' });
    });

    it('reaches the employee', async () => {
      const teacher = await teacherOf();
      await answer(await asked(teacher), { status: 'APPROVED' }).expect(201);
      await noticesOf(teacher, 1);
      const refused = await asked(teacher, { startDate: '2026-07-11', endDate: '2026-07-11' });
      await answer(refused, { status: 'REJECTED', reviewNote: 'Examens' }).expect(201);

      const notices = await noticesOf(teacher, 2);
      expect(notices.map(({ title }) => title)).toEqual(['Congé approuvé', 'Congé refusé']);
      expect(notices.map(({ body }) => body)).toEqual([
        'Votre congé du 1 juillet 2026 au 10 juillet 2026 est approuvé.',
        'Votre congé du 11 juillet 2026 est refusé. Motif : Examens',
      ]);
    });

    it('is not for the employee nor for another school to give', async () => {
      const teacher = await teacherOf();
      const leave = await asked(teacher);
      const stranger = await harness.account(await harness.openSchool(), UserRole.SCHOOL_ADMIN);

      await answer(leave, { status: 'APPROVED' }, teacher).expect(403);
      await answer(leave, { status: 'APPROVED' }, stranger).expect(404);
      await cancel(leave, stranger).expect(404);
      await harness.as(stranger).get(`${LEAVES}/${leave.id}`).expect(404);
      const balance = `${LEAVES}/balance?userId=${teacher.user.id}`;
      await harness.as(stranger).get(balance).expect(404);
    });
  });

  it('accepts only one of two requests for the same day, written before that was refused', async () => {
    const teacher = await teacherOf();
    const [first, second] = [
      await asked(teacher),
      await asked(teacher, { startDate: '2026-07-11', endDate: '2026-07-15' }),
    ];
    await harness.prisma.leaveRequest.update({
      where: { id: second.id },
      data: { startDate: new Date('2026-07-05T00:00:00Z') },
    });
    await answer(first, { status: 'APPROVED' }).expect(201);

    const { body } = await answer(second, { status: 'APPROVED' }).expect(409);

    expect(body.code).toBe('LEAVE_OVERLAP');
    await answer(second, { status: 'REJECTED', reviewNote: 'Déjà accordé' }).expect(201);
  });

  it('shows the direction first what waits for an answer', async () => {
    const own = await harness.openSchool();
    const director = await harness.account(own, UserRole.SCHOOL_ADMIN);
    const teacher = await harness.account(own, UserRole.TEACHER);
    const summer = await asked(teacher, { startDate: '2027-07-01', endDate: '2027-07-31' });
    await answer(summer, { status: 'APPROVED' }, director).expect(201);
    const soon = await asked(teacher, { startDate: '2027-01-04', endDate: '2027-01-04' });

    const ids = (list: { items: { id: string }[] }) => list.items.map(({ id }) => id);
    expect(ids(await listOf(director))).toEqual([soon.id, summer.id]);
    expect(ids(await listOf(teacher))).toEqual([summer.id, soon.id]);
  });

  it('lets one director read the balance of another, and of no parent', async () => {
    const colleague = await harness.account(school, UserRole.SCHOOL_ADMIN);
    const parent = await harness.account(school, UserRole.PARENT);
    const balanceOf = ({ user }: Account) =>
      harness.as(direction).get(`${LEAVES}/balance?userId=${user.id}`);

    await balanceOf(colleague).expect(200);
    await balanceOf(parent).expect(404);
  });

  describe('a cancellation', () => {
    it('by the employee is told to the direction, which knew of the request', async () => {
      const own = await harness.openSchool();
      const director = await harness.account(own, UserRole.SCHOOL_ADMIN);
      const teacher = await harness.account(own, UserRole.TEACHER, {
        firstName: 'Rym',
        lastName: 'Jaziri',
      });
      const leave = await asked(teacher);
      await noticesOf(director, 1);

      await cancel(leave, teacher).expect(204);

      const notices = await noticesOf(director, 2);
      expect(notices[1]).toMatchObject({
        title: 'Demande de congé retirée',
        body: 'Rym Jaziri retire sa demande de congé du 1 juillet 2026 au 10 juillet 2026.',
      });
    });

    it('is for the employee to make while nobody has answered', async () => {
      const teacher = await teacherOf();
      await cancel(await asked(teacher), teacher).expect(204);
      expect((await listOf(teacher)).total).toBe(0);

      const accepted = await asked(teacher);
      await answer(accepted, { status: 'APPROVED' }).expect(201);
      const { body } = await cancel(accepted, teacher).expect(403);
      expect(body.code).toBe('ONLY_PENDING_CANCELLABLE');
    });

    it('of an accepted leave gives the days back, stays on the list and is announced', async () => {
      const teacher = await teacherOf();
      const leave = await asked(teacher);
      await answer(leave, { status: 'APPROVED' }).expect(201);
      expect(await daysTaken(teacher, 2026)).toBe(10);

      await cancel(leave).expect(204);

      expect(await daysTaken(teacher, 2026)).toBe(0);
      expect((await listOf(teacher)).items).toMatchObject([{ id: leave.id, status: 'CANCELLED' }]);
      expect((await listOf(teacher, '?status=APPROVED')).total).toBe(0);
      const notices = await noticesOf(teacher, 2);
      expect(notices[1]).toMatchObject({
        title: 'Congé annulé',
        body: 'La direction a annulé votre congé du 1 juillet 2026 au 10 juillet 2026.',
      });
      await answer(leave, { status: 'APPROVED' }).expect(409);
      await cancel(leave).expect(409);
    });

    it('of a request nobody answered says so, in the language of the employee', async () => {
      const teacher = await teacherOf();
      await harness.prisma.user.update({
        where: { id: teacher.user.id },
        data: { locale: 'ar' },
      });

      await cancel(await asked(teacher)).expect(204);

      await noticesOf(teacher, 1);
      const { body } = await harness.as(teacher).get('/api/notifications').expect(200);
      expect(body.items).toMatchObject([
        { title: 'أُلغي طلب الإجازة', destination: { web: '/mon-dossier?tab=leaves' } },
      ]);
    });
  });

  it('counts a leave over New Year in each year, for the days that fall in it', async () => {
    const teacher = await teacherOf();
    const leave = await asked(teacher, { startDate: '2026-12-28', endDate: '2027-01-05' });
    await answer(leave, { status: 'APPROVED' }).expect(201);

    expect(await daysTaken(teacher, 2026)).toBe(4);
    expect(await daysTaken(teacher, 2027)).toBe(5);
    expect(await daysTaken(teacher, 2028)).toBe(0);
  });

  it('leaves a trace of each step, without what was written about the person', async () => {
    const own = await harness.openSchool();
    const [director, teacher] = [
      await harness.account(own, UserRole.SCHOOL_ADMIN),
      await harness.account(own, UserRole.TEACHER),
    ];
    const accepted = await asked(teacher, { reason: 'Opération du genou' });
    await answer(accepted, { status: 'APPROVED' }, director).expect(201);
    await cancel(accepted, director).expect(204);
    const refused = await asked(teacher);
    await answer(refused, { status: 'REJECTED', reviewNote: 'Examens' }, director).expect(201);

    const traces = await harness.traces(own, 'leave.');

    expect(traces.map(({ action, userId }) => [action, userId])).toEqual([
      ['leave.requested', teacher.user.id],
      ['leave.approved', director.user.id],
      ['leave.cancelled', director.user.id],
      ['leave.requested', teacher.user.id],
      ['leave.refused', director.user.id],
    ]);
    expect(traces[2]?.metadata).toMatchObject({
      leaveId: accepted.id,
      employeeId: teacher.user.id,
      startDate: '2026-07-01',
      endDate: '2026-07-10',
      statusBefore: 'APPROVED',
    });
    expect(JSON.stringify(traces)).not.toMatch(/genou|Examens/);
  });

  it('gives the list page by page, and finds somebody by their name', async () => {
    const own = await harness.openSchool();
    const director = await harness.account(own, UserRole.SCHOOL_ADMIN);
    for (const firstName of ['Rym', 'Hédi', 'Olfa']) {
      await asked(await harness.account(own, UserRole.STAFF, { firstName, lastName: 'Jaziri' }));
    }

    expect((await listOf(director, '?page=2&pageSize=2')).items).toHaveLength(1);
    expect(await listOf(director, '?search=hedi')).toMatchObject({
      total: 1,
      items: [{ employeeName: 'Hédi Jaziri' }],
    });
  });
});
