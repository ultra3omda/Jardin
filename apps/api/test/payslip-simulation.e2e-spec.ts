/** The legal engine tried out by the direction: what it answers, and that nothing is kept. */
import { type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { type Account, SchoolHarness } from './support/school-harness';

const PATH = '/api/hr/payslip-simulations';
const EMPLOYER = { workAccidentRate: 50, weeklyHours: 48, owesTrainingTax: true, payDay: 31 };
const SINGLE = { isHeadOfFamily: false, taxRegime: 'SCALE', isCnssLiable: true };
/** The first worked example of `published-examples.spec.ts`. */
const PUBLISHED = { period: '2026-12', monthlySalary: 2000, ...SINGLE };

interface Line {
  code: string;
  amount: string;
}
const amounts = (lines: Line[]) =>
  Object.fromEntries(lines.map(({ code, amount }) => [code, amount]));

describe('The simulation of a pay (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let direction: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('simulation');
  }, 60_000);

  beforeEach(async () => {
    school = await harness.openSchool();
    direction = await harness.account(school, UserRole.SCHOOL_ADMIN);
  });

  afterAll(() => harness.stop());

  const simulate = (asked: object, who = direction) => harness.as(who).post(PATH).send(asked);
  const sayEmployer = (changes: object) =>
    harness.as(direction).patch('/api/hr/employer').send(changes).expect(200);

  it('works out a published example to the millime', async () => {
    await sayEmployer({ ...EMPLOYER, owesHousingFund: false });
    const { body } = await simulate(PUBLISHED).expect(200);

    expect(body).toMatchObject({
      period: '2026-12',
      paymentDay: '2026-12-31',
      gross: '2000.000',
      deductions: '465.899',
      net: '1534.101',
      warnings: [],
      missing: [],
    });
    expect(amounts(body.lines)).toEqual({
      BASE_SALARY: '2000.000',
      CNSS_EMPLOYEE: '183.600',
      JOB_LOSS_FUND_EMPLOYEE: '10.000',
      INCOME_TAX: '264.100',
      SOLIDARITY: '8.199',
    });
    expect(amounts(body.employerLines)).toEqual({
      CNSS_EMPLOYER: '331.400',
      JOB_LOSS_FUND_EMPLOYER: '10.000',
      WORK_ACCIDENT: '10.000',
      TRAINING_TAX: '40.000',
    });
    expect(body.employerCost).toBe('2391.400');
  });

  it('pays on the day of the school, or the last one of a shorter month', async () => {
    const dayOf = async (period: string) =>
      (await simulate({ ...PUBLISHED, period }).expect(200)).body.paymentDay;
    expect(await dayOf('2026-02')).toBe('2026-02-28');
    await sayEmployer({ payDay: 28 });
    expect(await dayOf('2026-04')).toBe('2026-04-28');
  });

  it('takes the tax of the day of the payment for a month paid in the next one', async () => {
    await sayEmployer({ payDay: 5 });
    const { body } = await simulate({ ...PUBLISHED, isPaidNextMonth: true }).expect(200);
    expect(body).toMatchObject({ paymentDay: '2027-01-05', net: '1525.903' });
    expect(amounts(body.lines)).toMatchObject({ SOLIDARITY: '16.397' });
  });

  it('adds what is paid besides the salary, each with its own rules', async () => {
    const added = { allowances: 100, exceptionalPay: 2000, exemptPay: 50.5 };
    const { body } = await simulate({ ...PUBLISHED, ...added }).expect(200);
    const lines = amounts(body.lines);

    expect(lines).toMatchObject({
      ALLOWANCES: '100.000',
      EXCEPTIONAL_PAY: '2000.000',
      EXEMPT_PAY: '50.500',
      // On 4 100, without what is exempt.
      CNSS_EMPLOYEE: '376.380',
    });
    expect(Number(lines.INCOME_TAX_ON_EXCEPTIONAL)).toBeGreaterThan(0);
    expect(body.gross).toBe('4150.500');
  });

  it('says what the school has not answered, and nothing that changes no amount', async () => {
    const { body } = await simulate(PUBLISHED).expect(200);
    expect(body.missing).toEqual([
      'workAccidentRate',
      'weeklyHours',
      'owesTrainingTax',
      'owesHousingFund',
    ]);
    const uninsured = await simulate({ ...PUBLISHED, isCnssLiable: false }).expect(200);
    expect(uninsured.body.missing).not.toContain('workAccidentRate');
    expect(amounts(uninsured.body.lines)).not.toHaveProperty('CNSS_EMPLOYEE');
  });

  it('warns of a salary under the minimum wage, and takes a flat rate when asked', async () => {
    const low = await simulate({ ...PUBLISHED, monthlySalary: 300 }).expect(200);
    expect(low.body.warnings).toEqual(['UNDER_MINIMUM_WAGE']);

    const flat = { ...PUBLISHED, monthlySalary: 400, taxRegime: 'FLAT_15', isCnssLiable: false };
    const { body } = await simulate(flat).expect(200);
    expect(amounts(body.lines)).toMatchObject({ OCCASIONAL_WORK_WITHHOLDING: '60.000' });
    expect(body.net).toBe('340.000');
  });

  it('refuses a month whose rules are not known', async () => {
    for (const period of ['2025-12', '2099-01']) {
      const { body } = await simulate({ ...PUBLISHED, period }).expect(400);
      expect(body.code).toBe('SIMULATION_MONTH_OUT_OF_REACH');
    }
  });

  it('refuses what cannot be a pay', async () => {
    for (const wrong of [
      { period: '2026-13' },
      { monthlySalary: -1 },
      { monthlySalary: '2000' },
      { monthlySalary: 1.2345 },
      { exemptPay: -5 },
      { dependentChildren: 21 },
      { studentChildren: 0.5 },
      { taxRegime: 'NONE' },
      { isHeadOfFamily: 'yes' },
      { isPaidNextMonth: 1 },
    ]) {
      await simulate({ ...PUBLISHED, ...wrong }).expect(400);
    }
  });

  it('is for the direction alone, and keeps nothing', async () => {
    for (const role of [UserRole.TEACHER, UserRole.STAFF, UserRole.PARENT]) {
      await simulate(PUBLISHED, await harness.account(school, role)).expect(403);
    }
    await simulate(PUBLISHED).expect(200);
    expect(await harness.prisma.payslip.count({ where: { tenantId: school.id } })).toBe(0);
    expect(
      (await harness.traces(school, '')).every(({ action }) => action === 'auth.login.success'),
    ).toBe(true);
  });
});
