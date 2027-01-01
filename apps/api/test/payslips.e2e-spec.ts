/**
 * How a payslip is made: from the contract of its month, line by line, issued once and
 * then never changed. Everything goes through the API and the real database.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { itIs } from './support/clock';
import { Payroll } from './support/payroll';
import { type Account, SchoolHarness } from './support/school-harness';

describe('Payslips (e2e)', () => {
  itIs('2027-06-15T09:00:00Z');

  let harness: SchoolHarness;
  let school: Tenant;
  let payroll: Payroll;
  let teacher: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('payslips');
    ({ school, payroll } = await Payroll.open(harness));
  });

  // Somebody new each time: a month holds one payslip for each person.
  beforeEach(async () => {
    teacher = await harness.account(school, UserRole.TEACHER);
  });

  afterAll(async () => {
    await harness.stop();
  });

  describe('the contract it is made from', () => {
    it('is the one of the month, not the one prepared for later', async () => {
      await payroll.hire(teacher, 2000, { startDate: '2025-09-01', endDate: '2026-12-31' });
      await payroll.hire(teacher, 2400, { startDate: '2027-01-01' });

      const december = await payroll.generate(teacher, '2026-12').expect(201);
      const january = await payroll.generate(teacher, '2027-01').expect(201);

      expect(december.body.baseSalary).toBe('2000');
      expect(january.body.baseSalary).toBe('2400');
    });

    it('covers its first and its last month, and none after', async () => {
      await payroll.hire(teacher, 900, { startDate: '2026-02-28', endDate: '2026-06-01' });

      await payroll.generate(teacher, '2026-02').expect(201);
      await payroll.generate(teacher, '2026-06').expect(201);
      const before = await payroll.generate(teacher, '2026-01').expect(400);
      const after = await payroll.generate(teacher, '2026-07').expect(400);

      expect(before.body.code).toBe('NO_ACTIVE_CONTRACT');
      expect(after.body.code).toBe('NO_ACTIVE_CONTRACT');
    });

    it('still pays a past month once it has ended, and nothing beyond the day it was ended', async () => {
      const contract = await payroll.hire(teacher, 1500, {
        startDate: '2025-09-01',
        endDate: '2035-08-31',
      });

      await harness.as(payroll.direction).post(`/api/hr/contracts/${contract.id}/end`).expect(201);

      await payroll.generate(teacher, '2025-10').expect(201);
      const { body } = await harness
        .as(payroll.direction)
        .get(`/api/hr/contracts/${contract.id}`)
        .expect(200);
      expect(body).toMatchObject({
        status: 'ENDED',
        // What was signed is kept, next to what happened.
        endDate: '2035-08-31T00:00:00.000Z',
        endedOn: '2027-06-15',
      });
    });

    it('pays again once the end of a contract that is over is moved, or taken off', async () => {
      const contract = await payroll.hire(teacher, 1500, {
        startDate: '2025-09-01',
        endDate: '2027-02-10',
      });
      const path = `/api/hr/contracts/${contract.id}`;
      const moveEnd = async (endDate: string | null) =>
        (await harness.as(payroll.direction).patch(path).send({ endDate }).expect(200)).body;
      await harness.as(payroll.direction).post(`${path}/end`).expect(201);
      await payroll.generate(teacher, '2027-03').expect(400);

      // A notice period that is paid.
      expect(await moveEnd('2027-07-10')).toMatchObject({ status: 'ACTIVE' });
      await payroll.generate(teacher, '2027-03').expect(201);

      // Ended by mistake.
      await harness.as(payroll.direction).post(`${path}/end`).expect(201);
      expect(await moveEnd(null)).toMatchObject({ status: 'ACTIVE', endDate: null });
      await payroll.generate(teacher, '2027-04').expect(201);
    });

    it('is for a month that has begun', async () => {
      await payroll.hire(teacher, 900);

      await payroll.generate(teacher, '2027-06').expect(201);
      const { body } = await payroll.generate(teacher, '2027-07').expect(400);

      expect(body.code).toBe('PAYSLIP_MONTH_TO_COME');
    });

    it('cannot issue a draft written for a month to come before that was refused', async () => {
      await payroll.hire(teacher, 900);
      const draft = await payroll.draft(teacher, '2027-06');
      await harness.prisma.payslip.update({ where: { id: draft.id }, data: { period: '2028-06' } });

      const { body } = await payroll.issue(draft).expect(400);

      expect(body.code).toBe('PAYSLIP_MONTH_TO_COME');
    });

    it('says which days it covers when it is not the whole month', async () => {
      await payroll.hire(teacher, 1200, { startDate: '2026-11-24' });

      const november = await payroll.generate(teacher, '2026-11').expect(201);
      const december = await payroll.generate(teacher, '2026-12').expect(201);

      const days = { firstDay: '2026-11-24', lastDay: '2026-11-30' };
      expect(november.body).toMatchObject({ baseSalary: '1200', partialMonth: days });
      expect((await payroll.read(november.body)).body.partialMonth).toEqual(days);
      expect(december.body.partialMonth).toBeNull();
    });
  });

  describe('a draft', () => {
    it('is made again after it was deleted, with the new salary and none of its lines', async () => {
      const contract = await payroll.hire(teacher, 2000);
      const draft = await payroll.draft(teacher, '2026-12');
      await payroll.add(draft, 'EARNING', 150).expect(201);
      await payroll.remove(draft).expect(204);
      await harness
        .as(payroll.direction)
        .patch(`/api/hr/contracts/${contract.id}`)
        .send({ baseSalary: 2100.5 })
        .expect(200);

      const again = await payroll.generate(teacher, '2026-12').expect(201);

      expect(again.body).toMatchObject({
        status: 'DRAFT',
        baseSalary: '2100.5',
        grossSalary: '2100.5',
        netSalary: '2100.5',
        components: [],
      });
    });

    it('is the only one of its month, also when it is asked for twice at once', async () => {
      await payroll.hire(teacher, 2000);

      const answers = await Promise.all([
        payroll.generate(teacher, '2026-12'),
        payroll.generate(teacher, '2026-12'),
      ]);

      expect(answers.map(({ status }) => status).sort()).toEqual([201, 409]);
      expect(answers.find(({ status }) => status === 409)?.body.code).toBe('PAYSLIP_PERIOD_EXISTS');
    });

    it('counts every line, even those added at the same moment', async () => {
      await payroll.hire(teacher, 1000);
      const draft = await payroll.draft(teacher, '2026-12');

      await Promise.all(
        Array.from({ length: 10 }, (_, i) =>
          payroll.add(draft, i % 2 ? 'DEDUCTION' : 'EARNING', i + 0.125).expect(201),
        ),
      );

      const { body } = await payroll.read(draft).expect(200);
      expect(body.components).toHaveLength(10);
      // Earnings 0, 2, 4, 6, 8 and deductions 1, 3, 5, 7, 9, each with 0.125 more.
      expect(body).toMatchObject({
        grossSalary: '1020.625',
        totalDeductions: '25.625',
        netSalary: '995',
      });
    });

    it('lists what is earned, then what is taken off, each as it was entered', async () => {
      await payroll.hire(teacher, 1000);
      const draft = await payroll.draft(teacher, '2026-12');

      await payroll.add(draft, 'DEDUCTION', 200, 'Avance').expect(201);
      await payroll.add(draft, 'EARNING', 60, 'Prime de transport').expect(201);
      await payroll.add(draft, 'DEDUCTION', 50, 'Absence').expect(201);
      await payroll.add(draft, 'EARNING', 120, 'Heures en plus').expect(201);

      const { body } = await payroll.read(draft).expect(200);
      expect(body.components.map(({ label }: { label: string }) => label)).toEqual([
        'Prime de transport',
        'Heures en plus',
        'Avance',
        'Absence',
      ]);
    });
  });

  describe('issuing', () => {
    it('is refused while the net is below zero', async () => {
      await payroll.hire(teacher, 800);
      const draft = await payroll.draft(teacher, '2026-12');
      await payroll.add(draft, 'DEDUCTION', 900, 'Avance').expect(201);

      const { body } = await payroll.issue(draft).expect(400);

      expect(body.code).toBe('PAYSLIP_NEGATIVE_NET');
      expect((await payroll.read(draft)).body.status).toBe('DRAFT');
    });

    it('takes in a line sent at the same moment, or refuses it', async () => {
      await payroll.hire(teacher, 1000);
      const draft = await payroll.draft(teacher, '2026-12');

      const [line] = await Promise.all([
        payroll.add(draft, 'DEDUCTION', 73.44, 'Avance'),
        payroll.issue(draft).expect(201),
      ]);

      const { body } = await payroll.read(draft).expect(200);
      expect(body.status).toBe('ISSUED');
      expect(body.netSalary).toBe(line.status === 201 ? '926.56' : '1000');
      expect(body.components).toHaveLength(line.status === 201 ? 1 : 0);
    });
  });

  describe('once issued', () => {
    it('it can be neither changed nor deleted', async () => {
      await payroll.hire(teacher, 1000);
      const payslip = await payroll.issued(teacher, '2026-12');

      const change = await payroll.add(payslip, 'EARNING', 10).expect(400);
      const removal = await payroll.remove(payslip).expect(400);

      expect(change.body.code).toBe('PAYSLIP_NOT_EDITABLE');
      expect(removal.body.code).toBe('PAYSLIP_ISSUED');
      expect((await payroll.read(payslip)).body.status).toBe('ISSUED');
    });

    it('it is cancelled with a reason, and stays readable next to the one that replaces it', async () => {
      await payroll.hire(teacher, 1000);
      const payslip = await payroll.issued(teacher, '2026-12');

      await payroll.cancel(payslip).expect(400);
      await payroll.cancel(payslip, '   ').expect(400);
      const cancelled = await payroll.cancel(payslip, 'Prime oubliée').expect(201);
      expect(cancelled.body).toMatchObject({ status: 'CANCELLED', netSalary: '1000' });

      const replacement = await payroll.draft(teacher, '2026-12');
      await payroll.add(replacement, 'EARNING', 150, 'Prime de rentrée').expect(201);
      await payroll.issue(replacement).expect(201);

      const { body } = await payroll.read(replacement).expect(200);
      expect(body).toMatchObject({ status: 'ISSUED', netSalary: '1150' });
      expect(body.cancelledVersions).toEqual([
        expect.objectContaining({
          reason: 'Prime oubliée',
          netSalary: '1000',
          issuedAt: payslip.issuedAt,
        }),
      ]);
    });

    it('only an issued one is cancelled: a draft is deleted', async () => {
      await payroll.hire(teacher, 1000);
      const draft = await payroll.draft(teacher, '2026-12');

      const { body } = await payroll.cancel(draft, 'Erreur').expect(400);

      expect(body.code).toBe('PAYSLIP_NOT_ISSUED');
    });
  });

  it('records who did what, with the amounts before and after', async () => {
    await payroll.hire(teacher, 1000);
    const payslip = await payroll.draft(teacher, '2026-12');
    const { body } = await payroll.add(payslip, 'EARNING', 150, 'Prime').expect(201);
    await harness
      .as(payroll.direction)
      .delete(`/api/hr/payslips/${payslip.id}/components/${body.components[0].id}`)
      .expect(200);
    await payroll.issue(payslip).expect(201);
    await payroll.cancel(payslip, 'Mauvais mois').expect(201);

    const traces = (await harness.traces(school, 'payslip.')).filter(
      ({ metadata }) => (metadata as { payslipId: string }).payslipId === payslip.id,
    );

    expect(traces.map(({ action }) => action)).toEqual([
      'payslip.generated',
      'payslip.component_added',
      'payslip.component_removed',
      'payslip.issued',
      'payslip.cancelled',
    ]);
    expect(traces.every(({ userId }) => userId === payroll.direction.user.id)).toBe(true);
    const line = { label: 'Prime', kind: 'EARNING', amount: '150' };
    expect(traces.map(({ metadata }) => metadata)).toEqual([
      expect.objectContaining({
        employeeId: teacher.user.id,
        period: '2026-12',
        netSalary: '1000',
      }),
      expect.objectContaining({ component: line, netBefore: '1000', netAfter: '1150' }),
      expect.objectContaining({ component: line, netBefore: '1150', netAfter: '1000' }),
      expect.objectContaining({ netSalary: '1000' }),
      expect.objectContaining({ reason: 'Mauvais mois', netSalary: '1000' }),
    ]);
  });
});
