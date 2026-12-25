/** The papers of an invoice: the invoice itself, and the receipt of each payment. */
import {
  type Invoice,
  type Payment,
  type Student,
  type Tenant,
  TenantType,
  UserRole,
} from '@prisma/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { addInvoice } from './support/invoice-rows';
import { PNG } from './support/pictures';
import { textOf } from './support/printed-text';
import { type Account, SchoolHarness } from './support/school-harness';

// Vitest cannot run the loader of the API, which hides its import() from the compiler.
vi.mock('../src/common/pdf/react-pdf', async (original) => {
  const { withArabic } = await original<typeof import('../src/common/pdf/react-pdf')>();
  const library = await import('@react-pdf/renderer');
  const pdf = withArabic(library as unknown as Parameters<typeof withArabic>[0]);
  return { loadReactPdf: () => pdf };
});

const STORAGE = 'https://assets.ecole-saas.test';
const ADDRESSES = {
  address: '12 rue des Jasmins, Sfax',
  phone: '74 000 000',
  contactEmail: 'contact@ecole.test',
  taxId: '1234567A/M/000',
};

describe('The papers of an invoice (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let director: Account;
  let mother: Account;
  let lina: Student;
  let invoice: Invoice & { payments: Payment[] };

  beforeAll(async () => {
    vi.stubEnv('R2_PUBLIC_URL', STORAGE);
    harness = await SchoolHarness.start('invoice-documents');
  });

  beforeEach(async () => {
    school = await harness.openSchool({ name: 'École El Amal', ...ADDRESSES });
    director = await harness.account(school, UserRole.SCHOOL_ADMIN);
    const father = await harness.account(school, UserRole.PARENT, { firstName: 'Karim' });
    mother = await harness.account(school, UserRole.PARENT, { firstName: 'Sonia' });
    const cp = await harness.addClass(school, { name: 'CP Jasmin' });
    lina = await harness.addPupil(school, cp, { firstName: 'Lina', lastName: 'Ben Ali' });
    await harness.linkParent(father, lina);
    await harness.linkParent(mother, lina, { isPrimaryContact: true });
    const row = await addInvoice(harness, school, {
      studentId: lina.id,
      number: '2026-000042',
      amount: 450.5,
      paid: [200],
    });
    const payments = await harness.prisma.payment.findMany({ where: { invoiceId: row.id } });
    invoice = { ...row, payments };
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await harness?.stop();
  });

  const invoicePath = ({ id }: Pick<Invoice, 'id'> = invoice) => `/api/billing/invoices/${id}/pdf`;
  const receiptPath = (
    paymentId = invoice.payments[0]!.id,
    { id }: Pick<Invoice, 'id'> = invoice,
  ) => `/api/billing/invoices/${id}/payments/${paymentId}/receipt/pdf`;

  describe('the invoice', () => {
    it('shows the school, the pupil, what was paid and what is left', async () => {
      const res = await harness.as(director).get(invoicePath()).expect(200);

      expect(res.headers['content-type']).toContain('application/pdf');
      expect(res.headers['content-disposition']).toContain('facture-2026-000042.pdf');
      const text = textOf(res.body);
      for (const shown of [
        'École El Amal',
        ADDRESSES.address,
        `${ADDRESSES.phone}, ${ADDRESSES.contactEmail}`,
        `Matricule fiscal : ${ADDRESSES.taxId}`,
        'N° 2026-000042',
        'Lina Ben Ali',
        'Classe : CP Jasmin',
        `Parent : Sonia ${mother.user.lastName}`,
        'Paiements reçus',
        '250,500 TND',
      ]) {
        expect(text).toContain(shown);
      }
    });

    it('is stamped once it is cancelled', async () => {
      const cancelled = await addInvoice(harness, school, { status: 'CANCELLED' });

      const text = textOf((await harness.as(director).get(invoicePath(cancelled))).body);

      expect(text).toContain('ANNULÉE');
      expect(text).not.toContain('Reste à payer');
    });

    it('has its title for only line when it was kept without any, as on its page', async () => {
      const cantine = { studentId: lina.id, title: 'Cantine de janvier', amount: 120.5 };
      const old = await addInvoice(harness, school, { ...cantine, items: {} });

      const printed = textOf((await harness.as(mother).get(invoicePath(old)).expect(200)).body);
      // What it is about, then the only line of its table: a price, and an amount.
      expect(printed.match(/Cantine de janvier/g)).toHaveLength(2);
      expect(printed.match(/120,500 TND/g)).toHaveLength(4);
      const read = await harness.as(director).get(`/api/billing/invoices/${old.id}`).expect(200);
      expect(read.body.items).toMatchObject([
        { label: 'Cantine de janvier', quantity: 1, unitPrice: 120.5, amount: 120.5 },
      ]);
      expect(await harness.prisma.invoiceItem.count({ where: { invoiceId: old.id } })).toBe(0);
    });

    it('is printed for a family, for its own children only', async () => {
      await harness.as(mother).get(invoicePath()).expect(200);

      const stranger = await harness.account(school, UserRole.PARENT);
      const refused = await harness.as(stranger).get(invoicePath()).expect(403);
      expect(refused.body.code).toBe('NOT_YOUR_INVOICE');
    });

    it('is not found from another school', async () => {
      const elsewhere = await harness.openSchool();
      const other = await harness.account(elsewhere, UserRole.SCHOOL_ADMIN);

      const refused = await harness.as(other).get(invoicePath()).expect(404);
      expect(refused.body.code).toBe('INVOICE_NOT_FOUND');
    });
  });

  describe('the receipt of a payment', () => {
    it('is given by the direction, and to the family that paid', async () => {
      for (const reader of [director, mother]) {
        const res = await harness.as(reader).get(receiptPath()).expect(200);
        expect(res.headers['content-type']).toContain('application/pdf');
        expect(res.headers['content-disposition']).toContain('recu-2026-000042.pdf');
        const text = textOf(res.body);
        expect(text).toContain('Reçu de paiement');
        expect(text).toContain('200,000 TND');
        expect(text).toContain('250,500 TND');
        expect(text).toContain('Facture 2026-000042');
      }
    });

    it('is refused to another family, and to the staff', async () => {
      const stranger = await harness.account(school, UserRole.PARENT);
      const teacher = await harness.account(school, UserRole.TEACHER);

      const refused = await harness.as(stranger).get(receiptPath()).expect(403);
      expect(refused.body.code).toBe('NOT_YOUR_INVOICE');
      await harness.as(teacher).get(receiptPath()).expect(403);
    });

    it('is not found from another school, nor through another invoice', async () => {
      const elsewhere = await harness.openSchool();
      const other = await harness.account(elsewhere, UserRole.SCHOOL_ADMIN);
      await harness.as(other).get(receiptPath()).expect(404);

      const second = await addInvoice(harness, school, { studentId: lina.id });
      const refused = await harness
        .as(director)
        .get(receiptPath(invoice.payments[0]!.id, second))
        .expect(404);
      expect(refused.body.code).toBe('PAYMENT_NOT_FOUND');
    });
  });

  it('speak of the group of a child in a nursery', async () => {
    const nursery = await harness.openSchool({ type: TenantType.KINDERGARTEN });
    const head = await harness.account(nursery, UserRole.SCHOOL_ADMIN);
    const group = await harness.addClass(nursery, { name: 'Les Papillons' });
    const { id: studentId } = await harness.addPupil(nursery, group);
    const bill = await addInvoice(harness, nursery, { studentId, paid: [50] });
    const payment = await harness.prisma.payment.findFirstOrThrow({
      where: { invoiceId: bill.id },
    });

    for (const path of [invoicePath(bill), receiptPath(payment.id, bill)]) {
      const text = textOf((await harness.as(head).get(path).expect(200)).body);
      expect(text).toContain('Groupe : Les Papillons');
      expect(text).not.toContain('Classe');
    }
  });

  it.each([
    ['the invoice', () => invoicePath()],
    ['the receipt', () => receiptPath()],
  ])('%s opens in the browser of a phone, at an address made for its family', async (_, pathOf) => {
    const path = pathOf();
    const link = await harness.as(mother).post('/api/document-links').send({ path }).expect(201);

    const shown = await harness.accounts.http.get(link.body.url).expect(200);

    expect(shown.headers['content-type']).toContain('application/pdf');
    expect(textOf(shown.body)).toContain('Lina Ben Ali');
  });

  describe('the logo of the school', () => {
    const drawsPicture = (file: Buffer) => file.toString('latin1').includes('/Subtype /Image');
    const giveLogo = (logoUrl: string) =>
      harness.prisma.tenant.update({ where: { id: school.id }, data: { brand: { logoUrl } } });

    it('is printed when it comes from our own storage', async () => {
      const address = `${STORAGE}/tenants/${school.id}/logo-1.png`;
      const fetched = vi
        .spyOn(globalThis, 'fetch')
        .mockResolvedValue(new Response(new Uint8Array(PNG)));
      await giveLogo(address);

      const res = await harness.as(director).get(invoicePath()).expect(200);

      expect(fetched.mock.calls.map(([from]) => from)).toEqual([address]);
      expect(drawsPicture(res.body)).toBe(true);
    });

    it('is never fetched from anywhere else', async () => {
      const fetched = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('no'));
      for (const address of [
        'http://127.0.0.1/secret.png',
        `${STORAGE}.example.org/logo.png`,
        `${STORAGE}@example.org/logo.png`,
      ]) {
        await giveLogo(address);
        await harness.as(director).get(invoicePath()).expect(200);
      }
      expect(fetched).not.toHaveBeenCalled();
    });

    it('does not keep the invoice from being printed when it cannot be read', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('not a picture'));
      await giveLogo(`${STORAGE}/tenants/${school.id}/logo-1.png`);

      const res = await harness.as(director).get(invoicePath()).expect(200);

      expect(drawsPicture(res.body)).toBe(false);
      expect(textOf(res.body)).toContain('École El Amal');
    });
  });
});
