/** The catalogue of fees: what the direction writes in it, and what it may take out. */
import { currentSchoolYear } from '@ecole-saas/shared';
import { FeeAssignmentStatus } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { FeeOffice } from './support/fee-office';
import { SchoolHarness } from './support/school-harness';

describe('The catalogue of fees (e2e)', () => {
  let harness: SchoolHarness;
  let office: FeeOffice;

  beforeAll(async () => {
    harness = await SchoolHarness.start('fee-catalogue');
    office = await FeeOffice.open(harness);
  }, 60_000);

  afterAll(async () => {
    await harness.stop();
  });

  const lastTrace = async (action: string) =>
    (await harness.traces(office.school, action)).at(-1)?.metadata;
  const listed = async (id: string) =>
    (await office.get('fee-types')).body.find((fee: { id: string }) => fee.id === id);

  describe('Writing in it', () => {
    it('adds a fee, with its author in the journal', async () => {
      const fee = await office.fee({
        name: '  Cantine ',
        defaultAmount: 80.5,
        recurrence: 'MONTHLY',
      });

      expect(await listed(fee.id)).toEqual({
        id: fee.id,
        name: 'Cantine',
        category: 'STANDARD',
        defaultAmount: 80.5,
        recurrence: 'MONTHLY',
        level: null,
        schoolYear: currentSchoolYear(),
        active: true,
        assignedCount: 0,
      });
      const [trace] = await harness.traces(office.school, 'fee_type.created');
      expect(trace?.userId).toBe(office.direction.user.id);
      expect(trace?.metadata).toMatchObject({ feeTypeId: fee.id, defaultAmount: 80.5 });
    });

    it.each([
      ['left empty', undefined],
      ['emptied', ''],
      ['null', null],
      ['below zero', -1],
      ['finer than a millime', 80.1234],
      ['written as a text', '80'],
    ])('refuses an amount %s', async (_, defaultAmount) => {
      const { status } = await office.post('fee-types', {
        name: 'Cantine',
        category: 'STANDARD',
        recurrence: 'MONTHLY',
        schoolYear: currentSchoolYear(),
        defaultAmount,
      });

      expect(status).toBe(400);
    });

    it.each([
      ['a blank name', { name: '   ' }],
      ['a year that is not one', { schoolYear: '2026-2028' }],
    ])('refuses %s', async (_, wrong) => {
      const { status } = await office.post('fee-types', {
        name: 'Cantine',
        category: 'STANDARD',
        recurrence: 'MONTHLY',
        schoolYear: currentSchoolYear(),
        defaultAmount: 80,
        ...wrong,
      });

      expect(status).toBe(400);
    });

    it('keeps the old price when it changes', async () => {
      const fee = await office.fee({ defaultAmount: 1500 });

      const { status, body } = await office.patch(`fee-types/${fee.id}`, { defaultAmount: 1050 });

      expect(status).toBe(200);
      expect(body).toMatchObject({ id: fee.id, defaultAmount: 1050 });
      expect(await lastTrace('fee_type.updated')).toEqual({
        feeTypeId: fee.id,
        name: 'Scolarité',
        fields: ['defaultAmount'],
        values: { defaultAmount: { from: 1500, to: 1050 } },
      });
    });

    it('writes nothing in the journal when nothing changes', async () => {
      const fee = await office.fee();
      const before = await harness.traces(office.school, 'fee_type.updated');

      await office.patch(`fee-types/${fee.id}`, { defaultAmount: 900, active: true });

      expect(await harness.traces(office.school, 'fee_type.updated')).toHaveLength(before.length);
    });

    it('does not take the text "false" for true', async () => {
      const fee = await office.fee();

      expect((await office.patch(`fee-types/${fee.id}`, { active: 'false' })).status).toBe(400);
      expect((await office.patch(`fee-types/${fee.id}`, { active: false })).body.active).toBe(
        false,
      );
    });
  });

  describe('Taking a fee out', () => {
    it('deletes one that nobody owes', async () => {
      const fee = await office.fee({ name: 'Sortie' });

      expect((await office.delete(`fee-types/${fee.id}`)).status).toBe(204);

      expect(await listed(fee.id)).toBeUndefined();
      expect(await lastTrace('fee_type.deleted')).toMatchObject({
        feeTypeId: fee.id,
        name: 'Sortie',
      });
    });

    it('asks what to do with the pupils who owe it', async () => {
      const { schoolClass } = await office.classOf(2);
      const fee = await office.fee();
      await office.assign(fee.id, { classId: schoolClass.id });

      const refusal = await office.delete(`fee-types/${fee.id}`);

      expect(refusal.status).toBe(409);
      expect(refusal.body).toMatchObject({ code: 'FEE_TYPE_ASSIGNED', assignedCount: 2 });
      expect(await listed(fee.id)).toMatchObject({ assignedCount: 2 });
      expect(await office.unpaid(`?feeTypeId=${fee.id}&when=upcoming`)).toHaveLength(2);
    });

    it('cancels what they owe when asked to, so that the fee can be made again', async () => {
      const { schoolClass, pupils } = await office.classOf(2);
      const fee = await office.fee();
      await office.assign(fee.id, { classId: schoolClass.id, installments: 3 });

      expect((await office.delete(`fee-types/${fee.id}?assignments=cancel`)).status).toBe(204);

      const left = await office.prisma.feeAssignment.findMany({
        where: { feeTypeId: fee.id },
        include: { installments: true },
      });
      expect(left).toHaveLength(2);
      for (const { status, installments } of left) {
        expect(status).toBe(FeeAssignmentStatus.CANCELLED);
        expect(installments).toEqual([]);
      }
      expect(await lastTrace('fee_type.deleted')).toMatchObject({
        feeTypeId: fee.id,
        cancelledAssignmentIds: expect.arrayContaining(left.map(({ id }) => id)),
        studentIds: expect.arrayContaining(pupils.map(({ id }) => id)),
      });
    });

    it('refuses, with the figures, once a family was invoiced', async () => {
      const { schoolClass } = await office.classOf(2);
      const fee = await office.fee();
      await office.assign(fee.id, { classId: schoolClass.id });
      const [first] = await office.unpaid(`?feeTypeId=${fee.id}&when=upcoming`);
      await office.post(`installments/${first!.installmentId}/invoice`);

      const refusal = await office.delete(`fee-types/${fee.id}?assignments=cancel`);

      expect(refusal.status).toBe(409);
      expect(refusal.body).toMatchObject({
        code: 'FEE_TYPE_INVOICED',
        assignedCount: 2,
        invoicedCount: 1,
      });
      expect(await listed(fee.id)).toMatchObject({ assignedCount: 2 });
    });

    it('accepts again once that invoice was cancelled', async () => {
      const { schoolClass } = await office.classOf(1);
      const fee = await office.fee();
      await office.assign(fee.id, { classId: schoolClass.id });
      const [line] = await office.unpaid(`?feeTypeId=${fee.id}&when=upcoming`);
      const { body } = await office.post(`installments/${line!.installmentId}/invoice`);
      await office.delete(`invoices/${body.invoiceId}`);

      expect((await office.delete(`fee-types/${fee.id}?assignments=cancel`)).status).toBe(204);
    });
  });

  it('is closed to another school', async () => {
    const neighbour = await FeeOffice.open(harness);
    const fee = await office.fee();

    expect((await neighbour.patch(`fee-types/${fee.id}`, { name: 'Pris' })).body.code).toBe(
      'FEE_TYPE_NOT_FOUND',
    );
    expect((await neighbour.delete(`fee-types/${fee.id}`)).status).toBe(404);
    expect((await neighbour.get('fee-types')).body).toEqual([]);
    expect(await listed(fee.id)).toMatchObject({ name: 'Scolarité' });
  });
});
