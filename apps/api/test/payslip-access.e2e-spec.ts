/** Who may read a payslip: pay data is for its employee, once settled, and for the direction. */
import type { Tenant } from '@prisma/client';
import { UserRole } from '@prisma/client';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { Payroll } from './support/payroll';
import { type Account, SchoolHarness } from './support/school-harness';

// Vitest cannot run the loader of the API, which hides its import() from the compiler.
vi.mock('../src/common/pdf/react-pdf', async (original) => {
  const { withArabic } = await original<typeof import('../src/common/pdf/react-pdf')>();
  const library = await import('@react-pdf/renderer');
  const pdf = withArabic(library as unknown as Parameters<typeof withArabic>[0]);
  return { loadReactPdf: () => pdf };
});

describe('Who reads the payslips (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let payroll: Payroll;

  beforeAll(async () => {
    harness = await SchoolHarness.start('payslip-access');
    ({ school, payroll } = await Payroll.open(harness));
  }, 60_000);

  afterAll(() => harness.stop());

  const employee = async (names: { firstName?: string; lastName?: string } = {}) => {
    const account = await harness.account(school, UserRole.TEACHER, names);
    await payroll.hire(account, 2000);
    return account;
  };
  const listOf = async (reader: Account, query = '') => {
    const { body } = await harness.as(reader).get(`/api/hr/payslips${query}`).expect(200);
    return body as { items: Record<string, unknown>[]; total: number; page: number };
  };
  const pdfOf = (reader: Account, { id }: { id: string }) =>
    harness.as(reader).get(`/api/hr/payslips/${id}/pdf`);

  describe('an employee', () => {
    it('never sees a draft, whose amounts are not settled', async () => {
      const teacher = await employee();
      const draft = await payroll.draft(teacher, '2026-10');

      expect(await listOf(teacher)).toMatchObject({ items: [], total: 0 });
      const { body } = await harness.as(teacher).get(`/api/hr/payslips/${draft.id}`).expect(404);
      expect(body.code).toBe('PAYSLIP_NOT_FOUND');
      await pdfOf(teacher, draft).expect(404);
    });

    it('reads what was issued to them, without the notes the direction keeps', async () => {
      const teacher = await employee();
      const { body: draft } = await harness
        .as(payroll.direction)
        .post('/api/hr/payslips')
        .send({ userId: teacher.user.id, period: '2026-10', notes: 'Avance à surveiller' })
        .expect(201);
      expect(draft.notes).toBe('Avance à surveiller');
      await payroll.issue(draft).expect(201);

      const { items, total } = await listOf(teacher);
      expect(total).toBe(1);
      expect(items[0]).toMatchObject({ id: draft.id, status: 'ISSUED', notes: null });
      const { body } = await harness.as(teacher).get(`/api/hr/payslips/${draft.id}`).expect(200);
      expect(body).toMatchObject({ netSalary: '2000', notes: null });
    });

    it('still reads the one that was cancelled, and why', async () => {
      const teacher = await employee();
      const payslip = await payroll.issued(teacher, '2026-10');
      await payroll.cancel(payslip, 'Prime oubliée').expect(201);

      expect((await listOf(teacher)).items[0]).toMatchObject({ status: 'CANCELLED' });
      const { body } = await harness.as(teacher).get(`/api/hr/payslips/${payslip.id}`).expect(200);
      expect(body.cancelledVersions).toMatchObject([{ reason: 'Prime oubliée' }]);
    });

    it('is told of both, without a word of what is on the payslip', async () => {
      const teacher = await employee();
      const payslip = await payroll.issued(teacher, '2026-10');
      await payroll.cancel(payslip, 'Prime oubliée').expect(201);

      const notices = await harness.accounts.eventually(
        async () =>
          (await harness.as(teacher).get('/api/notifications').expect(200)).body.items as {
            title: string;
            body: string;
            destination: unknown;
          }[],
        (items) => items.length === 2,
      );

      expect(notices.map(({ body }) => body).sort()).toEqual([
        "La direction a annulé votre fiche de paie d'octobre 2026 : ne l'utilisez plus.",
        "Votre fiche de paie d'octobre 2026 est disponible.",
      ]);
      expect(notices.map(({ destination }) => destination)).toEqual(
        notices.map(() => ({
          web: '/mon-dossier?tab=payslips',
          mobile: '/(app)/manage/my-file?tab=payslips',
        })),
      );
    });

    it("cannot reach a colleague's, even by asking for it", async () => {
      const [teacher, colleague] = [await employee(), await employee()];
      const payslip = await payroll.issued(colleague, '2026-10');

      expect((await listOf(teacher, `?userId=${colleague.user.id}`)).items).toEqual([]);
      await harness.as(teacher).get(`/api/hr/payslips/${payslip.id}`).expect(404);
      await pdfOf(teacher, payslip).expect(404);
    });
  });

  it('refuses the parents altogether', async () => {
    const parent = await harness.account(school, UserRole.PARENT);
    const payslip = await payroll.issued(await employee(), '2026-10');

    await harness.as(parent).get('/api/hr/payslips').expect(403);
    await pdfOf(parent, payslip).expect(403);
  });

  it('opens in the browser of a phone for whoever may read it, and for nobody else', async () => {
    const teacher = await employee();
    const issued = await payroll.issued(teacher, '2026-10');
    const draft = await payroll.draft(teacher, '2026-11');
    const colleague = await employee();
    const parent = await harness.account(school, UserRole.PARENT);
    /** As a browser does: with nothing but the address. */
    const openedBy = async (reader: Account, { id }: { id: string }) => {
      const { body } = await harness
        .as(reader)
        .post('/api/document-links')
        .send({ path: `/api/hr/payslips/${id}/pdf` })
        .expect(201);
      return harness.accounts.http.get(body.url);
    };

    for (const reader of [teacher, payroll.direction]) {
      const { status, headers } = await openedBy(reader, issued);
      expect(status).toBe(200);
      expect(headers['content-type']).toBe('application/pdf');
      expect(headers['cache-control']).toBe('private, no-store');
    }
    expect((await openedBy(teacher, draft)).status).toBe(404);
    expect((await openedBy(colleague, issued)).status).toBe(404);
    expect((await openedBy(parent, issued)).status).toBe(403);
  });

  it('keeps each school to its own people', async () => {
    const teacher = await employee();
    const payslip = await payroll.issued(teacher, '2026-10');
    const { payroll: other } = await Payroll.open(harness);

    const generated = await other.generate(teacher, '2026-11').expect(404);
    expect(generated.body.code).toBe('EMPLOYEE_NOT_FOUND');
    expect((await listOf(other.direction, `?userId=${teacher.user.id}`)).total).toBe(0);
    await other.read(payslip).expect(404);
    await pdfOf(other.direction, payslip).expect(404);
    await other.add(payslip, 'EARNING', 10).expect(404);
    await other.issue(payslip).expect(404);
    await other.cancel(payslip, 'Erreur').expect(404);
    await other.remove(payslip).expect(404);
    await payroll.read(payslip).expect(200);
  });

  it('keeps the name of an employee who has left, and can still pay their last month', async () => {
    const leaver = await employee({ firstName: 'Mongi', lastName: 'Trabelsi' });
    const payslip = await payroll.issued(leaver, '2026-10');
    await harness.prisma.user.update({
      where: { id: leaver.user.id },
      data: { deletedAt: new Date() },
    });

    const { body } = await payroll.read(payslip).expect(200);
    expect(body).toMatchObject({ employeeName: 'Mongi Trabelsi', employeeActive: false });
    await payroll.generate(leaver, '2026-11').expect(201);
  });

  it('gives the list page by page, and finds somebody by their name', async () => {
    const { school: large, payroll: owner } = await Payroll.open(harness);
    for (const [firstName, lastName] of [
      ['Rym', 'Ben Salah'],
      ['Hédi', 'Jaziri'],
      ['Olfa', 'Ben Ali'],
    ]) {
      const account = await harness.account(large, UserRole.STAFF, { firstName, lastName });
      await owner.hire(account, 1500);
      await owner.draft(account, '2026-10');
    }

    const first = await listOf(owner.direction, '?page=1&pageSize=2');
    const second = await listOf(owner.direction, '?page=2&pageSize=2');
    expect(first).toMatchObject({ total: 3, page: 1, pageSize: 2 });
    const ids = [...first.items, ...second.items].map(({ id }) => id);
    expect(new Set(ids).size).toBe(3);

    const found = await listOf(owner.direction, '?search=hedi');
    expect(found.items.map(({ employeeName }) => employeeName)).toEqual(['Hédi Jaziri']);
    expect((await listOf(owner.direction, '?search=ben')).total).toBe(2);
    expect((await listOf(owner.direction, '?search=inconnu')).total).toBe(0);
    expect((await listOf(owner.direction, '?period=2026-11')).total).toBe(0);
  });

  it('prints an issued payslip', async () => {
    const teacher = await employee();
    const payslip = await payroll.issued(teacher, '2026-10');

    const { headers, body } = await pdfOf(teacher, payslip).buffer(true).expect(200);

    expect(headers['content-type']).toContain('application/pdf');
    expect(headers['content-disposition']).toContain('fiche-de-paie_2026-10.pdf');
    expect((body as Buffer).subarray(0, 4).toString()).toBe('%PDF');
    // Pay data: neither the browser nor a proxy keeps a copy of it.
    expect(headers['cache-control']).toContain('no-store');
  });
});
