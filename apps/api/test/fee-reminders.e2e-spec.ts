/** Reminding the families of what they owe: whom, about what, and how often. */
import { isoDateIn } from '@ecole-saas/shared';
import { NotificationType, SmsStatus } from '@prisma/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { familyReminders } from './support/family-reminders';
import { FeeOffice, type UnpaidLine } from './support/fee-office';
import { SchoolHarness } from './support/school-harness';

const NOBODY_SKIPPED = { notDue: 0, recentlyReminded: 0, left: 0 };
const ALL_REACHED = { withoutPhone: 0, outOfReach: [], withoutParent: [] };
const MARKS = /[\u2068\u2069]/;

describe('Reminding the families (e2e)', () => {
  let harness: SchoolHarness;
  let office: FeeOffice;
  const { parentOf, owing, change, textsLeave, remind, received, reminderOf } = familyReminders(
    () => office,
  );

  beforeAll(async () => {
    harness = await SchoolHarness.start('fee-reminders');
  }, 60_000);

  beforeEach(async () => {
    office = await FeeOffice.open(harness);
  });

  afterEach(() => vi.restoreAllMocks());

  afterAll(async () => {
    await harness.stop();
  });

  it('writes once for a pupil, with the total and the list of what is past due', async () => {
    const { mother, late, upcoming } = await owing();

    const { status, body } = await remind(...late, ...upcoming);

    expect(status).toBe(200);
    expect(body).toEqual({ sent: 1, ...ALL_REACHED, skipped: NOBODY_SKIPPED });
    const { type, body: text } = await reminderOf(mother);
    expect(type).toBe(NotificationType.PAYMENT_REMINDER);
    expect(text).toMatch(/600,000\sTND/);
    expect(text).toContain('Tranche 1');
    expect(text).toContain('Tranche 2');
    expect(text).not.toContain('Tranche 3');
  });

  it('invoices first what was not: the parents find in their app what they are told of', async () => {
    const { mother, late } = await owing();

    await remind(...late);

    const { body } = await harness.as(mother).get('/api/billing/my-invoices').expect(200);
    expect(body.items).toMatchObject([{ amount: 300 }, { amount: 300 }]);
    const lines = await office.unpaid();
    const shown = body.items.map(({ id }: { id: string }) => id);
    expect(lines.map(({ invoiceId }) => invoiceId).sort()).toEqual(shown.sort());
    expect(await harness.traces(office.school, 'fee.invoiced')).toHaveLength(1);
    // One message: the reminder, without a "new invoice" next to it.
    expect((await reminderOf(mother)).type).toBe(NotificationType.PAYMENT_REMINDER);
  });

  it('asks for what is left on an invoice that is partly paid', async () => {
    const { mother, late } = await owing();
    await office.invoice(...late);
    const [first] = await office.unpaid();
    await office.pay(first!.invoiceId!, 120.5);
    await office.prisma.notification.deleteMany({ where: { userId: mother.user.id } });

    const { body } = await remind(...late);

    expect(body.sent).toBe(1);
    const { body: text } = await harness.accounts.eventually(
      async () =>
        (await received(mother)).find(({ type }) => type === NotificationType.PAYMENT_REMINDER)!,
      (found) => found !== undefined,
    );
    expect(text).toMatch(/479,500\sTND/);
    expect(text).toMatch(/Tranche 1\) : 179,500/);
  });

  it('writes to nobody about what is paid, or not due yet', async () => {
    const { mother, late, upcoming } = await owing();
    await office.invoice(...late);
    for (const { invoiceId } of await office.unpaid()) await office.pay(invoiceId!, 300);

    const { body } = await remind(...late, ...upcoming);

    expect(body).toEqual({ sent: 0, ...ALL_REACHED, skipped: { ...NOBODY_SKIPPED, notDue: 1 } });
    expect(await harness.traces(office.school, 'fee.reminders_sent')).toEqual([]);
    const told = await received(mother);
    expect(told.filter(({ type }) => type === NotificationType.PAYMENT_REMINDER)).toEqual([]);
  });

  it('waits for the day after, by the calendar of the school', async () => {
    office = await FeeOffice.open(harness, { timezone: 'Pacific/Kiritimati' });
    const { schoolClass, pupils } = await office.classOf(1);
    await parentOf(pupils[0]!.id);
    const fee = await office.fee();
    const today = isoDateIn('Pacific/Kiritimati');
    await office.assign(fee.id, { classId: schoolClass.id, firstDueDate: today });

    const { body } = await remind(...(await office.unpaid('?when=upcoming')));

    expect(body).toMatchObject({ sent: 0, skipped: { notDue: 1 } });
  });

  describe('Not twice within a day', () => {
    it('skips a family that was reminded today, whatever the instalment', async () => {
      const { mother, late } = await owing();
      const [first, second] = late as [UnpaidLine, UnpaidLine];
      await remind(first);
      await reminderOf(mother);

      const { body } = await remind(second);

      expect(body).toEqual({
        sent: 0,
        ...ALL_REACHED,
        skipped: { ...NOBODY_SKIPPED, recentlyReminded: 1 },
      });
      expect(await received(mother)).toHaveLength(1);
      // Nothing is invoiced for a message that does not leave.
      expect(await office.unpaid()).toMatchObject([{ label: 'Tranche 1' }, { invoiceId: null }]);
    });

    it('holds when two directors press the button at the same instant', async () => {
      const { late } = await owing();

      const answers = await Promise.all([remind(...late), remind(...late), remind(...late)]);

      expect(answers.map(({ body }) => body.sent).sort()).toEqual([0, 0, 1]);
      expect(await harness.traces(office.school, 'fee.reminders_sent')).toHaveLength(1);
    });

    it('is over the day after', async () => {
      const { late } = await owing();
      await remind(...late);
      await office.prisma.auditLog.updateMany({
        where: { tenantId: office.school.id, action: 'fee.reminders_sent' },
        data: { createdAt: new Date(Date.now() - 24 * 3_600_000 - 1000) },
      });

      expect((await remind(...late)).body.sent).toBe(1);
    });
  });

  describe('Who is written to', () => {
    it('is the main contact when the school named one', async () => {
      const { pupil, mother, late } = await owing();
      const father = await parentOf(pupil.id, { isPrimaryContact: true });

      await remind(...late);

      await reminderOf(father);
      expect(await received(mother)).toEqual([]);
    });

    it('is every parent when it named none', async () => {
      const { pupil, mother, late } = await owing();
      const father = await parentOf(pupil.id);

      expect((await remind(...late)).body.sent).toBe(1);

      await reminderOf(mother);
      await reminderOf(father);
    });

    it('is nobody for a pupil who left: their debt stays, and is said to be skipped', async () => {
      const { pupil, mother, late } = await owing();
      await office.prisma.student.update({
        where: { id: pupil.id },
        data: { deletedAt: new Date() },
      });

      const { body } = await remind(...late);

      expect(body).toMatchObject({ sent: 0, skipped: { left: 1 } });
      expect(await received(mother)).toEqual([]);
    });

    it('is nobody when no parent has an account: the pupil is named, nothing is invoiced', async () => {
      const { pupil, mother, late } = await owing();
      await office.prisma.user.update({
        where: { id: mother.user.id },
        data: { deletedAt: new Date() },
      });

      const { body } = await remind(...late);

      const name = `${pupil.firstName} ${pupil.lastName}`;
      expect(body).toEqual({
        sent: 0,
        ...ALL_REACHED,
        withoutParent: [{ id: pupil.id, name }],
        skipped: NOBODY_SKIPPED,
      });
      expect(await office.unpaid()).toMatchObject([{ invoiceId: null }, { invoiceId: null }]);
    });
  });

  describe('The text message', () => {
    const textsAbout = (studentId: string) =>
      harness.accounts.eventually(
        () => office.prisma.smsLog.findMany({ where: { relatedId: studentId } }),
        (found) => found.length > 0,
      );

    it('is written in the language of the parent, and is not said to be sent when it is not', async () => {
      const { pupil, mother, late } = await owing();
      await office.prisma.user.update({ where: { id: mother.user.id }, data: { locale: 'ar' } });

      await remind(...late);

      const [text, ...others] = await textsAbout(pupil.id);
      expect(others).toEqual([]);
      // No provider in the tests: what did not leave is written as such.
      expect(text).toMatchObject({ status: SmsStatus.SKIPPED, context: 'payment_reminder' });
      expect(text?.toMasked).toBe('****0001');
      expect(text?.body).toMatch(/\p{Script=Arabic}/u);
      expect(text?.body).toContain('600');
      expect(text?.body).not.toMatch(MARKS);
    });

    it('is missing for a parent without a phone number, which is said', async () => {
      textsLeave();
      const { mother, late } = await owing();
      await change(mother, { phone: null });

      expect((await remind(...late)).body).toMatchObject({ sent: 1, withoutPhone: 1 });
    });

    it('is not spoken of as long as Klasso sends none', async () => {
      const { mother, late } = await owing();
      await change(mother, { phone: null });

      expect((await remind(...late)).body).toMatchObject({ sent: 1, withoutPhone: 0 });
    });
  });

  it('does nothing with the instalments of another school', async () => {
    const { mother, late } = await owing();
    const neighbour = await FeeOffice.open(harness);

    const { body } = await neighbour.post('unpaid/remind', {
      installmentIds: late.map(({ installmentId }) => installmentId),
    });

    expect(body).toEqual({ sent: 0, ...ALL_REACHED, skipped: NOBODY_SKIPPED });
    expect(await received(mother)).toEqual([]);
  });

  it('leaves one entry in the journal: how many, which pupils, no phone number', async () => {
    const { pupil, late, upcoming } = await owing();
    await remind(...late, ...upcoming);

    const [trace, ...others] = await harness.traces(office.school, 'fee.reminders_sent');

    expect(others).toEqual([]);
    expect(trace?.userId).toBe(office.direction.user.id);
    expect(trace?.metadata).toEqual({
      sent: 1,
      ...ALL_REACHED,
      skipped: NOBODY_SKIPPED,
      amount: 600,
      studentIds: [pupil.id],
      installmentIds: late.map(({ installmentId }) => installmentId),
    });
    expect(JSON.stringify(trace?.metadata)).not.toContain('0001');
  });
});
