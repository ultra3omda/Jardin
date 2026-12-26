/** An archiving that was a mistake: bringing the pupil back gives back the fees it had cancelled. */
import type { Prisma, Student } from '@prisma/client';
import type { Response } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { dayFromNow, FeeOffice, type FeeType } from './support/fee-office';
import { heldOpen, untilTheyWait } from './support/held-open';
import { SchoolHarness } from './support/school-harness';

interface Instalment {
  id: string;
  label: string;
  dueDate: string;
  amount: number;
}

interface Owed {
  id: string;
  installments: Instalment[];
}

describe('Bringing back a pupil whose fees were cancelled (e2e)', () => {
  let harness: SchoolHarness;
  let office: FeeOffice;

  beforeAll(async () => {
    harness = await SchoolHarness.start('fee-returning');
  }, 60_000);

  beforeEach(async () => {
    office = await FeeOffice.open(harness);
  });

  afterAll(async () => {
    await harness.stop();
  });

  /** A pupil who owes 800 dinars in eight months, the first of which is due in ten days. */
  async function owing(invoiced = 0): Promise<{ pupil: Student; fee: FeeType; owed: Owed }> {
    const { schoolClass, pupils } = await office.classOf(1);
    const fee = await office.fee({ defaultAmount: 800 });
    await office.assign(fee.id, {
      classId: schoolClass.id,
      installments: 8,
      firstDueDate: dayFromNow(10),
    });
    const pupil = pupils[0]!;
    for (const { id } of (await owedBy(pupil))!.installments.slice(0, invoiced)) {
      await office.post(`installments/${id}/invoice`);
    }
    return { pupil, fee, owed: (await owedBy(pupil))! };
  }

  const owedBy = async ({ id }: Student): Promise<Owed | undefined> =>
    (await office.get(`fee-assignments?studentId=${id}`)).body.items[0];
  /** The instalments are written again: everything but their ids is as it was. */
  const asRead = (owed: Owed | undefined) =>
    owed && { ...owed, installments: owed.installments.map(({ id: _, ...rest }) => rest) };
  const archive = async ({ id }: Student, choice = 'cancel') =>
    harness.as(office.direction).delete(`/api/students/${id}?openBalance=${choice}`).expect(204);
  const restore = async ({ id }: Student) => {
    const { status, body } = await harness.as(office.direction).post(`/api/students/${id}/restore`);
    return { status, owedAgain: body.owedAgain, code: body.code };
  };
  const lastTrace = async (action: string) => (await harness.traces(office.school, action)).at(-1)!;

  it('gives back what the archiving had cancelled of a fee, as it was', async () => {
    const { pupil, owed } = await owing(1);
    await archive(pupil);
    expect((await owedBy(pupil))!.installments).toHaveLength(1);

    expect(await restore(pupil)).toMatchObject({
      status: 200,
      owedAgain: { count: 7, amount: 700, late: 0 },
    });

    expect(asRead(await owedBy(pupil))).toEqual(asRead(owed));
  });

  it('gives back a fee that it had cancelled whole', async () => {
    const { pupil, owed } = await owing();
    await archive(pupil);
    expect(await owedBy(pupil)).toBeUndefined();

    expect((await restore(pupil)).owedAgain).toEqual({ count: 8, amount: 800, late: 0 });

    expect(asRead(await owedBy(pupil))).toEqual(asRead(owed));
  });

  it('says which of them have fallen due since', async () => {
    const { pupil } = await owing();
    await archive(pupil);
    await stayAway(45);

    expect((await restore(pupil)).owedAgain).toEqual({ count: 8, amount: 800, late: 2 });

    expect(await office.unpaid(`?studentId=${pupil.id}`)).toHaveLength(2);
  });

  /** As if these days had gone by since the archiving. */
  async function stayAway(days: number): Promise<void> {
    const { id, metadata } = await lastTrace('student.deleted');
    const trace = metadata as unknown as { takenBack: { installments: Instalment[] }[] };
    const earlier = (day: string) =>
      new Date(Date.parse(day) - days * 86_400_000).toISOString().slice(0, 10);
    const takenBack = trace.takenBack.map((fee) => ({
      ...fee,
      installments: fee.installments.map((each) => ({ ...each, dueDate: earlier(each.dueDate) })),
    }));
    const moved = { ...trace, takenBack } as unknown as Prisma.InputJsonObject;
    await office.prisma.auditLog.update({ where: { id }, data: { metadata: moved } });
  }

  it.each<[string, (owed: Owed) => Promise<Response>]>([
    ['got another amount', ({ id }) => office.patch(`fee-assignments/${id}`, { totalAmount: 150 })],
    ['was taken back', ({ id }) => office.post(`fee-assignments/${id}/cancel`)],
  ])('leaves alone a fee that %s in between', async (_, change) => {
    const { pupil, owed } = await owing();
    // Late, so that it stays, and not invoiced, so that the direction can still change it.
    await office.prisma.feeInstallment.update({
      where: { id: owed.installments[0]!.id },
      data: { dueDate: new Date(dayFromNow(-5)) },
    });
    await archive(pupil);
    expect((await change(owed)).ok).toBe(true);
    const left = await owedBy(pupil);

    expect((await restore(pupil)).owedAgain).toBeNull();

    expect(await owedBy(pupil)).toEqual(left && { ...left, studentLeft: false });
  });

  it('gives nothing back twice, nor what an earlier archiving had cancelled', async () => {
    const { pupil, owed } = await owing();
    await archive(pupil);
    const twice = await Promise.all([restore(pupil), restore(pupil)]);
    expect(twice.map(({ status }) => status).sort()).toEqual([200, 404]);

    await archive(pupil, 'keep');
    expect((await restore(pupil)).owedAgain).toBeNull();

    expect(asRead(await owedBy(pupil))).toEqual(asRead(owed));
  });

  it('gives nothing back of a fee that is being deleted', async () => {
    const { pupil, fee } = await owing();
    await archive(pupil);
    const finish = await heldOpen(harness.accounts, (tx) =>
      tx.feeType.update({ where: { id: fee.id }, data: { deletedAt: new Date() } }),
    );

    const back = restore(pupil);
    await untilTheyWait(harness.accounts, 1);
    await finish();

    expect(await back).toMatchObject({ status: 200, owedAgain: null });
    expect(await owedBy(pupil)).toBeUndefined();
  });

  it('counts whoever is coming back with a fee before it is deleted', async () => {
    const { pupil, fee, owed } = await owing();
    await archive(pupil);
    const finish = await heldOpen(harness.accounts, async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM fee_types WHERE id = ${fee.id} FOR SHARE`;
      await tx.feeAssignment.update({ where: { id: owed.id }, data: { status: 'DUE' } });
    });

    const deleted = office.delete(`fee-types/${fee.id}`);
    await untilTheyWait(harness.accounts, 1);
    await finish();

    expect(await deleted).toMatchObject({ status: 409, body: { code: 'FEE_TYPE_ASSIGNED' } });
  });

  it('leaves both in the journal: what was cancelled, then what came back', async () => {
    const { pupil, fee, owed } = await owing(7);
    await archive(pupil);
    const { label, dueDate } = owed.installments[7]!;

    expect((await lastTrace('student.deleted')).metadata).toMatchObject({
      takenBack: [
        {
          assignmentId: owed.id,
          feeTypeId: fee.id,
          feeName: 'Scolarité',
          totalAmount: 700,
          installments: [{ label, dueDate, amount: 100 }],
        },
      ],
    });

    await restore(pupil);

    expect((await lastTrace('student.restored')).metadata).toEqual({
      studentId: pupil.id,
      owedAgain: { count: 1, amount: 100 },
    });
  });
});
