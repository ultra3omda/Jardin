/**
 * The till of a school: what the person at the desk opens, fills, counts and
 * closes, and what the direction reads of it afterwards.
 */
import { CashSessionStatus, type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { addInvoice } from './support/invoice-rows';
import { type Account, SchoolHarness } from './support/school-harness';

const TILL = '/api/cash-register';

describe('Till (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let sonia: Account;
  let ali: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('till');
  });

  beforeEach(async () => {
    school = await harness.openSchool();
    sonia = await harness.account(school, UserRole.STAFF, {
      firstName: 'Sonia',
      lastName: 'Trabelsi',
    });
    ali = await harness.account(school, UserRole.SCHOOL_ADMIN, {
      firstName: 'Ali',
      lastName: 'Mansour',
    });
  });

  afterAll(async () => {
    await harness?.stop();
  });

  const open = (openingFloat: unknown = 100, notes?: string, by = sonia) =>
    harness.as(by).post(`${TILL}/open`).send({ openingFloat, notes });
  const move = (id: string, data: object) =>
    harness.as(sonia).post(`${TILL}/${id}/movements`).send(data);
  const close = (id: string, countedAmount: unknown, notes?: string, by = ali) =>
    harness.as(by).post(`${TILL}/${id}/close`).send({ countedAmount, notes });
  const current = () => harness.as(sonia).get(`${TILL}/current`);
  const openTills = () =>
    harness.prisma.cashRegisterSession.count({
      where: { tenantId: school.id, status: CashSessionStatus.OPEN },
    });

  describe('open', () => {
    it('answers null, that any client can read, while no till is open', async () => {
      const { text, headers } = await current().expect(200);
      expect(text).toBe('null');
      expect(headers['content-type']).toContain('application/json');
    });

    it('says who opened it, and counts it in numbers', async () => {
      await open(100.5, ' Monnaie de la veille ').expect(201);

      const { body } = await current().expect(200);

      expect(body).toMatchObject({
        status: 'OPEN',
        openedByName: 'Sonia Trabelsi',
        openingFloat: 100.5,
        notes: 'Monnaie de la veille',
        movements: [],
        totalIncome: 0,
        totalExpense: 0,
        liveExpected: 100.5,
      });
      expect(await harness.traces(school, 'cash_session.opened')).toMatchObject([
        { userId: sonia.user.id, metadata: { cashSessionId: body.id, openingFloat: 100.5 } },
      ]);
    });

    it('is a single one, even when two people open it at once', async () => {
      const answers = await Promise.all([open(100), open(100, undefined, ali)]);

      expect(answers.map(({ status }) => status).sort()).toEqual([201, 409]);
      const refused = answers.find(({ status }) => status === 409);
      expect(refused?.body.code).toBe('CASH_SESSION_ALREADY_OPEN');
      expect(await openTills()).toBe(1);
    });

    it.each([-1, 1.2345, 1e10, '100'])('refuses to start from %s', async (openingFloat) => {
      const answer = await open(openingFloat);
      // The global pipe reads a number written as a text, as a form sends it.
      expect(answer.status).toBe(openingFloat === '100' ? 201 : 400);
    });
  });

  describe('lines', () => {
    it('name whoever wrote them, latest first, and add up', async () => {
      const { body: till } = await open(100).expect(201);
      await move(till.id, { kind: 'INCOME', amount: 10.5, label: ' Photocopies ' }).expect(201);
      const { body: line } = await move(till.id, { kind: 'INCOME', amount: 20, label: 'Don' });
      await move(till.id, { kind: 'EXPENSE', amount: 0.001, label: 'Timbre' }).expect(201);

      expect(line).toMatchObject({ kind: 'INCOME', amount: 20, createdByName: 'Sonia Trabelsi' });
      const { body } = await current().expect(200);
      expect(body.movements).toMatchObject([
        { label: 'Timbre', amount: 0.001 },
        { label: 'Don', amount: 20 },
        { label: 'Photocopies', amount: 10.5, createdByName: 'Sonia Trabelsi' },
      ]);
      expect(body).toMatchObject({ totalIncome: 30.5, totalExpense: 0.001, liveExpected: 130.499 });
    });

    it.each([
      ['no money', { amount: 0 }],
      ['a tenth of a millime', { amount: 1.0001 }],
      ['no name', { label: '   ' }],
    ])('are refused with %s', async (_case, wrong) => {
      const { body: till } = await open().expect(201);
      await move(till.id, { kind: 'INCOME', amount: 5, label: 'Don', ...wrong }).expect(400);
    });

    it('cannot be added once the till is closed, nor by another school', async () => {
      const { body: till } = await open(100).expect(201);
      const other = await harness.account(await harness.openSchool(), UserRole.STAFF);
      const line = { kind: 'INCOME', amount: 5, label: 'Don' };

      await harness.as(other).post(`${TILL}/${till.id}/movements`).send(line).expect(404);
      await close(till.id, 100).expect(201);
      const { body } = await move(till.id, line).expect(409);

      expect(body.code).toBe('CASH_SESSION_CLOSED');
    });
  });

  describe('closed', () => {
    it('needs a word when the count is not the one expected', async () => {
      const { body: till } = await open(600, 'Fond du matin').expect(201);

      const { body } = await close(till.id, 599.5, '  ').expect(400);
      expect(body).toMatchObject({ code: 'VARIANCE_NOTE_REQUIRED', expected: 600, variance: -0.5 });
      expect(await openTills()).toBe(1);

      const { body: closed } = await close(till.id, 599.5, 'Erreur de monnaie').expect(201);
      expect(closed).toMatchObject({
        status: 'CLOSED',
        openedByName: 'Sonia Trabelsi',
        closedByName: 'Ali Mansour',
        expectedAmount: 600,
        countedAmount: 599.5,
        variance: -0.5,
        notes: 'Fond du matin\nErreur de monnaie',
      });
      expect(await harness.traces(school, 'cash_session.closed')).toMatchObject([
        {
          userId: ali.user.id,
          metadata: {
            cashSessionId: till.id,
            openedById: sonia.user.id,
            expectedAmount: 600,
            countedAmount: 599.5,
            variance: -0.5,
          },
        },
      ]);
    });

    it('needs none when it is balanced, and can be empty', async () => {
      const { body: till } = await open(0).expect(201);
      const { body } = await close(till.id, 0).expect(201);
      expect(body).toMatchObject({ variance: 0, countedAmount: 0, notes: null });
    });

    it('is closed once, even when two people count it', async () => {
      const { body: till } = await open(100).expect(201);

      const answers = await Promise.all([close(till.id, 100), close(till.id, 90, 'Écart', sonia)]);

      expect(answers.map(({ status }) => status).sort()).toEqual([201, 409]);
      expect(await harness.traces(school, 'cash_session.closed')).toHaveLength(1);
    });

    it('holds a payment made while it was being counted, or no till holds it', async () => {
      for (const round of [1, 2, 3]) {
        const { body: till } = await open(100).expect(201);
        const invoice = await addInvoice(harness, school, { amount: 40 });

        const [paid, closed] = await Promise.all([
          harness
            .as(ali)
            .post(`/api/billing/invoices/${invoice.id}/payments`)
            .send({ amount: 40, method: 'cash' }),
          close(till.id, 100, `Comptage ${round}`),
        ]);

        const lines = await harness.prisma.cashMovement.count({ where: { sessionId: till.id } });
        expect([paid.status, closed.status]).toEqual([201, 201]);
        expect(closed.body.expectedAmount).toBe(100 + 40 * lines);
        expect(paid.body.payments[0].isInTill).toBe(lines === 1);
      }
    });
  });

  describe('closings', () => {
    it('are read page by page, latest first, each with its lines and their authors', async () => {
      const { body: first } = await open(50).expect(201);
      await move(first.id, { kind: 'INCOME', amount: 25.25, label: 'Don' }).expect(201);
      await close(first.id, 75.25).expect(201);
      const { body: second } = await open(75.25).expect(201);
      await close(second.id, 70, 'Manque').expect(201);

      const { body: page } = await harness.as(ali).get(`${TILL}/closures?pageSize=1`).expect(200);
      const { body: detail } = await harness.as(ali).get(`${TILL}/closures/${first.id}`);

      expect(page).toMatchObject({ total: 2, page: 1, pageSize: 1 });
      expect(page.items).toMatchObject([
        { id: second.id, variance: -5.25, notes: 'Manque', closedByName: 'Ali Mansour' },
      ]);
      expect(detail).toMatchObject({
        id: first.id,
        openedByName: 'Sonia Trabelsi',
        totalIncome: 25.25,
        totalExpense: 0,
        movements: [{ label: 'Don', amount: 25.25, createdByName: 'Sonia Trabelsi' }],
      });
    });

    it('stay in the school, away from the families', async () => {
      const { body: till } = await open(100).expect(201);
      await close(till.id, 100).expect(201);
      const other = await harness.account(await harness.openSchool(), UserRole.SCHOOL_ADMIN);
      const parent = await harness.account(school, UserRole.PARENT);

      const { body } = await harness.as(other).get(`${TILL}/closures`).expect(200);
      expect(body).toMatchObject({ items: [], total: 0 });
      await harness.as(other).get(`${TILL}/closures/${till.id}`).expect(404);
      await harness.as(parent).get(`${TILL}/closures`).expect(403);
      await harness.as(parent).get(`${TILL}/closures/${till.id}`).expect(403);
    });

    it('do not show a till that is still open', async () => {
      const { body: till } = await open(100).expect(201);
      await harness.as(ali).get(`${TILL}/closures/${till.id}`).expect(404);
    });
  });
});
