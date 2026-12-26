/** How to reach a school: written by its direction, printed on the papers given to families. */
import { type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { addInvoice } from './support/invoice-rows';
import { textOf } from './support/printed-text';
import { type Account, SchoolHarness } from './support/school-harness';

// Vitest cannot run the loader of the API, which hides its import() from the compiler.
vi.mock('../src/common/pdf/react-pdf', async (original) => {
  const { withArabic } = await original<typeof import('../src/common/pdf/react-pdf')>();
  const library = await import('@react-pdf/renderer');
  const pdf = withArabic(library as unknown as Parameters<typeof withArabic>[0]);
  return { loadReactPdf: () => pdf };
});

const PATH = '/api/admin/tenant/contact';
const ADDRESSES = {
  address: '12 rue des Jasmins, Sfax',
  phone: '74 000 000',
  contactEmail: 'contact@ecole.test',
  taxId: '1234567A/M/000',
};

describe('How to reach the school (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let director: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('school-contact');
  });

  beforeEach(async () => {
    school = await harness.openSchool({ name: 'École El Amal', ...ADDRESSES });
    director = await harness.account(school, UserRole.SCHOOL_ADMIN);
  });

  afterAll(async () => {
    await harness?.stop();
  });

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
    const { id } = await addInvoice(harness, school);
    const paper = await harness.as(director).get(`/api/billing/invoices/${id}/pdf`).expect(200);
    const text = textOf(paper.body);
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
    for (const role of [UserRole.PARENT, UserRole.TEACHER]) {
      const other = await harness.account(school, role);
      await harness.as(other).get(PATH).expect(403);
      await harness.as(other).patch(PATH).send({ phone: '1' }).expect(403);
    }
  });
});
