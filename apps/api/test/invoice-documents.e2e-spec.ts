/**
 * The papers of an invoice: the invoice itself, the receipt of each payment, and
 * how the school presents itself on them.
 */
import { inflateSync } from 'node:zlib';

import { type Invoice, type Payment, type Student, type Tenant, UserRole } from '@prisma/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { addInvoice } from './support/invoice-rows';
import { PNG } from './support/pictures';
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

/** What a PDF shows, for the texts in its built-in fonts. */
function textOf(file: Buffer): string {
  const streams = [...file.toString('latin1').matchAll(/stream\n(.*?)\nendstream/gs)];
  const pages = streams.flatMap(([, data = '']) => {
    try {
      return inflateSync(Buffer.from(data, 'latin1')).toString('latin1');
    } catch {
      return []; // A picture.
    }
  });
  const lines = pages.flatMap((page) => page.match(/\[<.*?\] TJ/g) ?? []);
  return lines
    .map((line) =>
      [...line.matchAll(/<(\w*)>/g)]
        .map(([, hex = '']) => Buffer.from(hex, 'hex').toString('latin1'))
        .join(''),
    )
    .join(' ')
    .replace(/\s+/g, ' ');
}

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
        'Règlements reçus',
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

  describe('how to reach the school', () => {
    const PATH = '/api/admin/tenant/contact';

    it('is written by the direction, and printed from then on', async () => {
      const elsewhere = await harness.openSchool({ name: 'Une autre école', ...ADDRESSES });
      const read = await harness.as(director).get(PATH).expect(200);
      expect(read.body).toEqual(ADDRESSES);

      const res = await harness
        .as(director)
        .patch(PATH)
        .send({ address: '  3 avenue de la Liberté, Tunis ', phone: '', taxId: null })
        .expect(200);

      const written = {
        address: '3 avenue de la Liberté, Tunis',
        phone: null,
        contactEmail: ADDRESSES.contactEmail,
        taxId: null,
      };
      expect(res.body).toEqual(written);
      const text = textOf((await harness.as(director).get(invoicePath())).body);
      expect(text).toContain('3 avenue de la Liberté, Tunis');
      expect(text).not.toContain('Matricule fiscal');
      expect(
        await harness.prisma.tenant.findUniqueOrThrow({ where: { id: elsewhere.id } }),
      ).toMatchObject(ADDRESSES);
    });

    it('leaves a trace of what changed', async () => {
      await harness.as(director).patch(PATH).send({ taxId: '7654321B' }).expect(200);

      const [trace, ...others] = await harness.traces(school, 'school_contact.');
      expect(others).toEqual([]);
      expect(trace).toMatchObject({
        action: 'school_contact.updated',
        userId: director.user.id,
        metadata: {
          fields: ['taxId'],
          values: { taxId: { from: ADDRESSES.taxId, to: '7654321B' } },
        },
      });
    });

    it('refuses what cannot be one', async () => {
      for (const wrong of [
        { contactEmail: 'contact chez ecole' },
        { address: 'x'.repeat(201) },
        { phone: 'x'.repeat(41) },
        { name: 'Un autre nom' },
      ]) {
        await harness.as(director).patch(PATH).send(wrong).expect(400);
      }
    });

    it('is for the direction', async () => {
      const teacher = await harness.account(school, UserRole.TEACHER);
      for (const other of [mother, teacher]) {
        await harness.as(other).get(PATH).expect(403);
        await harness.as(other).patch(PATH).send({ phone: '1' }).expect(403);
      }
    });
  });
});
