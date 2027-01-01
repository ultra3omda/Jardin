/** What the law asks of a contract: the case of a fixed term, the trial period, its last day. */
import { isoDateIn } from '@ecole-saas/shared';
import type { Tenant } from '@prisma/client';
import { UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { Payroll } from './support/payroll';
import { type Account, SchoolHarness } from './support/school-harness';

const CONTRACTS = '/api/hr/contracts';
const TUNIS = 'Africa/Tunis';

/** So many days from today at the school, `YYYY-MM-DD`. */
function dayFromToday(days: number): string {
  const day = new Date(`${isoDateIn(TUNIS)}T00:00:00.000Z`);
  day.setUTCDate(day.getUTCDate() + days);
  return day.toISOString().slice(0, 10);
}

describe('The legal terms of a contract (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let payroll: Payroll;

  beforeAll(async () => {
    harness = await SchoolHarness.start('contract-terms');
    ({ school, payroll } = await Payroll.open(harness));
  }, 60_000);

  afterAll(() => harness.stop());

  const teacher = () => harness.account(school, UserRole.TEACHER);
  const OPEN_ENDED = { type: 'CDI', startDate: '2026-09-01', baseSalary: 1200 };
  const sign = (employee: Account, terms: object, direction = payroll.direction) =>
    harness
      .as(direction)
      .post(CONTRACTS)
      .send({ userId: employee.user.id, ...OPEN_ENDED, ...terms });
  const change = (contract: { id: string }, terms: object) =>
    harness.as(payroll.direction).patch(`${CONTRACTS}/${contract.id}`).send(terms);
  const end = (contract: { id: string }, terms: object = {}) =>
    harness.as(payroll.direction).post(`${CONTRACTS}/${contract.id}/end`).send(terms);

  it('asks which of the three cases allows a fixed term, and keeps none with an open one', async () => {
    const employee = await teacher();
    const fixed = { type: 'CDD', endDate: '2027-06-30' };

    const refused = await sign(employee, fixed).expect(400);
    expect(refused.body.code).toBe('FIXED_TERM_NEEDS_REASON');
    await sign(employee, { ...fixed, fixedTermReason: 'BECAUSE' }).expect(400);
    const { body } = await sign(employee, { ...fixed, fixedTermReason: 'SEASONAL' }).expect(201);
    expect(body).toMatchObject({ fixedTermReason: 'SEASONAL', payBasis: 'MONTHLY' });

    expect((await change(body, { fixedTermReason: null }).expect(400)).body.code).toBe(
      'FIXED_TERM_NEEDS_REASON',
    );
    const open = await change(body, { type: 'CDI', endDate: null }).expect(200);
    expect(open.body).toMatchObject({ type: 'CDI', fixedTermReason: null });
  });

  it.each([
    ['TRIAL_TOO_LONG', { trialEndDate: '2027-03-01' }],
    ['TRIAL_BEFORE_START', { trialEndDate: '2026-08-31' }],
    ['TRIAL_RENEWAL_TOO_EARLY', { trialRenewedUntil: '2026-12-31' }],
    ['TRIAL_RENEWAL_TOO_LONG', { trialEndDate: '2026-11-30', trialRenewedUntil: '2027-03-01' }],
    [
      'TRIAL_IN_FIXED_TERM',
      {
        type: 'CDD',
        endDate: '2027-06-30',
        fixedTermReason: 'INCREASE',
        trialEndDate: '2026-09-30',
      },
    ],
    ['CONTRACT_NEEDS_HOURS', { type: 'TEMPS_PARTIEL' }],
    ['CONTRACT_NEEDS_HOURS', { payBasis: 'HOURLY', baseSalary: 12.5 }],
  ])('is refused with %s', async (code, terms) => {
    const { body } = await sign(await teacher(), terms).expect(400);

    expect(body.code).toBe(code);
  });

  it('keeps a trial period and its renewal, held to the first day when that moves', async () => {
    const trial = { trialEndDate: '2026-11-30', trialRenewedUntil: '2027-02-28' };
    const { body } = await sign(await teacher(), trial).expect(201);
    expect(body).toMatchObject(trial);

    const late = await change(body, { startDate: '2026-12-01' }).expect(400);
    expect(late.body.code).toBe('TRIAL_BEFORE_START');
    await change(body, { trialEndDate: null }).expect(400);
    const without = await change(body, { trialEndDate: null, trialRenewedUntil: null }).expect(200);
    expect(without.body).toMatchObject({ trialEndDate: null, trialRenewedUntil: null });
  });

  it('leaves what was written before these rules open to correction', async () => {
    const contract = await payroll.hire(await teacher(), 900, { startDate: '2026-09-01' });
    await harness.prisma.employmentContract.update({
      where: { id: contract.id },
      data: { type: 'CDD', trialEndDate: new Date('2027-08-31T00:00:00.000Z') },
    });

    await change(contract, { baseSalary: 950, notes: 'Dossier à compléter' }).expect(200);
    await change(contract, { weeklyHours: 20 }).expect(200);
  });

  it('pays by the hour from the hours that were signed, and says so on the draft', async () => {
    const employee = await teacher();
    const contract = await sign(employee, {
      type: 'TEMPS_PARTIEL',
      payBasis: 'HOURLY',
      weeklyHours: 20,
      baseSalary: 12.5,
    }).expect(201);

    const { body } = await payroll.generate(employee, '2026-10').expect(201);

    // 20 hours × 52 weeks / 12 months, at 12,500 dinars.
    expect(body).toMatchObject({
      baseSalary: '1083.333',
      netSalary: '1083.333',
      hourlyPay: { rate: '12.5', weeklyHours: 20, monthlyHours: '86.67' },
    });
    const noHours = await change(contract.body, { weeklyHours: null }).expect(400);
    expect(noHours.body.code).toBe('CONTRACT_NEEDS_HOURS');
  });

  it('does not turn rates into salaries while the salary has changes', async () => {
    const { body } = await sign(await teacher(), { weeklyHours: 20 }).expect(201);
    await harness
      .as(payroll.direction)
      .post(`${CONTRACTS}/${body.id}/salary-steps`)
      .send({ effectiveOn: '2026-11-01', baseSalary: 1300 })
      .expect(201);

    const refused = await change(body, { payBasis: 'HOURLY', baseSalary: 13 }).expect(400);

    expect(refused.body.code).toBe('PAY_BASIS_WITH_SALARY_CHANGES');
  });

  describe('the last day', () => {
    it('is recorded with its reason, next to the term that was signed', async () => {
      const { school: own, payroll: owner } = await Payroll.open(harness);
      const employee = await harness.account(own, UserRole.TEACHER);
      const contract = await owner.hire(employee, 900, {
        startDate: '2025-09-01',
        endDate: '2035-08-31',
      });
      const endedOn = dayFromToday(-3);

      const { body } = await harness
        .as(owner.direction)
        .post(`${CONTRACTS}/${contract.id}/end`)
        .send({ endedOn, endReason: 'RESIGNATION' })
        .expect(201);

      expect(body).toMatchObject({
        status: 'ENDED',
        endDate: '2035-08-31T00:00:00.000Z',
        endedOn,
        endReason: 'RESIGNATION',
      });
      expect(await harness.traces(own, 'contract.ended')).toMatchObject([
        { metadata: { values: { endReason: { from: null, to: 'RESIGNATION' } } } },
      ]);
    });

    it('is one of the days of the contract', async () => {
      const employee = await teacher();
      const contract = await payroll.hire(employee, 900, {
        startDate: '2025-09-01',
        endDate: dayFromToday(60),
      });

      const late = await end(contract, { endedOn: dayFromToday(61) }).expect(400);
      expect(late.body.code).toBe('CONTRACT_ENDS_AFTER_TERM');
      const early = await end(contract, { endedOn: '2025-08-31' }).expect(400);
      expect(early.body.code).toBe('END_BEFORE_START');
      await end(contract, { endedOn: null }).expect(400);
      await end(contract, { endReason: 'BORED' }).expect(400);
    });

    it('to come leaves the contract running, and is not told to its employee', async () => {
      const employee = await teacher();
      const contract = await payroll.hire(employee, 900);
      const endedOn = dayFromToday(20);

      const { body } = await end(contract, { endedOn, endReason: 'AGREEMENT' }).expect(201);

      expect(body).toMatchObject({ status: 'ACTIVE', endedOn, endReason: 'AGREEMENT' });
      const own = await harness.as(employee).get(`${CONTRACTS}/${contract.id}`).expect(200);
      expect(own.body).toMatchObject({ status: 'ACTIVE', endedOn: null, endReason: null });
      // Nobody is hired twice for the same days.
      await sign(employee, { startDate: endedOn }).expect(409);
      await sign(employee, { startDate: dayFromToday(21) }).expect(201);
    });

    it('is corrected, or taken back: the contract runs again', async () => {
      const contract = await payroll.hire(await teacher(), 900);
      await end(contract).expect(201);

      const moved = await change(contract, { endedOn: '2026-10-31', endReason: 'TRIAL' });
      expect(moved.body).toMatchObject({
        status: 'ENDED',
        endedOn: '2026-10-31',
        endReason: 'TRIAL',
      });
      const back = await change(contract, { endedOn: null }).expect(200);
      expect(back.body).toMatchObject({ status: 'ACTIVE', endedOn: null, endReason: null });
    });
  });

  it('finds the trial periods and the terms that end within thirty days', async () => {
    const { school: own, payroll: owner } = await Payroll.open(harness);
    const hire = async (lastName: string, terms: object) => {
      const employee = await harness.account(own, UserRole.STAFF, { lastName });
      const started = { startDate: dayFromToday(-100), ...terms };
      return (await sign(employee, started, owner.direction).expect(201)).body;
    };
    const fixed = { type: 'CDD', fixedTermReason: 'INCREASE' };
    await hire('Essai', { trialEndDate: dayFromToday(30) });
    await hire('Terme', { ...fixed, endDate: dayFromToday(0) });
    await hire('Plus tard', { ...fixed, endDate: dayFromToday(31) });
    await hire('Essai renouvelé', {
      trialEndDate: dayFromToday(-20),
      trialRenewedUntil: dayFromToday(40),
    });
    await hire('Essai passé', { trialEndDate: dayFromToday(-1) });
    const leaving = await hire('Départ prévu', { ...fixed, endDate: dayFromToday(10) });
    await harness
      .as(owner.direction)
      .post(`${CONTRACTS}/${leaving.id}/end`)
      .send({ endedOn: dayFromToday(5) })
      .expect(201);

    const { body } = await harness.as(owner.direction).get(`${CONTRACTS}?dueSoon=true`).expect(200);
    const names = body.items.map(({ employeeName }: { employeeName: string }) => employeeName);
    expect(names.join()).toMatch(/Essai(,|$)/);
    expect(names.join()).toContain('Terme');
    expect(body.total).toBe(2);

    const countFor = async (reader: Account) =>
      (await harness.as(reader).get('/api/dashboard/overview').expect(200)).body.contractsDue;
    expect(await countFor(owner.direction)).toBe(2);
    expect(await countFor(await harness.account(own, UserRole.TEACHER))).toBeNull();
    expect(await countFor(payroll.direction)).toBe(0);
  });
});
