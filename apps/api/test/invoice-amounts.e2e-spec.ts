/**
 * What is owed on invoices, on a real database: the same figures in the list, the
 * detail, the totals of the direction and the page of a parent, to the millime.
 */
import { isoDateIn } from '@ecole-saas/shared';
import { type Class, type Student, type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { addInvoice, FAR_AHEAD, LONG_AGO } from './support/invoice-rows';
import { type Account, SchoolHarness } from './support/school-harness';

/** Never on the same day as each other, whatever the time it is. */
const FURTHEST_EAST = 'Pacific/Kiritimati';
const FURTHEST_WEST = 'Etc/GMT+12';

interface Row {
  id: string;
  title: string;
}

describe('What is owed on invoices (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let director: Account;
  let cp: Class;
  let lina: Student;

  beforeAll(async () => {
    harness = await SchoolHarness.start('invoice-amounts');
  });

  beforeEach(async () => {
    school = await harness.openSchool({ timezone: 'Africa/Tunis' });
    director = await harness.account(school, UserRole.SCHOOL_ADMIN);
    cp = await harness.addClass(school, { name: 'CP-A' });
    lina = await harness.addPupil(school, cp, { firstName: 'Lina', lastName: 'Ben Ali' });
  });

  afterAll(async () => {
    await harness?.stop();
  });

  const read = async (path: string, by = director) =>
    (await harness.as(by).get(`/api/billing/${path}`).expect(200)).body;
  const titles = async (query: string, by = director): Promise<string[]> =>
    (await read(`invoices?${query}`, by)).items.map(({ title }: Row) => title);

  describe('an invoice partly paid', () => {
    it('says whose it is, what was received and what is left, wherever it is read', async () => {
      const mother = await harness.account(school, UserRole.PARENT);
      await harness.linkParent(mother, lina);
      const { id } = await addInvoice(harness, school, {
        studentId: lina.id,
        amount: 900,
        paid: [600.5],
        number: '2026-000042',
      });

      const expected = {
        id,
        number: '2026-000042',
        studentName: 'Lina Ben Ali',
        className: 'CP-A',
        status: 'PARTIAL',
        amount: 900,
        paidAmount: 600.5,
        balance: 299.5,
        isOverdue: false,
      };
      expect(await read(`invoices/${id}`)).toMatchObject(expected);
      expect((await read('invoices')).items).toMatchObject([expected]);
      expect((await read('my-invoices', mother)).items).toMatchObject([expected]);
    });

    it('counts for what was received and for what is left in the totals', async () => {
      await addInvoice(harness, school, { amount: 900, paid: [600.5] });
      await addInvoice(harness, school, { amount: 500, paid: [400.001], dueOn: LONG_AGO });
      await addInvoice(harness, school, { amount: 70, dueOn: LONG_AGO });
      await addInvoice(harness, school, { amount: 80, paid: [80], status: 'PAID' });
      // Paid before the payments were kept, of nothing at all, and cancelled.
      await addInvoice(harness, school, { amount: 150, status: 'PAID', dueOn: LONG_AGO });
      await addInvoice(harness, school, { amount: 0, dueOn: LONG_AGO });
      await addInvoice(harness, school, { amount: 5000, status: 'CANCELLED', dueOn: LONG_AGO });

      const stats = await read('stats');

      expect(stats).toEqual({
        totalBilled: 1700,
        totalPaid: 1230.501,
        totalPending: 299.5,
        totalOverdue: 169.999,
        pendingCount: 1,
        overdueCount: 2,
      });
      const { totalPaid, totalPending, totalOverdue } = stats;
      expect(totalPaid + totalPending + totalOverdue).toBeCloseTo(stats.totalBilled, 3);
    });
  });

  it('shows a family what is left to pay first, then the rest from the latest', async () => {
    const mother = await harness.account(school, UserRole.PARENT);
    await harness.linkParent(mother, lina);
    const mine = { studentId: lina.id };
    const paid = { ...mine, paid: [100], status: 'PAID' as const };
    await addInvoice(harness, school, { ...paid, title: 'Paid first', dueOn: '2020-01-05' });
    await addInvoice(harness, school, { ...paid, title: 'Paid next', dueOn: '2020-02-05' });
    await addInvoice(harness, school, { ...mine, title: 'Due later', dueOn: FAR_AHEAD });
    await addInvoice(harness, school, { ...mine, title: 'Late', paid: [40], dueOn: LONG_AGO });

    const { items } = await read('my-invoices', mother);

    expect(items.map(({ title }: Row) => title)).toEqual([
      'Late',
      'Due later',
      'Paid next',
      'Paid first',
    ]);
  });

  it('is late the day after its due date, by the calendar of the school', async () => {
    const west = await harness.openSchool({ timezone: FURTHEST_WEST });
    const east = await harness.openSchool({ timezone: FURTHEST_EAST });
    const dueOn = isoDateIn(FURTHEST_WEST);
    await addInvoice(harness, west, { dueOn });
    await addInvoice(harness, east, { dueOn });

    const seenFrom = async (place: Tenant) => {
      const by = await harness.account(place, UserRole.SCHOOL_ADMIN);
      const { overdueCount, pendingCount } = await read('stats', by);
      const { items } = await read('invoices?status=OVERDUE', by);
      return { overdueCount, pendingCount, listed: items.length };
    };

    expect(await seenFrom(west)).toEqual({ overdueCount: 0, pendingCount: 1, listed: 0 });
    expect(await seenFrom(east)).toEqual({ overdueCount: 1, pendingCount: 0, listed: 1 });
  });

  it('is found under each state that it shows', async () => {
    await addInvoice(harness, school, { title: 'to come' });
    await addInvoice(harness, school, { title: 'late', dueOn: LONG_AGO });
    await addInvoice(harness, school, { title: 'part', paid: [1] });
    await addInvoice(harness, school, { title: 'part and late', paid: [1], dueOn: LONG_AGO });
    await addInvoice(harness, school, { title: 'marked late', status: 'OVERDUE' });
    await addInvoice(harness, school, { title: 'paid', paid: [100], status: 'PAID' });
    await addInvoice(harness, school, { title: 'of nothing', amount: 0, dueOn: LONG_AGO });
    await addInvoice(harness, school, { title: 'cancelled', status: 'CANCELLED', dueOn: LONG_AGO });

    const under = async (state: string) => (await titles(`status=${state}`)).sort();
    expect(await under('PENDING')).toEqual(['marked late', 'to come']);
    expect(await under('PARTIAL')).toEqual(['part', 'part and late']);
    expect(await under('OVERDUE')).toEqual(['late', 'part and late']);
    expect(await under('UNPAID')).toEqual([
      'late',
      'marked late',
      'part',
      'part and late',
      'to come',
    ]);
    expect(await under('PAID')).toEqual(['of nothing', 'paid']);
    expect(await under('CANCELLED')).toEqual(['cancelled']);
  });

  describe('looking for an invoice', () => {
    it('finds a pupil by each word of the name, in the school only', async () => {
      const adam = await harness.addPupil(school, cp, { firstName: 'Adam', lastName: 'Ben Salem' });
      const elsewhere = await harness.openSchool();
      const namesake = await harness.addPupil(elsewhere, null, {
        firstName: 'Lina',
        lastName: 'Ben Ali',
      });
      await addInvoice(harness, school, { title: 'of Lina', studentId: lina.id });
      await addInvoice(harness, school, { title: 'of Adam', studentId: adam.id });
      await addInvoice(harness, school, { title: 'of nobody' });
      await addInvoice(harness, elsewhere, { title: 'elsewhere', studentId: namesake.id });

      expect(await titles('search=ben%20ali%20lina')).toEqual(['of Lina']);
      expect((await titles('search=ben')).sort()).toEqual(['of Adam', 'of Lina']);
      expect((await titles('')).sort()).toEqual(['of Adam', 'of Lina', 'of nobody']);
    });

    // As the pickers of pupils do.
    it('finds a name typed without its accents, and nobody for a mere sign', async () => {
      const elyes = await harness.addPupil(school, cp, {
        firstName: 'Élyès',
        lastName: 'Trabelsi',
      });
      const maryam = await harness.addPupil(school, cp, {
        firstName: 'مَرْيَم',
        lastName: 'بن علي',
      });
      await addInvoice(harness, school, { title: 'of Élyès', studentId: elyes.id });
      await addInvoice(harness, school, { title: 'of Maryam', studentId: maryam.id });
      const found = (typed: string) => titles(`search=${encodeURIComponent(typed)}`);

      expect(await found('trabelsi elyes')).toEqual(['of Élyès']);
      expect(await found('مريم')).toEqual(['of Maryam']);
      expect(await found('_')).toEqual([]);
      expect(await found('%')).toEqual([]);
    });

    it.each(['2026-000123', '2026-123', '000123', '123'])(
      'finds a number typed %s',
      async (typed) => {
        await addInvoice(harness, school, { title: 'the one', number: '2026-000123' });
        await addInvoice(harness, school, { title: 'another', number: '2026-001230' });

        expect(await titles(`search=${typed}`)).toEqual(['the one']);
      },
    );

    it('keeps one class, or what is due between two days', async () => {
      const ce1 = await harness.addClass(school, { name: 'CE1', level: 'CE1' });
      const adam = await harness.addPupil(school, ce1);
      await addInvoice(harness, school, { title: 'CP', studentId: lina.id, dueOn: '2026-09-30' });
      await addInvoice(harness, school, { title: 'CE1', studentId: adam.id, dueOn: '2026-10-01' });
      await addInvoice(harness, school, { title: 'none', dueOn: '2026-10-31' });

      expect(await titles(`classId=${ce1.id}`)).toEqual(['CE1']);
      expect((await titles('from=2026-10-01&to=2026-10-31')).sort()).toEqual(['CE1', 'none']);
      expect(await titles('to=2026-09-30')).toEqual(['CP']);
      await harness.as(director).get('/api/billing/invoices?from=2026-02-30').expect(400);
    });

    it('starts with the latest, page by page', async () => {
      const created = [
        { day: '2026-10-01', dueOn: '2026-11-15' },
        { day: '2026-10-03', dueOn: '2026-12-15' },
        { day: '2026-10-02', dueOn: '2026-10-15' },
      ];
      for (const { day, dueOn } of created) {
        await addInvoice(harness, school, { title: day, createdAt: new Date(day), dueOn });
      }

      const first = await read('invoices?page=1&pageSize=2');
      const second = await read('invoices?page=2&pageSize=2');

      expect(first).toMatchObject({ total: 3, page: 1, pageSize: 2 });
      expect(first.items.map(({ title }: Row) => title)).toEqual(['2026-10-03', '2026-10-02']);
      expect(second.items.map(({ title }: Row) => title)).toEqual(['2026-10-01']);
    });
  });

  it('names the pupil who left, and the invoice made for nobody', async () => {
    const gone = await harness.addPupil(school, null, {
      firstName: 'Sami',
      lastName: 'Trabelsi',
      classroom: 'CM2-A',
      deletedAt: new Date(),
    });
    await addInvoice(harness, school, { studentId: gone.id, title: 'gone' });
    await addInvoice(harness, school, { title: 'nobody', dueOn: FAR_AHEAD });

    const { items } = await read('invoices');

    expect(
      items.map((row: Row & { studentName: string | null; className: string | null }) => [
        row.title,
        row.studentName,
        row.className,
      ]),
    ).toEqual(
      expect.arrayContaining([
        ['gone', 'Sami Trabelsi', null],
        ['nobody', null, null],
      ]),
    );
  });
});
