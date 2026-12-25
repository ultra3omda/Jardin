/**
 * The import of a school that leaves EducaKids, from the files of an export to what
 * the school then reads in Klasso. The rows are invented.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createId } from '@paralleldrive/cuid2';
import { PrismaClient, type Tenant, UserRole } from '@prisma/client';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { EXPORT_FILES } from '../src/imports/educakids/export-files';
import type { ImportOptions } from '../src/imports/educakids/options';
import { lockSchool, runImport } from '../src/imports/educakids/run-import';
import {
  ESSAIS,
  type ExportRows,
  FEE,
  PROTOS,
  type PupilRow,
  writeExport,
} from './support/educakids-export';
import { SchoolHarness } from './support/school-harness';

const NOW = new Date('2026-12-23T09:00:00Z');
const YEAR = '2026-2027';

const SAMI: PupilRow = { id: '101', name: 'Testfam Sami', phone: '20 123 456' };
const LINA: PupilRow = {
  id: '102',
  name: 'Testfam Lina',
  phone: '+216 20123456',
  sex: 'F',
  group: PROTOS,
};
const ADAM: PupilRow = { id: '103', name: 'Autrefam Adam', phone: '00000000' };

const FIRST_EXPORT: ExportRows = {
  pupils: [SAMI, LINA, ADAM],
  teachers: [
    {
      firstName: 'Mouna',
      lastName: 'Essaifam',
      email: 'mouna.essaifam@example.tn',
      phone: 98765401,
      cin: '01234068',
    },
  ],
  cash: [
    { name: 'Sami Testfam', amount: '1 150,500', day: '2026-11-05Z', month: 'November' },
    { name: 'Sami Testfam', amount: '150.0', day: '2026-10-05Z' },
    { name: 'Adam Autrefam', amount: 150, day: '05/10/2026' },
  ],
  cheques: [
    {
      name: 'Lina Testfam',
      amount: '300',
      day: '2027-03-05Z',
      receivedOn: '2026-10-05Z',
      number: '0001234',
      bank: 'BANQUESSAI',
      group: PROTOS,
    },
  ],
};

describe('Import of an EducaKids export (e2e)', () => {
  let harness: SchoolHarness;
  /** Without the tenant guard, as the script runs: every query has to name its school. */
  let database: PrismaClient;
  let school: Tenant;
  let dir: string;

  beforeAll(async () => {
    harness = await SchoolHarness.start('educakids');
    database = new PrismaClient();
  });

  beforeEach(async () => {
    school = await harness.openSchool({ timezone: 'Africa/Tunis' });
    dir = await mkdtemp(join(tmpdir(), 'educakids-'));
  });

  afterEach(() => rm(dir, { recursive: true, force: true }));

  afterAll(async () => {
    await database.$disconnect();
    await harness.stop();
  });

  const run = (options: Partial<ImportOptions> = {}, client = database) =>
    runImport(
      client,
      {
        slug: school.slug,
        name: school.name,
        schoolYear: null,
        defaultSex: null,
        accepted: new Map(),
        apply: true,
        ...options,
        dataDir: dir,
      },
      NOW,
    );

  /** Every row an import may touch, with the time of its last change. */
  async function rowsOf({ id: tenantId }: Tenant) {
    const where = { where: { tenantId }, orderBy: { id: 'asc' } } as const;
    return {
      classes: await harness.prisma.class.findMany(where),
      pupils: await harness.prisma.student.findMany(where),
      accounts: await harness.prisma.user.findMany(where),
      links: await harness.prisma.parentStudent.findMany(where),
      invoices: await harness.prisma.invoice.findMany({
        ...where,
        include: { items: true, payments: true },
      }),
    };
  }

  const pupilNamed = (firstName: string) =>
    harness.prisma.student.findFirstOrThrow({
      where: { tenantId: school.id, firstName },
      include: { class: true, parentRelations: { include: { parent: true } } },
    });

  const invoicesOf = async (firstName: string) =>
    harness.prisma.invoice.findMany({
      where: { studentId: (await pupilNamed(firstName)).id },
      include: { items: true, payments: true },
      orderBy: { paidAt: 'asc' },
    });

  describe('for the first time', () => {
    beforeEach(() => writeExport(dir, FIRST_EXPORT));

    it('writes the classes and the pupils of the year', async () => {
      const { isAccepted } = await run();

      expect(isAccepted).toBe(true);
      expect(await pupilNamed('Lina')).toMatchObject({
        lastName: 'Testfam',
        sex: 'F',
        dateOfBirth: new Date('2021-03-04'),
        enrollmentDate: new Date('2026-09-01'),
        classroom: 'Les Protos',
        class: { name: 'Les Protos', level: 'Jardin 4 ans', schoolYear: YEAR },
      });
      const { classes, pupils } = await rowsOf(school);
      expect(classes).toHaveLength(2);
      expect(pupils).toHaveLength(3);
    });

    it('opens one account for a family, at an address that cannot exist', async () => {
      await run();

      const [sami, lina, adam] = await Promise.all(['Sami', 'Lina', 'Adam'].map(pupilNamed));
      const [link] = sami?.parentRelations ?? [];
      expect(link).toMatchObject({
        relationType: 'OTHER',
        isPrimaryContact: true,
        parent: {
          role: 'PARENT',
          firstName: 'Parent',
          lastName: 'Testfam',
          phone: '+216 20 123 456',
          emailVerifiedAt: null,
        },
      });
      expect(link?.parent.email).toMatch(/@import\.invalid$/);
      expect(sami?.parentEmail).toBe(link?.parent.email);
      expect(lina?.parentRelations.map(({ parentUserId }) => parentUserId)).toEqual([
        link?.parentUserId,
      ]);
      // « 00000000 » is nobody's number.
      expect(adam).toMatchObject({ parentRelations: [], parentEmail: '' });
    });

    it('opens the account of a teacher at their address', async () => {
      await run();

      const teachers = await harness.prisma.user.findMany({
        where: { tenantId: school.id, role: UserRole.TEACHER },
      });
      expect(teachers).toMatchObject([
        { firstName: 'Mouna', lastName: 'Essaifam', email: 'mouna.essaifam@example.tn' },
      ]);
      expect(teachers[0]?.emailVerifiedAt).not.toBeNull();
      expect(teachers[0]?.externalRef).not.toContain('01234068');
    });

    it('writes paid invoices that can be printed', async () => {
      await run();

      const day = new Date('2026-11-05');
      expect((await invoicesOf('Sami')).at(-1)).toMatchObject({
        title: `${FEE} — novembre`,
        status: 'PAID',
        currency: 'TND',
        createdAt: day,
        dueDate: day,
        paidAt: day,
        items: [{ label: 'Reprise EducaKids', quantity: 1 }],
        payments: [{ method: 'cash', reference: null, paidAt: day }],
      });
      const [cheque] = await invoicesOf('Lina');
      expect(cheque).toMatchObject({
        dueDate: new Date('2027-03-05'),
        paidAt: new Date('2026-10-05'),
        payments: [
          {
            method: 'cheque',
            reference: '0001234',
            notes: 'BANQUESSAI, échéance le 05/03/2027',
            paidAt: new Date('2026-10-05'),
          },
        ],
      });
      const { invoices } = await rowsOf(school);
      const amounts = invoices.map(({ amount, items, payments }) => [
        amount.toFixed(3),
        ...items.map((item) => item.amount.toFixed(3)),
        ...payments.map((payment) => payment.amount.toFixed(3)),
      ]);
      expect(amounts.sort()).toEqual(
        ['1150.500', '150.000', '150.000', '300.000'].map((text) => [text, text, text]).sort(),
      );
    });

    it('numbers them in the order they were paid, and the next invoice follows', async () => {
      await run();

      const paid = await harness.prisma.invoice.findMany({
        where: { tenantId: school.id },
        orderBy: { number: 'asc' },
      });
      expect(paid.map(({ number, paidAt }) => [number, paidAt])).toEqual([
        ['2026-000001', new Date('2026-10-05')],
        ['2026-000002', new Date('2026-10-05')],
        ['2026-000003', new Date('2026-10-05')],
        ['2026-000004', new Date('2026-11-05')],
      ]);
      expect(
        await harness.prisma.invoiceCounter.findMany({ where: { tenantId: school.id } }),
      ).toEqual([{ tenantId: school.id, year: 2026, lastNumber: 4 }]);
    });

    it('shows them to the direction', async () => {
      const director = await harness.account(school, UserRole.SCHOOL_ADMIN);
      await run();
      const [invoice] = await invoicesOf('Sami');

      const pupils = await harness.as(director).get('/api/students').expect(200);
      const detail = await harness
        .as(director)
        .get(`/api/billing/invoices/${invoice?.id}`)
        .expect(200);

      expect(JSON.stringify(pupils.body)).toContain('Testfam');
      expect(detail.body).toMatchObject({ title: `${FEE} — octobre`, status: 'PAID' });
    });

    it('leaves a trace of what it did, without a person signed in', async () => {
      await run();

      const [trace] = await harness.traces(school, 'ops.import.completed');
      expect(trace).toMatchObject({
        userId: null,
        metadata: { origin: 'educakids', schoolYear: YEAR, pupilsCreated: 3, paymentsCreated: 4 },
      });
      const [links] = await harness.traces(school, 'parent_link.created');
      expect(links).toMatchObject({ metadata: { origin: 'educakids' } });
    });

    it('announces in the simulation what it then does', async () => {
      const before = await rowsOf(school);
      const simulation = await run({ apply: false });

      expect(await rowsOf(school)).toEqual(before);
      expect(await harness.traces(school, '')).toEqual([]);

      const real = await run();
      const figures = (text: string) => text.split('\n').filter((line) => /^ *\d+ {2}/.test(line));
      expect(simulation.isAccepted).toBe(true);
      expect(figures(simulation.text)).toEqual(figures(real.text));
      expect(figures(real.text).length).toBeGreaterThan(10);
    });
  });

  describe('again', () => {
    beforeEach(async () => {
      await writeExport(dir, FIRST_EXPORT);
      await run();
    });

    it('changes nothing for the same export', async () => {
      const before = await rowsOf(school);

      expect((await run()).isAccepted).toBe(true);

      expect(await rowsOf(school)).toEqual(before);
    });

    it('takes from a newer export what is new, and only that', async () => {
      const before = await rowsOf(school);
      await writeExport(dir, {
        ...FIRST_EXPORT,
        pupils: [
          { ...SAMI, group: PROTOS },
          LINA,
          { id: '104', name: 'Testfam Nour', phone: '20123456', sex: 'F' },
          ADAM,
        ],
        // The newest payment comes first, as in EducaKids.
        cash: [
          { name: 'Nour Testfam', amount: 90, day: '2026-12-01Z', month: 'December' },
          ...FIRST_EXPORT.cash,
        ],
      });

      expect((await run()).isAccepted).toBe(true);

      const after = await rowsOf(school);
      expect(after.classes).toEqual(before.classes);
      expect(after.accounts).toEqual(before.accounts);
      expect(after.pupils).toHaveLength(before.pupils.length + 1);
      expect(after.links).toHaveLength(before.links.length + 1);
      expect(after.invoices).toHaveLength(before.invoices.length + 1);
      expect(after.invoices).toEqual(expect.arrayContaining(before.invoices));
      expect(await pupilNamed('Sami')).toMatchObject({ class: { name: 'Les Protos' } });
      expect((await invoicesOf('Nour')).map(({ amount }) => amount.toNumber())).toEqual([90]);
    });

    it('does not undo what the school did by hand', async () => {
      const director = await harness.account(school, UserRole.SCHOOL_ADMIN);
      const sami = await pupilNamed('Sami');
      const lina = await pupilNamed('Lina');
      const correction = { firstName: 'Samy', dateOfBirth: '2021-04-03' };
      await harness.as(director).patch(`/api/students/${sami.id}`).send(correction).expect(200);
      await harness
        .as(director)
        .delete(`/api/parent-relations/${lina.parentRelations[0]?.id}`)
        .expect(204);
      const before = await rowsOf(school);

      const { text } = await run();

      expect(await rowsOf(school)).toEqual(before);
      expect(text).toContain('élève#101 (nom, date de naissance)');
      expect(text).toMatch(/closed-parents : 1[^]*élève#102/);
    });

    it('leaves to a child who left what they paid, when a namesake takes their place', async () => {
      const before = await rowsOf(school);
      const newcomer: PupilRow = { ...ADAM, id: '140', birthDate: '2022-01-02' };
      await writeExport(dir, { ...FIRST_EXPORT, pupils: [SAMI, LINA, newcomer] });

      const { isAccepted } = await run({ accepted: new Map([['absent-pupils', 1]]) });

      const after = await rowsOf(school);
      expect(isAccepted).toBe(true);
      expect(after.pupils).toHaveLength(before.pupils.length + 1);
      expect(after.invoices).toEqual(before.invoices);
    });

    it('recognises the payments of a child whose name the school has corrected', async () => {
      const director = await harness.account(school, UserRole.SCHOOL_ADMIN);
      const adam = await pupilNamed('Adam');
      const correction = { firstName: 'Adem' };
      await harness.as(director).patch(`/api/students/${adam.id}`).send(correction).expect(200);
      await harness.as(director).delete(`/api/students/${adam.id}`).expect(204);
      const before = await rowsOf(school);
      await writeExport(dir, { ...FIRST_EXPORT, pupils: [SAMI, LINA] });

      expect((await run()).isAccepted).toBe(true);

      expect(await rowsOf(school)).toEqual(before);
    });

    it('refuses to start while another import of the school is running', async () => {
      const before = await rowsOf(school);

      await database.$transaction(async (other) => {
        await lockSchool(other, school.id);
        await expect(run()).rejects.toMatchObject({
          name: 'ImportRefusal',
          message: expect.stringContaining('en cours'),
        });
      });

      expect(await rowsOf(school)).toEqual(before);
    });

    it('sees what another import wrote just before it took its turn', async () => {
      await writeExport(dir, {
        ...FIRST_EXPORT,
        pupils: [...FIRST_EXPORT.pupils, { id: '104', name: 'Testfam Nour' }],
        cash: [...FIRST_EXPORT.cash, { name: 'Nour Testfam', amount: 90, day: '2026-12-01Z' }],
      });
      // The other one starts and ends between the first query of this one and its lock.
      let other: Promise<unknown> | null = null;
      const overtaken = database.$extends({
        query: {
          async $queryRaw({ args, query }) {
            other ??= run();
            await other;
            return query(args);
          },
        },
      }) as unknown as PrismaClient;

      expect((await run({}, overtaken)).isAccepted).toBe(true);

      const { pupils, invoices } = await rowsOf(school);
      expect(pupils).toHaveLength(4);
      expect(invoices).toHaveLength(5);
    });

    it('writes nothing when somebody changes a pupil in the meantime', async () => {
      const sami = await pupilNamed('Sami');
      await writeExport(dir, {
        ...FIRST_EXPORT,
        pupils: [{ ...SAMI, group: PROTOS }, LINA, ADAM, { id: '104', name: 'Testfam Nour' }],
      });
      const overtaken = database.$extends({
        query: {
          student: {
            async update({ args, query }) {
              const data = { firstName: 'Samy' };
              await harness.prisma.student.update({ where: { id: sami.id }, data });
              return query(args);
            },
          },
        },
      }) as unknown as PrismaClient;

      await expect(run({}, overtaken)).rejects.toMatchObject({
        name: 'ImportRefusal',
        message: expect.stringContaining("rien n'a été écrit"),
      });

      expect(await pupilNamed('Samy')).toMatchObject({ class: { name: 'Les Essais' } });
      expect((await rowsOf(school)).pupils).toHaveLength(3);
    });
  });

  describe('after the first version of the import', () => {
    /** What it had written when it stopped: a parent, one of two children, half a payment. */
    async function stopHalfWay() {
      const tenantId = school.id;
      const address = 'parent-20123456@import.klasso.tn';
      const essais = await harness.addClass(school, {
        name: ESSAIS.name,
        level: ESSAIS.level,
        schoolYear: YEAR,
      });
      const parent = await harness.prisma.user.create({
        data: {
          id: createId(),
          tenantId,
          role: UserRole.PARENT,
          externalRef: 'ek-parent-20123456',
          firstName: 'Parent',
          lastName: '20123456',
          email: address,
          phone: '20123456',
          passwordHash: '-',
        },
      });
      const sami = await harness.addPupil(school, essais, {
        externalRef: 'ek-student-101',
        firstName: 'Sami',
        lastName: 'Testfam',
        dateOfBirth: new Date('2021-03-04'),
        parentEmail: address,
      });
      const invoice = await harness.prisma.invoice.create({
        data: {
          tenantId,
          externalRef: 'ek-pay-cash-1',
          studentId: sami.id,
          title: `${FEE} — October`,
          amount: 150,
          status: 'PAID',
          dueDate: new Date('2026-10-05'),
          paidAt: new Date('2026-10-05'),
        },
      });
      return { parent, sami, invoice };
    }

    it('completes what was interrupted, and doubles nothing', async () => {
      const { parent, sami, invoice } = await stopHalfWay();
      await writeExport(dir, FIRST_EXPORT);

      expect((await run()).isAccepted).toBe(true);

      const { classes, pupils, accounts, links, invoices } = await rowsOf(school);
      expect(classes).toHaveLength(2);
      expect(pupils).toHaveLength(3);
      expect(accounts.filter(({ role }) => role === 'PARENT')).toMatchObject([
        { id: parent.id, lastName: 'Testfam', email: parent.email },
      ]);
      expect(links.map(({ parentUserId }) => parentUserId)).toEqual([parent.id, parent.id]);
      expect(links.map(({ studentId }) => studentId)).toContain(sami.id);
      expect(invoices).toHaveLength(4);
      const paid = new Date('2026-10-05');
      expect(invoices.find(({ id }) => id === invoice.id)).toMatchObject({
        externalRef: expect.stringMatching(/^ek-pay-v2-cash-/),
        title: `${FEE} — octobre`,
        createdAt: paid,
        items: [{ label: 'Reprise EducaKids' }],
        payments: [{ method: 'cash', paidAt: paid }],
      });

      const before = await rowsOf(school);
      await run();
      expect(await rowsOf(school)).toEqual(before);
    });
  });

  describe('when something is wrong', () => {
    const GAPS: ExportRows = {
      ...FIRST_EXPORT,
      cash: [
        ...FIRST_EXPORT.cash,
        { name: 'Inconnu Fantome', amount: 80, day: '06/10/2026' },
        { name: 'Sami Testfam', amount: 'cent dinars', day: '06/10/2026' },
      ],
    };

    it('writes nothing until the gaps are accepted', async () => {
      await writeExport(dir, GAPS);
      const before = await rowsOf(school);

      const refused = await run();
      expect(refused.isAccepted).toBe(false);
      expect(refused.text).toContain('cash#6 80.000 TND');
      expect(refused.text).toContain('--accept unmatched-payments:1,unreadable-payments:1');
      expect(await rowsOf(school)).toEqual(before);

      const accepted = new Map([
        ['unmatched-payments', 1],
        ['unreadable-payments', 1],
      ] as const);
      expect((await run({ accepted })).isAccepted).toBe(true);
      expect((await rowsOf(school)).invoices).toHaveLength(4);
    });

    it.each([
      ['an address no school has', () => ({ slug: 'no-such-school' })],
      ['the name of another school', () => ({ name: 'École Fantome' })],
    ])('refuses %s, without repeating it', async (_case, options) => {
      await writeExport(dir, FIRST_EXPORT);

      const refusal = await run(options()).catch((error: unknown) => error);

      expect(refusal).toMatchObject({ name: 'ImportRefusal' });
      expect(String(refusal)).not.toMatch(/fantome|no-such-school/i);
      expect((await rowsOf(school)).pupils).toEqual([]);
    });

    it('takes the name of the school however it is typed', async () => {
      await writeExport(dir, FIRST_EXPORT);

      const { isAccepted } = await run({ name: `  ${school.name.toUpperCase()} `, apply: false });

      expect(isAccepted).toBe(true);
    });

    it('refuses a school that was closed', async () => {
      await writeExport(dir, FIRST_EXPORT);
      await harness.prisma.tenant.update({
        where: { id: school.id },
        data: { deletedAt: new Date() },
      });

      await expect(run()).rejects.toMatchObject({ name: 'ImportRefusal' });
    });

    it('never reads nor writes the rows of another school', async () => {
      const other = await harness.openSchool();
      const mother = await harness.account(other, UserRole.PARENT, {
        lastName: 'Testfam',
        phone: '20123456',
      });
      const child = await harness.addPupil(other, null, {
        externalRef: 'ek-student-101',
        firstName: 'Sami',
        lastName: 'Testfam',
        dateOfBirth: new Date('2021-03-04'),
      });
      await harness.linkParent(mother, child);
      const before = await rowsOf(other);
      await writeExport(dir, FIRST_EXPORT);

      await run();

      expect(await rowsOf(other)).toEqual(before);
      const { links, pupils } = await rowsOf(school);
      expect(pupils).toHaveLength(3);
      expect(links.map(({ parentUserId }) => parentUserId)).not.toContain(mother.user.id);
    });
  });

  /** The output of the script goes to the public log of a workflow. */
  describe('what the script prints', () => {
    const SCRIPT = join(__dirname, '../scripts/import-educakids.ts');
    const PRIVATE: ExportRows = {
      pupils: [
        ...FIRST_EXPORT.pupils,
        { id: '104', name: 'Doublefam Yassine Rayen', phone: '55444301', sex: '' },
        { id: null, name: 'Perdufam Ines', phone: '55444302' },
        { id: '105', name: 'Datefam Malek', birthDate: 'inconnue', phone: '55444303' },
        { id: '106', name: 'Voisinfam Aya', phone: '20123456' },
      ],
      teachers: [
        ...FIRST_EXPORT.teachers,
        { firstName: 'Sarra', lastName: 'Partagefam', email: 'direction@secret-essai.tn' },
        { firstName: 'Hela', lastName: 'Collegefam', email: 'direction@secret-essai.tn' },
      ],
      cash: [
        ...FIRST_EXPORT.cash,
        { name: 'Inconnu Fantome', amount: 80, day: '06/10/2026' },
        { name: 'Sami Testfam', amount: 'centdinars', day: 'unjourdoctobre' },
        { name: 'Malek Datefam', amount: 60, day: '07/10/2026' },
      ],
      cheques: FIRST_EXPORT.cheques,
    };

    const print = (args: string[], env: Record<string, string> = {}) =>
      new Promise<{ code: unknown; output: string }>((resolve) => {
        execFile(
          process.execPath,
          ['--import', 'tsx', SCRIPT, '--data', dir, '--school-year', YEAR, ...args],
          { cwd: join(__dirname, '..'), env: { ...process.env, ...env } },
          (error, stdout, stderr) =>
            resolve({ code: error?.code ?? 0, output: `${stdout}\n${stderr}` }),
        );
      });
    const target = () => ['--slug', school.slug, '--name', school.name];

    /** Every word and every number of the export that is about somebody. */
    async function privateWords(): Promise<string[]> {
      const files = [
        EXPORT_FILES.pupils,
        EXPORT_FILES.teachers,
        EXPORT_FILES.cash,
        EXPORT_FILES.cheques,
      ];
      const texts = await Promise.all(files.map((file) => readFile(join(dir, file), 'utf8')));
      const cells = texts
        .flatMap((text) => JSON.parse(text) as Record<string, unknown>[])
        .filter((record) => !Object.values(record).includes('Montant'))
        .flatMap((record) => Object.values(record).map(String));
      const words = cells.flatMap((cell) => cell.split(/[\s@,.:/+-]+/));
      // Shorter ones are ids, amounts and years; and how somebody paid is no secret.
      return [...new Set([...words, school.slug, school.name])].filter(
        (word) => word.length > 4 && !['Espèce', 'Chèque'].includes(word),
      );
    }

    async function expectNothingPrivate(output: string): Promise<void> {
      const printed = output.toLowerCase();
      const compact = printed.replace(/\s/g, '');
      const words = await privateWords();
      expect(words).toEqual(expect.arrayContaining(['Testfam', '55444301', '01234068']));
      const leaks = words
        .map((word) => word.toLowerCase())
        .filter((word) => printed.includes(word) || compact.includes(word.replace(/\s/g, '')));
      expect(leaks).toEqual([]);
    }

    it('names nobody, in the simulation, the refusal and the import', async () => {
      await writeExport(dir, PRIVATE);

      const simulation = await print(target());
      expect(simulation.code).toBe(1);
      expect(simulation.output).toContain('Simulation');
      await expectNothingPrivate(simulation.output);

      const refusal = await print([...target(), '--apply']);
      expect(refusal.code).toBe(1);
      expect((await rowsOf(school)).pupils).toEqual([]);
      await expectNothingPrivate(refusal.output);

      const [, accept = ''] = /--accept (\S+)/.exec(simulation.output) ?? [];
      const options = [...target(), '--default-sex', 'M', '--accept', accept, '--apply'];
      const real = await print(options);
      expect(real.output).toContain('Verdict : import terminé.');
      expect(real.code).toBe(0);
      expect((await rowsOf(school)).pupils).toHaveLength(5);
      await expectNothingPrivate(real.output);
    }, 60_000);

    it('names nobody when it stops on an error', async () => {
      await writeExport(dir, PRIVATE);
      const nowhere = new URL(process.env.DATABASE_URL ?? '');
      nowhere.port = '1';
      const lost = await print(target(), { DATABASE_URL: nowhere.href });
      expect(lost.code).toBe(1);
      expect(lost.output).toContain('Échec');
      expect(lost.output).not.toContain(nowhere.hostname);
      expect(lost.output).not.toContain(nowhere.pathname);
      await expectNothingPrivate(lost.output);

      const typed = await print(['--ensure-tenant', 'École Fantome']);
      expect(typed.code).toBe(1);
      expect(typed.output).not.toMatch(/fantome/i);

      const cut = JSON.stringify([{ name: 'Testfam Sami' }]).slice(0, -4);
      await writeFile(join(dir, EXPORT_FILES.pupils), cut);
      const broken = await print(target());
      expect(broken.code).toBe(1);
      expect(broken.output).toContain(EXPORT_FILES.pupils);
      expect(broken.output).not.toMatch(/testfam|sami/i);
    }, 60_000);
  });
});
