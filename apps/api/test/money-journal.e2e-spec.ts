/**
 * What a director reads about money in the activity journal. The site shows a detail under its raw
 * name when it has no text for it, and « vide » for an id that nobody can name: neither may happen
 * for what the money screens write.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { PAYMENT_METHODS } from '@ecole-saas/shared';
import { createId } from '@paralleldrive/cuid2';
import { type Student, type SubscriptionPlan, type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import {
  PAYMENT_GATEWAY,
  type PaymentGateway,
} from '../src/payments/gateway/payment-gateway.interface';
import { type Account, SchoolHarness } from './support/school-harness';

type Details = Record<string, unknown>;

interface Journal {
  items: { action: string; details: Details }[];
  names: Record<string, string>;
}

/** In French; a test of the site checks that the other languages have the same ones. */
const TEXTS = JSON.parse(
  readFileSync(join(__dirname, '../../web/messages/fr/activityJournal.json'), 'utf8'),
) as Record<'details' | 'words', Record<string, string>>;

const ID = /^[a-z][a-z0-9]{23}$/;
/** `bank_transfer`, `PENDING`: what is typed by a person does not look like this. */
const CODE = /^([a-z]+(_[a-z]+)*|[A-Z]+(_[A-Z]+)*)$/;
const PAID = 2;

const isRecord = (value: unknown): value is Details =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** What a school could not read in the details of a trace. */
function unreadable({ fields = [], values = {}, ...others }: Details, names: Journal['names']) {
  const found: string[] = [];
  const nameOf = (detail: string) => {
    if (!(detail in TEXTS.details)) found.push(`${detail} has no name`);
  };
  const say = (detail: string, value: unknown) => {
    if (typeof value !== 'string' || !CODE.test(value) || value in names || ID.test(value)) return;
    if (!(`${detail}_${value}` in TEXTS.words) && !(value in TEXTS.words))
      found.push(`${detail} says ${value}`);
  };

  for (const [detail, value] of Object.entries(others)) {
    const isHidden = value === null || (ID.test(String(value)) && !(String(value) in names));
    if (isHidden) continue;
    nameOf(detail);
    if (isRecord(value)) found.push(...unreadable(value, names));
    else say(detail, value);
  }
  for (const field of fields as string[]) nameOf(field);
  for (const [field, change] of Object.entries(values as Record<string, Details>))
    for (const value of Object.values(change)) {
      if (ID.test(String(value)) && !(String(value) in names))
        found.push(`${field} reads « vide »`);
      say(field, value);
    }
  return found;
}

describe('Money in the activity journal (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let director: Account;
  let lina: Student;
  let plan: SubscriptionPlan;
  let journal: Journal;

  const send = async (verb: 'post' | 'patch' | 'delete', path: string, data?: object) => {
    const { status, body } = await harness.as(director)[verb](`/api/${path}`).send(data);
    expect([200, 201, 204], `${verb} ${path}: ${JSON.stringify(body)}`).toContain(status);
    return body;
  };

  async function spendAndTakeBack(): Promise<void> {
    const [paper, cleaning] = [
      await send('post', 'suppliers', { name: 'Papeterie Centrale' }),
      await send('post', 'suppliers', { name: 'Net et Clair' }),
    ];
    const { id } = await send('post', 'expenses', {
      category: 'Fournitures',
      amount: 20.5,
      paidAt: '2026-10-05',
      method: 'cash',
      supplierId: paper.id,
    });
    await send('patch', `expenses/${id}`, {
      category: 'Entretien',
      paidAt: '2026-10-06',
      supplierId: cleaning.id,
      reference: 'F-12',
      notes: 'Relu',
    });
    await send('delete', `expenses/${id}`);
    await send('delete', `suppliers/${paper.id}`);
  }

  async function billAndCancel(): Promise<void> {
    const { id } = await send('post', 'billing/invoices', {
      title: 'Scolarité',
      studentId: lina.id,
      dueDate: '2026-10-05',
      items: [{ label: 'Octobre', quantity: 1, unitPrice: 90.5 }],
    });
    await send('patch', `billing/invoices/${id}`, { dueDate: '2099-01-15', notes: 'Convenu' });
    for (const method of PAYMENT_METHODS) {
      const payment = { amount: 40, method, reference: '0012345' };
      const { payments } = await send('post', `billing/invoices/${id}/payments`, payment);
      const path = `billing/invoices/${id}/payments/${payments[0].id}/reversal`;
      await send('post', path, { reason: 'Saisi deux fois' });
    }
    await send('delete', `billing/invoices/${id}`);
  }

  async function subscribe(): Promise<void> {
    const bank = harness.accounts.moduleRef.get<PaymentGateway>(PAYMENT_GATEWAY);
    vi.spyOn(bank, 'getStatus').mockResolvedValue({ orderStatus: PAID, raw: {} });
    const { orderNumber } = await send('post', 'payments/checkout', { planCode: plan.code });
    await harness.accounts.http.get('/api/payments/return').query({ orderNumber }).expect(200);
  }

  beforeAll(async () => {
    vi.stubEnv('ALLOW_MOCK_PAYMENTS', 'true');
    harness = await SchoolHarness.start('money-journal');
    school = await harness.openSchool();
    director = await harness.account(school, UserRole.SCHOOL_ADMIN);
    lina = await harness.addPupil(school, null, { firstName: 'Lina', lastName: 'Ben Ali' });
    plan = await harness.prisma.subscriptionPlan.create({
      data: {
        id: createId(),
        code: createId(),
        name: 'Pro (mensuel)',
        interval: 'MONTHLY',
        price: 6,
      },
    });

    const till = await send('post', 'cash-register/open', { openingFloat: 100 });
    await spendAndTakeBack();
    await billAndCancel();
    const counted = { countedAmount: 99.5, notes: 'Monnaie rendue' };
    await send('post', `cash-register/${till.id}/close`, counted);
    await send('patch', 'admin/tenant/contact', {
      address: '12 rue des Jasmins, Sfax',
      phone: '+216 74 000 000',
      contactEmail: 'contact@ecole.test',
      taxId: '1234567A',
    });
    await subscribe();
    journal = (await harness.as(director).get('/api/audit?pageSize=100').expect(200)).body;
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    await harness?.stop();
    await harness?.prisma.subscriptionPlan.deleteMany({ where: { id: plan.id } });
  });

  const detailsOf = (action: string) =>
    journal.items.filter((item) => item.action === action).map(({ details }) => details);

  it.each([
    'cash_session.opened',
    'cash_session.closed',
    'expense.created',
    'expense.updated',
    'expense.deleted',
    'supplier.deleted',
    'invoice.created',
    'invoice.updated',
    'invoice.cancelled',
    'payment.recorded',
    'payment.reversed',
    'school_contact.updated',
    'subscription.checkout_started',
    'subscription.activated',
  ])('%s is written in words', (action) => {
    const found = detailsOf(action);
    expect(found).not.toEqual([]);
    expect(found.flatMap((details) => unreadable(details, journal.names))).toEqual([]);
  });

  it('names the supplier of an expense, even one that was deleted since', () => {
    expect(Object.values(journal.names)).toEqual(
      expect.arrayContaining(['Papeterie Centrale', 'Net et Clair']),
    );
  });

  it('says which invoice and which expense were changed', () => {
    const invoiceNumber = expect.stringMatching(/^\d{4}-000001$/);
    const itsInvoice = { invoiceNumber, studentId: lina.id };
    expect(detailsOf('invoice.updated')).toMatchObject([itsInvoice]);
    expect(detailsOf('payment.recorded')[0]).toMatchObject(itsInvoice);
    expect(detailsOf('payment.reversed')[0]).toMatchObject(itsInvoice);
    expect(detailsOf('expense.updated')).toMatchObject([{ category: 'Fournitures', amount: 20.5 }]);
  });
});
