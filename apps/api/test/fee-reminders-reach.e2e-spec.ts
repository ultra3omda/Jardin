/** Reminding a family that nothing gets to: no SMS, no mail, nothing on their phone. */
import type { AuditLog } from '@prisma/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { familyReminders } from './support/family-reminders';
import { FeeOffice, type UnpaidLine } from './support/fee-office';
import { SchoolHarness } from './support/school-harness';

const NOBODY_SKIPPED = { notDue: 0, recentlyReminded: 0, left: 0 };
const SENT = 'fee.reminders_sent';

describe('Reminding a family that nothing gets to (e2e)', () => {
  let harness: SchoolHarness;
  let office: FeeOffice;
  const families = familyReminders(() => office);
  const { parentOf, owing, change, textsLeave, remind, received, reminderOf, invented } = families;

  beforeAll(async () => {
    harness = await SchoolHarness.start('fee-reminders-reach');
  }, 60_000);

  beforeEach(async () => {
    office = await FeeOffice.open(harness);
  });

  afterEach(() => vi.restoreAllMocks());

  afterAll(async () => {
    await harness.stop();
  });

  const rounds = (): Promise<AuditLog[]> => harness.traces(office.school, SENT);

  it('names the pupil, and does not count it as sent: they only read it if they open Klasso', async () => {
    const { pupil, mother, late } = await owing(invented());

    const { body } = await remind(...late);

    expect(body).toEqual({
      sent: 0,
      withoutPhone: 0,
      outOfReach: [{ id: pupil.id, name: `${pupil.firstName} ${pupil.lastName}` }],
      withoutParent: [],
      skipped: NOBODY_SKIPPED,
    });
    expect((await reminderOf(mother)).body).toMatch(/600,000\sTND/);
    expect((await office.unpaid()).every(({ invoiceId }) => invoiceId !== null)).toBe(true);
  });

  it('names them all, in the order of a register, beside the families it reaches', async () => {
    const { pupils } = await office.owing(3);
    const [first, second, third] = pupils as [
      (typeof pupils)[0],
      (typeof pupils)[0],
      (typeof pupils)[0],
    ];
    await parentOf(third.id, invented());
    await parentOf(second.id);
    await parentOf(first.id, invented());

    const { body } = await remind(...(await office.unpaid()));

    expect(body).toMatchObject({ sent: 1, outOfReach: [{ id: first.id }, { id: third.id }] });
  });

  it('tells the other parent when nothing gets to the main contact', async () => {
    const { pupil, mother, late } = await owing({ ...invented(), isPrimaryContact: true });
    const father = await parentOf(pupil.id);

    const { body } = await remind(...late);

    expect(body).toMatchObject({ sent: 1, outOfReach: [] });
    expect((await reminderOf(father)).body).toMatch(/600,000\sTND/);
    // The main contact still finds it in their app.
    await reminderOf(mother);
  });

  it('writes to none of the others when nothing gets to any of them', async () => {
    const { pupil, mother, late } = await owing({ ...invented(), isPrimaryContact: true });
    const father = await parentOf(pupil.id, invented());

    const { body } = await remind(...late);

    expect(body).toMatchObject({ sent: 0, outOfReach: [{ id: pupil.id }] });
    await reminderOf(mother);
    expect(await received(father)).toEqual([]);
  });

  it('counts a family with a phone number as reached, once Klasso sends text messages', async () => {
    textsLeave();
    const { late } = await owing(invented());

    expect((await remind(...late)).body).toMatchObject({ sent: 1, outOfReach: [] });
  });

  it('counts a family where another parent gets it as reached', async () => {
    const { pupil, late } = await owing(invented());
    await parentOf(pupil.id);

    expect((await remind(...late)).body).toMatchObject({ sent: 1, outOfReach: [] });
  });

  describe('The 24 hours', () => {
    it('start with a reminder that left: the family is written to once its address is corrected', async () => {
      const { mother, late } = await owing(invented());
      await remind(...late);
      await reminderOf(mother);
      await change(mother, { email: `salma-${mother.user.id}@famille.tn` });

      expect((await remind(...late)).body).toMatchObject({ sent: 1, outOfReach: [] });
      expect((await remind(...late)).body).toMatchObject({
        sent: 0,
        outOfReach: [],
        skipped: { recentlyReminded: 1 },
      });
    });

    it('do not fill their app with the same line, as long as nothing gets to them', async () => {
      const { pupil, mother, late } = await owing(invented());

      const answers = await Promise.all([remind(...late), remind(...late)]);
      answers.push(await remind(...late));

      for (const { body } of answers) {
        expect(body).toMatchObject({ sent: 0, outOfReach: [{ id: pupil.id }] });
      }
      await reminderOf(mother);
      expect(await rounds()).toHaveLength(1);
    });

    it('do not keep another fee of theirs from their app: it is invoiced, and written to them once', async () => {
      const { pupil, mother, late } = await owing(invented());
      const [first, second] = late as [UnpaidLine, UnpaidLine];
      await remind(first);
      await reminderOf(mother);

      // The second month alone, then both: only what they were not told of is written.
      const answers = [await remind(second), await remind(first, second)];

      for (const { body } of answers) {
        expect(body).toMatchObject({ sent: 0, outOfReach: [{ id: pupil.id }] });
      }
      const told = await harness.accounts.eventually(
        () => received(mother),
        (found) => found.length > 1,
      );
      expect(told).toHaveLength(2);
      expect((await office.unpaid()).every(({ invoiceId }) => invoiceId !== null)).toBe(true);
      expect((await rounds()).map(({ metadata }) => metadata)).toMatchObject([
        { amount: 300, installmentIds: [first.installmentId] },
        { amount: 300, installmentIds: [second.installmentId] },
      ]);
    });

    it('count every pupil of a round written before the journal named those nothing got to', async () => {
      const { pupil, late } = await owing();
      await remind(...late);
      const [round] = await rounds();
      await office.prisma.auditLog.update({
        where: { id: round!.id },
        data: { metadata: { sent: 1, outOfReach: 1, studentIds: [pupil.id] } },
      });

      expect((await remind(...late)).body).toMatchObject({
        sent: 0,
        skipped: { recentlyReminded: 1 },
      });
    });
  });

  it('is written in the journal as it was tried, with who it did not get to', async () => {
    const { pupil, late } = await owing(invented());
    await remind(...late);

    const [round, ...others] = await rounds();

    expect(others).toEqual([]);
    expect(round?.metadata).toEqual({
      sent: 0,
      withoutPhone: 0,
      outOfReach: [pupil.id],
      withoutParent: [],
      skipped: NOBODY_SKIPPED,
      amount: 600,
      studentIds: [pupil.id],
      installmentIds: late.map(({ installmentId }) => installmentId),
    });
  });
});
