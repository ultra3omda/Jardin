/** The salary of a contract, day by day: what changes it, what it pays, and who may read it. */
import type { Tenant } from '@prisma/client';
import { UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { Payroll } from './support/payroll';
import { type Account, SchoolHarness } from './support/school-harness';

const CONTRACTS = '/api/hr/contracts';
const START = '2025-09-01';

describe('The salaries of a contract (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let payroll: Payroll;
  let teacher: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('salaries');
    ({ school, payroll } = await Payroll.open(harness));
  }, 60_000);

  beforeEach(async () => {
    teacher = await harness.account(school, UserRole.TEACHER);
  });

  afterAll(() => harness.stop());

  const raise = (
    contract: { id: string },
    effectiveOn: string,
    baseSalary: unknown,
    author: Account = payroll.direction,
  ) =>
    harness
      .as(author)
      .post(`${CONTRACTS}/${contract.id}/salary-steps`)
      .send({ effectiveOn, baseSalary });
  const read = async (contract: { id: string }, reader: Account = payroll.direction) =>
    (await harness.as(reader).get(`${CONTRACTS}/${contract.id}`).expect(200)).body;

  it('pays each month from the salary of its time', async () => {
    const contract = await payroll.hire(teacher, 1200, { startDate: START });
    const { body } = await raise(contract, '2026-11-01', 1350.5).expect(201);

    expect(body).toMatchObject({
      baseSalary: '1200',
      salarySteps: [{ effectiveOn: '2026-11-01', baseSalary: '1350.5' }],
    });
    const october = await payroll.generate(teacher, '2026-10').expect(201);
    const november = await payroll.generate(teacher, '2026-11').expect(201);
    expect(october.body).toMatchObject({ baseSalary: '1200', salaryChange: null });
    expect(november.body).toMatchObject({ baseSalary: '1350.5', salaryChange: null });
  });

  it('says on a draft that the salary changed during its month', async () => {
    const contract = await payroll.hire(teacher, 1200, { startDate: START });
    const before = await payroll.draft(teacher, '2026-10');
    await raise(contract, '2026-10-16', 1300).expect(201);
    await raise(contract, '2026-11-16', 1400).expect(201);

    const november = await payroll.generate(teacher, '2026-11').expect(201);
    expect(november.body).toMatchObject({
      baseSalary: '1400',
      salaryChange: { effectiveOn: '2026-11-16', before: '1300' },
    });
    // Made before the raise was written: it keeps its salary, and has nothing to say of it.
    const october = await payroll.read(before).expect(200);
    expect(october.body).toMatchObject({ baseSalary: '1200', salaryChange: null });
  });

  it('corrects the amount of a day that already has one, and takes a change back', async () => {
    const contract = await payroll.hire(teacher, 1200, { startDate: START });
    await raise(contract, '2026-01-01', 13000).expect(201);
    await raise(contract, '2026-01-01', 1300).expect(201);
    await raise(contract, '2026-01-01', 1300).expect(201);

    const { salarySteps } = await read(contract);
    expect(salarySteps).toMatchObject([{ effectiveOn: '2026-01-01', baseSalary: '1300' }]);
    const step = `${CONTRACTS}/${contract.id}/salary-steps/${salarySteps[0].id}`;
    await harness.as(payroll.direction).delete(step).expect(204);
    const again = await harness.as(payroll.direction).delete(step).expect(404);

    expect(again.body.code).toBe('SALARY_CHANGE_NOT_FOUND');
    expect((await read(contract)).salarySteps).toEqual([]);
    const traces = (await harness.traces(school, 'contract.salary')).filter(
      ({ metadata }) => (metadata as { contractId?: string }).contractId === contract.id,
    );
    const about = { employeeId: teacher.user.id, effectiveOn: '2026-01-01' };
    expect(traces.map(({ action, metadata }) => [action, metadata])).toMatchObject([
      [
        'contract.salary_changed',
        { ...about, values: { baseSalary: { from: '1200', to: '13000' } } },
      ],
      [
        'contract.salary_changed',
        { ...about, values: { baseSalary: { from: '13000', to: '1300' } } },
      ],
      ['contract.salary_change_removed', { ...about, baseSalary: '1300' }],
    ]);
  });

  it('refuses a day out of the contract, and a start after a change', async () => {
    const contract = await payroll.hire(teacher, 1200, {
      startDate: START,
      endDate: '2026-08-31',
    });
    for (const day of ['2025-08-31', START, '2026-09-01']) {
      const { body } = await raise(contract, day, 1300).expect(400);
      expect(body.code).toBe('SALARY_DAY_OUTSIDE_CONTRACT');
    }
    await raise(contract, '2026-08-31', 1300).expect(201);

    const later = await harness
      .as(payroll.direction)
      .patch(`${CONTRACTS}/${contract.id}`)
      .send({ startDate: '2026-08-31' })
      .expect(400);
    expect(later.body.code).toBe('SALARY_CHANGE_BEFORE_START');
  });

  it('refuses a day or an amount that cannot be', async () => {
    const contract = await payroll.hire(teacher, 1200, { startDate: START });

    await raise(contract, '2026-02-30', 1300).expect(400);
    await raise(contract, '2026-02-01T10:00:00Z', 1300).expect(400);
    await raise(contract, '2026-02-01', -1).expect(400);
    await raise(contract, '2026-02-01', 1300.0005).expect(400);
    await raise(contract, '2026-02-01', null).expect(400);
  });

  it('tells the employee what took effect, not what is planned', async () => {
    const contract = await payroll.hire(teacher, 1200, { startDate: START });
    await raise(contract, '2026-01-01', 1300).expect(201);
    await raise(contract, '2090-01-01', 9000).expect(201);

    expect((await read(contract)).salarySteps).toHaveLength(2);
    expect((await read(contract, teacher)).salarySteps).toMatchObject([{ baseSalary: '1300' }]);
    await raise(contract, '2026-02-01', 9999, teacher).expect(403);
  });

  it('is for the school of the contract alone', async () => {
    const { payroll: elsewhere } = await Payroll.open(harness);
    const contract = await payroll.hire(teacher, 1200, { startDate: START });
    const { body } = await raise(contract, '2026-01-01', 1300).expect(201);

    await raise(contract, '2026-02-01', 1, elsewhere.direction).expect(404);
    await harness
      .as(elsewhere.direction)
      .delete(`${CONTRACTS}/${contract.id}/salary-steps/${body.salarySteps[0].id}`)
      .expect(404);
    expect((await read(contract)).salarySteps).toHaveLength(1);
  });
});
