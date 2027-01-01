/** What an employee leaves behind when their account is closed, by the school or by themselves. */
import { isoDateIn } from '@ecole-saas/shared';
import type { Tenant } from '@prisma/client';
import { UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { FIXTURE_PASSWORD } from './support/accounts-harness';
import { itIs } from './support/clock';
import { Payroll } from './support/payroll';
import { type Account, SchoolHarness } from './support/school-harness';

const TUNIS = 'Africa/Tunis';
const KINDS = [
  { role: UserRole.TEACHER, path: 'teachers' },
  { role: UserRole.STAFF, path: 'staff' },
] as const;

describe('The departure of an employee (e2e)', () => {
  itIs('2026-11-20T09:00:00Z');

  let harness: SchoolHarness;
  let school: Tenant;
  let payroll: Payroll;

  beforeAll(async () => {
    harness = await SchoolHarness.start('departure');
    ({ school, payroll } = await Payroll.open(harness));
  }, 60_000);

  afterAll(() => harness.stop());

  const askLeave = async (employee: Account, startDate: string) =>
    (
      await harness
        .as(employee)
        .post('/api/hr/leaves')
        .send({ type: 'PAID', startDate, endDate: startDate })
        .expect(201)
    ).body as { id: string };
  const itemsOf = async (path: string, { user }: Account) => {
    const { body } = await harness
      .as(payroll.direction)
      .get(`/api/hr/${path}?userId=${user.id}`)
      .expect(200);
    return body.items as Record<string, unknown>[];
  };

  it.each(KINDS)('of a $role ends what was still open', async ({ role, path }) => {
    const employee = await harness.account(school, role);
    const running = await payroll.hire(employee, 1200, {
      startDate: '2025-09-01',
      endDate: '2027-06-30',
    });
    const past = await payroll.hire(employee, 900, {
      startDate: '2024-09-01',
      endDate: '2025-06-30',
    });
    await payroll.hire(employee, 1500, { startDate: '2027-07-01' });
    await askLeave(employee, '2027-01-11');
    const accepted = await askLeave(employee, '2026-01-10');
    await harness
      .as(payroll.direction)
      .post(`/api/hr/leaves/${accepted.id}/review`)
      .send({ status: 'APPROVED' })
      .expect(201);

    await harness
      .as(payroll.direction)
      .patch(`/api/users/${path}/${employee.user.id}`)
      .send({ isActive: false })
      .expect(200);

    const today = `${isoDateIn(TUNIS)}T00:00:00.000Z`;
    expect(await itemsOf('contracts', employee)).toMatchObject([
      // The one that had not started will never be: it is gone.
      { id: running.id, status: 'ENDED', endDate: today, employeeActive: false },
      { id: past.id, status: 'ENDED', endDate: '2025-06-30T00:00:00.000Z' },
    ]);
    expect(await itemsOf('leaves', employee)).toMatchObject([
      { id: accepted.id, status: 'APPROVED' },
    ]);
    // The month of the departure is still to be paid.
    await payroll.generate(employee, isoDateIn(TUNIS).slice(0, 7)).expect(201);
  });

  it('is recorded, contract by contract, under the name of who closed the account', async () => {
    const { school: own, payroll: owner } = await Payroll.open(harness);
    const employee = await harness.account(own, UserRole.TEACHER);
    const contract = await owner.hire(employee, 1200);
    const leave = await askLeave(employee, '2027-01-11');

    await harness.as(owner.direction).delete(`/api/users/teachers/${employee.user.id}`).expect(204);

    const director = owner.direction.user.id;
    expect(await harness.traces(own, 'contract.ended')).toMatchObject([
      {
        userId: director,
        metadata: { contractId: contract.id, because: 'account_closed' },
      },
    ]);
    expect(await harness.traces(own, 'leave.cancelled')).toMatchObject([
      {
        userId: director,
        metadata: { leaveId: leave.id, statusBefore: 'PENDING', because: 'account_closed' },
      },
    ]);
  });

  it.each(KINDS)(
    'of a $role who closes their own account ends nothing: the direction is told',
    async ({ role }) => {
      const { school: own, payroll: owner } = await Payroll.open(harness);
      const employee = await harness.account(own, role, { firstName: 'Rym', lastName: 'Jaziri' });
      const contract = await owner.hire(employee, 1200);
      const leave = await askLeave(employee, '2027-01-11');

      await harness
        .as(employee)
        .post('/api/users/me/delete')
        .send({ currentPassword: FIXTURE_PASSWORD })
        .expect(204);

      const file = async (path: string) =>
        (await harness.as(owner.direction).get(`/api/hr/${path}`).expect(200)).body.items;
      expect(await file('contracts')).toMatchObject([
        { id: contract.id, status: 'ACTIVE', endDate: null, employeeActive: false },
      ]);
      expect(await file('leaves')).toMatchObject([{ id: leave.id, status: 'PENDING' }]);
      expect(await harness.traces(own, 'contract.ended')).toEqual([]);
      await owner.generate(employee, '2026-11').expect(201);

      const told = await harness.accounts.eventually(
        () =>
          harness.prisma.notification.findMany({
            where: { userId: owner.direction.user.id, title: { contains: 'supprimé son compte' } },
          }),
        (notices) => notices.length === 1,
      );
      expect(told[0]?.body).toBe(
        "Rym Jaziri a supprimé son compte Klasso. Son contrat court toujours : s'il est terminé, donnez-lui une date de fin.",
      );
    },
  );

  it('leaves the direction free to pay a notice period, which is recorded', async () => {
    const { school: own, payroll: owner } = await Payroll.open(harness);
    const employee = await harness.account(own, UserRole.STAFF);
    const contract = await owner.hire(employee, 1200);
    await harness.as(owner.direction).delete(`/api/users/staff/${employee.user.id}`).expect(204);

    const { body } = await harness
      .as(owner.direction)
      .patch(`/api/hr/contracts/${contract.id}`)
      .send({ endDate: '2026-12-20' })
      .expect(200);

    expect(body).toMatchObject({ status: 'ACTIVE', employeeActive: false });
    expect(await harness.traces(own, 'contract.updated')).toMatchObject([
      {
        userId: owner.direction.user.id,
        metadata: {
          contractId: contract.id,
          values: {
            status: { from: 'ENDED', to: 'ACTIVE' },
            endDate: { to: '2026-12-20T00:00:00.000Z' },
          },
        },
      },
    ]);
  });

  it('is not undone when the account is opened again', async () => {
    const employee = await harness.account(school, UserRole.TEACHER);
    await payroll.hire(employee, 1200);
    const patch = (isActive: boolean) =>
      harness
        .as(payroll.direction)
        .patch(`/api/users/teachers/${employee.user.id}`)
        .send({ isActive })
        .expect(200);

    await patch(false);
    await patch(true);

    expect(await itemsOf('contracts', employee)).toMatchObject([
      { status: 'ENDED', employeeActive: true },
    ]);
  });
});
