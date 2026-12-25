/** What the parents of a pupil hear when an invoice they had received is cancelled. */
import { type Class, type Student, type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { addInvoice } from './support/invoice-rows';
import { type Account, SchoolHarness } from './support/school-harness';

const INVOICE = { amount: 1450.5, number: '2026-000042' };

/** As it is read: without the marks that say which way a word goes, and with plain spaces. */
const asRead = (text: string): string =>
  text.replace(/[\u200f\u2068\u2069]/g, '').replace(/\s/g, ' ');

describe('The notice of a cancelled invoice (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let cp: Class;
  let director: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('invoice-notices');
    school = await harness.openSchool();
    cp = await harness.addClass(school);
    director = await harness.account(school, UserRole.SCHOOL_ADMIN);
  });

  afterAll(async () => {
    await harness?.stop();
  });

  const cancelOneOf = async ({ id: studentId }: Student, number = INVOICE.number) => {
    const { id } = await addInvoice(harness, school, { ...INVOICE, number, studentId });
    await harness.as(director).delete(`/api/billing/invoices/${id}`).expect(204);
  };
  const heardBy = async ({ user }: Account) => {
    const notices = await harness.prisma.notification.findMany({ where: { userId: user.id } });
    return notices.map(({ title, body }) => ({ title, body: asRead(body) }));
  };

  it('reaches each parent in the language they read', async () => {
    const lina = await harness.addPupil(school, cp, { firstName: 'Lina', lastName: 'Ben Ali' });
    const parentReading = async (locale: 'fr' | 'en' | 'es' | 'ar'): Promise<Account> => {
      const parent = await harness.account(school, UserRole.PARENT, { locale });
      await harness.linkParent(parent, lina);
      return parent;
    };
    const [french, english, spanish, arabic] = [
      await parentReading('fr'),
      await parentReading('en'),
      await parentReading('es'),
      await parentReading('ar'),
    ];

    await cancelOneOf(lina);

    expect(await heardBy(french)).toEqual([
      {
        title: 'Facture annulée',
        body: "La facture 2026-000042 de Lina Ben Ali (1 450,500 TND) est annulée : elle n'est plus à payer.",
      },
    ]);
    expect(await heardBy(english)).toEqual([
      {
        title: 'Invoice cancelled',
        body: 'Invoice 2026-000042 for Lina Ben Ali (TND 1,450.500) is cancelled: it no longer has to be paid.',
      },
    ]);
    expect(await heardBy(spanish)).toEqual([
      {
        title: 'Factura anulada',
        body: 'La factura 2026-000042 de Lina Ben Ali (1450,500 TND) está anulada: ya no hay que pagarla.',
      },
    ]);
    expect(await heardBy(arabic)).toEqual([
      {
        title: 'فاتورة ملغاة',
        body: 'أُلغيت الفاتورة 2026-000042 الخاصة بـ Lina Ben Ali (1.450,500 د.ت.): لم يعد عليك دفعها.',
      },
    ]);
  });

  it("names the child as French does: « d'Amine », « de Lina »", async () => {
    const amine = await harness.addPupil(school, cp, { firstName: 'Amine', lastName: 'Trabelsi' });
    const parent = await harness.account(school, UserRole.PARENT, { locale: 'fr' });
    await harness.linkParent(parent, amine);

    await cancelOneOf(amine, '2026-000044');

    const [{ body }] = await heardBy(parent);
    expect(body).toContain("La facture 2026-000044 d'Amine Trabelsi (");
  });

  it('does not reach the family of a pupil who left', async () => {
    const gone = await harness.addPupil(school, cp, { status: 'ALUMNI' });
    const father = await harness.account(school, UserRole.PARENT);
    await harness.linkParent(father, gone);

    await cancelOneOf(gone, '2026-000043');

    expect(await heardBy(father)).toEqual([]);
  });
});
