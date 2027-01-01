/** The contracts of a school: who changed a salary, from what to what, and who may read it. */
import type { Tenant } from '@prisma/client';
import { UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { Payroll } from './support/payroll';
import { type Account, SchoolHarness } from './support/school-harness';

const CONTRACTS = '/api/hr/contracts';

describe('Employment contracts (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let payroll: Payroll;

  beforeAll(async () => {
    harness = await SchoolHarness.start('contracts');
    ({ school, payroll } = await Payroll.open(harness));
  }, 60_000);

  afterAll(() => harness.stop());

  const teacherOf = (names: { firstName?: string; lastName?: string } = {}) =>
    harness.account(school, UserRole.TEACHER, names);
  const change = (contract: { id: string }, data: object) =>
    harness.as(payroll.direction).patch(`${CONTRACTS}/${contract.id}`).send(data);
  const listOf = async (reader: Account, query = '') =>
    (await harness.as(reader).get(`${CONTRACTS}${query}`).expect(200)).body;

  it('records who changed a salary, with the previous and the new amount', async () => {
    const { school: own, payroll: owner } = await Payroll.open(harness);
    const teacher = await harness.account(own, UserRole.TEACHER);
    const contract = await owner.hire(teacher, 900);
    const patch = (data: object) =>
      harness.as(owner.direction).patch(`${CONTRACTS}/${contract.id}`).send(data).expect(200);

    await patch({ baseSalary: 1400.5 });
    await patch({ baseSalary: 1400.5 });
    await patch({ baseSalary: 900, notes: 'Retour au salaire convenu' });
    await harness.as(owner.direction).post(`${CONTRACTS}/${contract.id}/end`).expect(201);
    await harness.as(owner.direction).delete(`${CONTRACTS}/${contract.id}`).expect(204);

    const traces = await harness.traces(own, 'contract.');
    expect(traces.map(({ action }) => action)).toEqual([
      'contract.created',
      // Saved again as it was: nothing to record.
      'contract.updated',
      'contract.updated',
      'contract.ended',
      'contract.deleted',
    ]);
    const director = owner.direction.user.id;
    expect(traces.every(({ userId }) => userId === director)).toBe(true);
    const about = { contractId: contract.id, employeeId: teacher.user.id };
    expect(traces.map(({ metadata }) => metadata)).toMatchObject([
      { ...about, baseSalary: '900' },
      { ...about, values: { baseSalary: { from: '900', to: '1400.5' } } },
      { ...about, values: { baseSalary: { from: '1400.5', to: '900' } } },
      { ...about, values: { status: { from: 'ACTIVE', to: 'ENDED' } } },
      { ...about, baseSalary: '900', status: 'ENDED' },
    ]);
    // What the direction wrote about somebody is named, never copied.
    expect(JSON.stringify(traces)).not.toContain('Retour au salaire');
    expect(traces[2]?.metadata).toMatchObject({ fields: ['baseSalary', 'notes'] });
  });

  it('empties the end, the hours and the notes when asked to', async () => {
    const contract = await payroll.hire(await teacherOf(), 900, {
      startDate: '2026-09-01',
      endDate: '2027-06-30',
    });
    await change(contract, { weeklyHours: 20, notes: 'Mi-temps' }).expect(200);

    const { body } = await change(contract, {
      endDate: null,
      weeklyHours: null,
      notes: null,
    }).expect(200);

    expect(body).toMatchObject({ endDate: null, weeklyHours: null, notes: null });
    expect(body).toMatchObject({ baseSalary: '900', type: 'CDI' });
  });

  it('refuses an end before the start, compared with what is already written', async () => {
    const teacher = await teacherOf();
    const refused = await harness
      .as(payroll.direction)
      .post(CONTRACTS)
      .send({
        userId: teacher.user.id,
        type: 'CDD',
        startDate: '2026-09-01',
        endDate: '2026-08-31',
        fixedTermReason: 'SEASONAL',
        baseSalary: 900,
      })
      .expect(400);
    expect(refused.body.code).toBe('END_BEFORE_START');

    const contract = await payroll.hire(teacher, 900, { startDate: '2026-09-01' });
    const { body } = await change(contract, { endDate: '2026-08-31' }).expect(400);
    expect(body.code).toBe('END_BEFORE_START');
    await change(contract, { endDate: '2026-09-01' }).expect(200);
    const late = await change(contract, { startDate: '2026-09-02' }).expect(400);
    expect(late.body.code).toBe('END_BEFORE_START');
  });

  it('refuses a salary that is emptied, and a day that does not exist', async () => {
    const contract = await payroll.hire(await teacherOf(), 900);

    await change(contract, { baseSalary: null }).expect(400);
    await change(contract, { baseSalary: '' }).expect(400);
    await change(contract, { startDate: null }).expect(400);
    await change(contract, { startDate: '2026-02-31' }).expect(400);
  });

  it('refuses a time that cannot be read, and a state written by hand', async () => {
    const teacher = await teacherOf();
    const { body } = await harness
      .as(payroll.direction)
      .post(CONTRACTS)
      .send({ userId: teacher.user.id, type: 'CDI', startDate: '2026-09-01T10', baseSalary: 900 })
      .expect(400);
    expect(body.code).toBe('DAY_NOT_READABLE');

    await change(await payroll.hire(teacher, 900), { status: 'ENDED' }).expect(400);
  });

  describe('two contracts of the same person', () => {
    const sign = (teacher: Account, data: object) =>
      harness
        .as(payroll.direction)
        .post(CONTRACTS)
        .send({ userId: teacher.user.id, type: 'CDI', baseSalary: 1200, ...data });

    it('never share a day: the first is given an end, then the second is written', async () => {
      const teacher = await teacherOf();
      const first = await payroll.hire(teacher, 1000, { startDate: '2025-09-01' });

      const { body } = await sign(teacher, { startDate: '2026-10-01' }).expect(409);
      expect(body.code).toBe('CONTRACT_OVERLAP');

      await change(first, { endDate: '2026-09-30' }).expect(200);
      const second = await sign(teacher, { startDate: '2026-10-01' }).expect(201);
      const back = await change(second.body, { startDate: '2026-09-30' }).expect(409);
      expect(back.body.code).toBe('CONTRACT_OVERLAP');
      await change(first, { endDate: null }).expect(409);
    });

    it('are written once when they are sent twice at the same moment', async () => {
      const teacher = await teacherOf();
      const data = { startDate: '2026-10-01' };

      const answers = await Promise.all([sign(teacher, data), sign(teacher, data)]);

      expect(answers.map(({ status }) => status).sort()).toEqual([201, 409]);
    });

    it('that already shared days can still be corrected, and brought to an end', async () => {
      const teacher = await teacherOf();
      const first = await payroll.hire(teacher, 1000, {
        startDate: '2025-09-01',
        endDate: '2025-12-31',
      });
      await sign(teacher, { startDate: '2026-01-01' }).expect(201);
      await harness.prisma.employmentContract.update({
        where: { id: first.id },
        data: { endDate: null },
      });

      await change(first, { weeklyHours: 20 }).expect(200);
      await change(first, { endDate: '2025-12-31' }).expect(200);
    });
  });

  it('asks for the end of a fixed term, when it is signed and when it becomes one', async () => {
    const teacher = await teacherOf();
    const fixed = {
      userId: teacher.user.id,
      type: 'CDD',
      startDate: '2026-09-01',
      fixedTermReason: 'REPLACEMENT',
      baseSalary: 900,
    };
    const post = (data: object) => harness.as(payroll.direction).post(CONTRACTS).send(data);

    expect((await post(fixed).expect(400)).body.code).toBe('FIXED_TERM_NEEDS_END');
    const { body } = await post({ ...fixed, endDate: '2027-06-30' }).expect(201);
    await change(body, { endDate: null }).expect(400);
    await change(body, { type: 'CDI', endDate: null }).expect(200);
    await change(body, { type: 'CDD' }).expect(400);
  });

  it('answers the day of the school, even for one written on a phone', async () => {
    const teacher = await teacherOf();
    // Midnight in Tunis on 1 September.
    const contract = await payroll.hire(teacher, 900, { startDate: '2026-08-31T23:00:00.000Z' });

    expect(contract.startDate).toBe('2026-09-01T00:00:00.000Z');
  });

  it('shows an employee their own contracts, without the notes about them', async () => {
    const [teacher, colleague] = [await teacherOf(), await teacherOf()];
    const [own, other] = [await payroll.hire(teacher, 900), await payroll.hire(colleague, 950)];
    await change(own, { notes: 'À surveiller' }).expect(200);

    const { items } = await listOf(teacher, `?userId=${colleague.user.id}`);
    expect(items).toMatchObject([{ id: own.id, baseSalary: '900', notes: null }]);
    await harness.as(teacher).get(`${CONTRACTS}/${other.id}`).expect(404);
    await harness.as(teacher).patch(`${CONTRACTS}/${own.id}`).send({ baseSalary: 9 }).expect(403);
  });

  it('keeps each school to its own people', async () => {
    const contract = await payroll.hire(await teacherOf(), 900);
    const { payroll: other } = await Payroll.open(harness);
    const stranger = await harness
      .as(other.direction)
      .post(CONTRACTS)
      .send({ userId: contract.userId, type: 'CDI', startDate: '2026-09-01', baseSalary: 1 })
      .expect(404);

    expect(stranger.body.code).toBe('EMPLOYEE_NOT_FOUND');
    const path = `${CONTRACTS}/${contract.id}`;
    await harness.as(other.direction).get(path).expect(404);
    await harness.as(other.direction).patch(path).send({ baseSalary: 1 }).expect(404);
    await harness.as(other.direction).post(`${path}/end`).expect(404);
    await harness.as(other.direction).delete(path).expect(404);
    expect(await listOf(payroll.direction, `?userId=${contract.userId}`)).toMatchObject({
      items: [{ baseSalary: '900', status: 'ACTIVE' }],
    });
  });

  it('names somebody who has left, page by page and by name', async () => {
    const { school: own, payroll: owner } = await Payroll.open(harness);
    for (const [firstName, lastName] of [
      ['Rym', 'Ben Salah'],
      ['Hédi', 'Jaziri'],
      ['Olfa', 'Ben Ali'],
    ]) {
      const account = await harness.account(own, UserRole.STAFF, { firstName, lastName });
      await owner.hire(account, 900);
      await harness.prisma.user.update({
        where: { id: account.user.id },
        data: { deletedAt: new Date() },
      });
    }

    const page = await listOf(owner.direction, '?page=2&pageSize=2');
    expect(page).toMatchObject({ total: 3, page: 2, pageSize: 2 });
    expect(page.items).toHaveLength(1);
    expect(await listOf(owner.direction, '?search=hedi')).toMatchObject({
      total: 1,
      items: [{ employeeName: 'Hédi Jaziri', employeeActive: false }],
    });
  });
});
