/**
 * Importing pupils from a file: what the direction is told before anything is
 * written, and what families and teachers find afterwards.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { currentSchoolYear, schoolYearFrom } from '@ecole-saas/shared';
import { type Class, type Student, StudentStatus, type Tenant, UserRole } from '@prisma/client';
import ExcelJS from 'exceljs';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { type Account, SchoolHarness } from './support/school-harness';

const THIS_YEAR = currentSchoolYear();
const NEXT_YEAR = schoolYearFrom(THIS_YEAR, 1);
const FILES_A_MINUTE = 20;
const HEADER = ['firstName', 'lastName', 'dateOfBirth', 'sex', 'classroom', 'parentEmail'];

interface Report {
  dryRun: boolean;
  imported: number;
  valid: number;
  known: number;
  errors: { row: number; message: string }[];
  rows: { row: number; name: string; verdict: string; messages: string[] }[];
  ignoredColumns: string[];
}

describe('Pupil import (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let direction: Account;
  let parent: Account;
  let cpA: Class;

  beforeAll(async () => {
    harness = await SchoolHarness.start('student-import');
  });

  beforeEach(async () => {
    school = await harness.openSchool();
    direction = await harness.account(school, UserRole.SCHOOL_ADMIN);
    parent = await harness.account(school, UserRole.PARENT);
    cpA = await harness.addClass(school, { name: 'CP-A' });
  });

  afterAll(async () => {
    await harness.stop();
  });

  it('puts the pupils in their class and shows them to their parents', async () => {
    const file = csv([
      ['Lina', 'Ben Ali', '2018-09-15', 'F', 'CP-A', parent.user.email.toUpperCase()],
      ['Adam', 'Ben Ali', '2019-10-02', 'M', 'cp a', parent.user.email],
    ]);

    expect(await commit(file)).toMatchObject({ imported: 2, valid: 2, known: 0, errors: [] });

    const children = await harness.as(parent).get('/api/students/my-children').expect(200);
    expect(firstNames(children.body)).toEqual(['Adam', 'Lina']);
    const roster = await harness.as(direction).get(`/api/students?classId=${cpA.id}`).expect(200);
    expect(roster.body.total).toBe(2);
    expect(roster.body.items[0]).toMatchObject({ classroom: 'CP-A' });
  });

  it('gives a verdict on every line before writing anything', async () => {
    await harness.addPupil(school, cpA, {
      firstName: 'Élyes',
      lastName: 'Ben Salem',
      dateOfBirth: new Date('2018-02-03'),
    });
    const file = csv([
      ['Lina', 'Ben Ali', '2018-09-15', 'F', 'CP-A', parent.user.email],
      ['Sami', 'Trabelsi', '2018-09-15', 'M', 'CP-Z', parent.user.email],
      ['Nour', 'Zouari', '2018-09-15', 'F', 'CP-A', harness.accounts.email('unknown')],
      ['Rim', 'Gharbi', '2018-02-31', 'F', 'CP-A', parent.user.email],
      ['', 'Gharbi', '2018-02-03', 'X', 'CP-A', 'not-an-address'],
      ['elyes', 'BEN  SALEM', '03/02/2018', 'M', 'CP-A', parent.user.email],
      ['Lina', 'Ben Ali', '2018-09-15', 'F', 'CP-A', parent.user.email],
    ]);

    const report = await test(file);

    expect(report).toMatchObject({ dryRun: true, imported: 0, valid: 2, known: 2 });
    expect(report.rows.map(({ row, verdict }) => [row, verdict])).toEqual([
      [2, 'new'],
      [3, 'error'],
      [4, 'new'],
      [5, 'error'],
      [6, 'error'],
      [7, 'known'],
      [8, 'known'],
    ]);
    const [fine, noClass, noParent, noDay, nothing, registered, repeated] = report.rows;
    expect(fine).toMatchObject({ name: 'Lina Ben Ali', messages: [] });
    expect(noClass?.messages.join()).toMatch(new RegExp(`CP-Z.*${THIS_YEAR}`));
    expect(noParent?.messages.join()).toMatch(/aucun compte parent/i);
    expect(noDay?.messages.join()).toContain('2018-02-31');
    expect(nothing?.messages).toHaveLength(3);
    expect(registered?.messages.join()).toMatch(/déjà inscrit/i);
    expect(repeated?.messages.join()).toMatch(/ligne 2/);
    expect(report.errors.map(({ row }) => row)).toEqual([3, 5, 6]);
    expect(await pupils()).toHaveLength(1);
  });

  it('writes nothing at all while one line is wrong', async () => {
    const report = await commit(
      csv([
        ['Lina', 'Ben Ali', '2018-09-15', 'F', 'CP-A', parent.user.email],
        ['Sami', 'Trabelsi', '2018-09-15', 'M', 'CP-Z', parent.user.email],
      ]),
    );

    expect(report).toMatchObject({ dryRun: false, imported: 0, valid: 1 });
    expect(report.errors).toHaveLength(1);
    expect(await pupils()).toHaveLength(0);
  });

  it('changes nothing when the same file comes back', async () => {
    const file = csv([
      ['Lina', 'Ben Ali', '2018-09-15', 'F', 'CP-A', parent.user.email],
      ['Adam', 'Ben Ali', '2019-10-02', 'M', 'CP-A', parent.user.email],
    ]);
    await commit(file);
    const before = await pupils();

    expect(await commit(file)).toMatchObject({ imported: 0, valid: 0, known: 2, errors: [] });

    expect(await pupils()).toEqual(before);
    expect(await harness.traces(school, 'student.bulk_imported')).toHaveLength(1);
  });

  it('registers nobody twice when the button is pressed twice', async () => {
    const file = csv([['Lina', 'Ben Ali', '2018-09-15', 'F', 'CP-A', parent.user.email]]);

    const reports = await Promise.all([commit(file), commit(file)]);

    expect(reports.map(({ imported }) => imported).sort()).toEqual([0, 1]);
    expect(await pupils()).toHaveLength(1);
  });

  it('does not give back an access that the direction took away', async () => {
    const file = csv([['Lina', 'Ben Ali', '2018-09-15', 'F', 'CP-A', parent.user.email]]);
    await commit(file);
    const link = await harness.prisma.parentStudent.findFirstOrThrow({
      where: { parentUserId: parent.user.id },
    });
    await harness.as(direction).delete(`/api/parent-relations/${link.id}`).expect(204);

    const report = await commit(file);

    expect(report.rows[0]?.messages.join()).toMatch(/n'est pas rattaché/);
    const children = await harness.as(parent).get('/api/students/my-children').expect(200);
    expect(children.body).toEqual([]);
  });

  it('says so when a pupil of the file has left the school or sits in another class', async () => {
    const cpB = await harness.addClass(school, { name: 'CP-B' });
    const birth = { dateOfBirth: new Date('2018-09-15') };
    await harness.addPupil(school, null, {
      firstName: 'Sami',
      status: StudentStatus.ALUMNI,
      ...birth,
    });
    await harness.addPupil(school, cpB, { firstName: 'Lina', ...birth });

    const { rows } = await test(
      csv([
        ['Sami', 'Ben Salem', '2018-09-15', 'M', 'CP-A', parent.user.email],
        ['Lina', 'Ben Salem', '2018-09-15', 'F', 'CP-A', parent.user.email],
      ]),
    );

    expect(rows.map(({ verdict }) => verdict)).toEqual(['known', 'known']);
    expect(rows[0]?.messages.join()).toMatch(/a quitté l'école/);
    expect(rows[1]?.messages.join()).toContain('CP-B');
  });

  it('does not enrol again a pupil who is in the archives', async () => {
    const lina = { firstName: 'Lina', dateOfBirth: new Date('2018-09-15'), deletedAt: new Date() };
    await harness.addPupil(school, null, lina);

    const report = await commit(
      csv([['Lina', 'Ben Salem', '2018-09-15', 'F', 'CP-A', parent.user.email]]),
    );

    expect(report).toMatchObject({ imported: 0, known: 1, rows: [{ verdict: 'known' }] });
    expect(report.rows[0]?.messages.join()).toMatch(/dans les archives : restaurez sa fiche/);
    expect(await pupils()).toHaveLength(1);
  });

  it('links the child once the account of the parent is opened', async () => {
    const address = harness.accounts.email('later');
    await commit(csv([['Lina', 'Ben Ali', '2018-09-15', 'F', 'CP-A', address]]));

    const { body } = await harness
      .as(direction)
      .post('/api/users/parents')
      .send({ email: address, firstName: 'Sonia', lastName: 'Ben Ali' })
      .expect(201);

    const links = await harness.prisma.parentStudent.findMany({ where: { parentUserId: body.id } });
    expect(links).toHaveLength(1);
  });

  it('looks for the class in the running year, or in the one the file gives', async () => {
    const nextCpA = await harness.addClass(school, { name: 'CP-A', schoolYear: NEXT_YEAR });
    const file = csv(
      [
        ['Lina', 'Ben Ali', '2018-09-15', 'F', 'CP-A', parent.user.email, ''],
        ['Adam', 'Ben Ali', '2020-10-02', 'M', 'CP-A', parent.user.email, NEXT_YEAR],
      ],
      { header: [...HEADER, 'schoolYear'] },
    );

    expect((await commit(file)).imported).toBe(2);

    const placed = await pupils();
    expect(placed.find((pupil) => pupil.firstName === 'Lina')?.classId).toBe(cpA.id);
    expect(placed.find((pupil) => pupil.firstName === 'Adam')?.classId).toBe(nextCpA.id);
  });

  it('reads the French columns, dates and words of a file saved by Excel', async () => {
    const file = Buffer.from(
      [
        'Prénom;Nom;Date de naissance;Sexe;Classe;Email parent;Lien parent;Téléphone',
        `Élyès;Ben Ali;15/09/2018;Garçon;CP-A;${parent.user.email};Père;22 333 444`,
        ';;;;;;;',
      ].join('\r\n'),
      'latin1',
    );

    const report = await commit(file);

    expect(report).toMatchObject({ imported: 1, errors: [], ignoredColumns: ['Téléphone'] });
    expect((await pupils())[0]).toMatchObject({
      firstName: 'Élyès',
      sex: 'M',
      dateOfBirth: new Date('2018-09-15'),
    });
    const link = await harness.prisma.parentStudent.findFirst({
      where: { parentUserId: parent.user.id },
    });
    expect(link).toMatchObject({ relationType: 'FATHER', isPrimaryContact: true });
  });

  it('reads an Excel workbook', async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Élèves');
    sheet.addRow(['Prénom', 'Nom', 'Date de naissance', 'Sexe', 'Classe', 'Email parent']);
    sheet.addRow(['أمين', 'بن علي', new Date('2018-09-15'), 'M', 'CP-A', parent.user.email]);

    const report = await commit(Buffer.from(await workbook.xlsx.writeBuffer()), 'eleves.xlsx');

    expect(report).toMatchObject({ imported: 1, errors: [] });
    expect((await pupils())[0]).toMatchObject({
      firstName: 'أمين',
      dateOfBirth: new Date('2018-09-15'),
    });
  });

  it('gives the numbers of the workbook, whose lines may be blank', async () => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Élèves');
    sheet.addRow(['Prénom', 'Nom', 'Date de naissance', 'Sexe', 'Classe', 'Email parent']);
    sheet.addRow([]);
    sheet.addRow([]);
    sheet.addRow(['Sami', 'Trabelsi', '15/09/2018', 'M', 'CP-Z', parent.user.email]);

    const report = await test(Buffer.from(await workbook.xlsx.writeBuffer()), 'eleves.xlsx');

    expect(report.errors.map(({ row }) => row)).toEqual([4]);
  });

  it('speaks the language of whoever sends the file', async () => {
    const file = csv([
      ['Lina', 'Ben Ali', '2018-09-15', 'F', 'CP-Z', parent.user.email],
      ['', 'Ben Ali', '2018-09-15', 'F', 'CP-A', parent.user.email],
    ]);

    const { body } = await send(file, 'eleves.csv', true, 'en').expect(200);
    const refused = await send(Buffer.from('Prénom;Nom\nLina;Ben Ali'), 'e.csv', true, 'es');

    expect(body.errors).toEqual([
      { row: 2, message: `classroom: “CP-Z” does not exist for the year ${THIS_YEAR}.` },
      { row: 3, message: 'firstName: to be filled in' },
    ]);
    expect(refused.body.message).toBe(
      'Faltan columnas en la primera línea del archivo: Fecha de nacimiento, Sexo, Clase, Correo del familiar.',
    );
  });

  it('names the missing columns instead of refusing every line', async () => {
    const { body } = await send(Buffer.from('Prénom;Nom\nLina;Ben Ali'), 'eleves.csv', true).expect(
      400,
    );

    expect(body.code).toBe('IMPORT_COLUMNS_MISSING');
    expect(body.message).toContain('Date de naissance');
    expect(body.message).toContain('Classe');
  });

  it('needs a file', async () => {
    const { body } = await harness.as(direction).post('/api/students/bulk-import').expect(400);

    expect(body.code).toBe('FILE_REQUIRED');
  });

  it('takes so many files a minute from one place, and no more', async () => {
    const file = csv([['Lina', 'Ben Ali', '2018-09-15', 'F', 'CP-A', parent.user.email]]);
    vi.stubEnv('NODE_ENV', 'production');
    const statuses: number[] = [];
    try {
      for (let sent = 0; sent <= FILES_A_MINUTE; sent += 1) {
        statuses.push((await send(file, 'eleves.csv', true)).status);
      }
    } finally {
      vi.stubEnv('NODE_ENV', 'test');
    }

    expect(statuses).toEqual([...Array<number>(FILES_A_MINUTE).fill(200), 429]);
  });

  it('keeps to its own school', async () => {
    const elsewhere = await harness.openSchool();
    await harness.addClass(elsewhere, { name: 'CE1-A' });
    const stranger = await harness.account(elsewhere, UserRole.PARENT);
    await harness.addPupil(elsewhere, null, {
      firstName: 'Lina',
      lastName: 'Ben Ali',
      dateOfBirth: new Date('2018-09-15'),
    });

    const report = await commit(
      csv([['Lina', 'Ben Ali', '2018-09-15', 'F', 'CP-A', stranger.user.email]]),
    );
    const refused = await test(
      csv([['Sami', 'Ben Ali', '2018-09-15', 'M', 'CE1-A', parent.user.email]]),
    );

    expect(report.imported).toBe(1);
    expect(report.rows[0]?.messages.join()).toMatch(/aucun compte parent/i);
    expect(refused.errors).toHaveLength(1);
    const links = await harness.prisma.parentStudent.count({
      where: { parentUserId: stranger.user.id },
    });
    expect(links).toBe(0);
  });

  it('is traced with ids only', async () => {
    await commit(csv([['Lina', 'Ben Ali', '2018-09-15', 'F', 'CP-A', parent.user.email]]));

    const [pupil] = await pupils();
    const [imported] = await harness.traces(school, 'student.bulk_imported');
    const [linked] = await harness.traces(school, 'parent_link.');
    expect(imported).toMatchObject({
      userId: direction.user.id,
      metadata: { rowCount: 1, studentIds: [pupil?.id] },
    });
    expect(linked?.metadata).toMatchObject({
      origin: 'student_imported',
      links: [{ parentUserId: parent.user.id, studentId: pupil?.id }],
    });
    expect(JSON.stringify([imported, linked])).not.toMatch(/Lina|Ben Ali|@/);
  });

  // ── Helpers ────────────────────────────────────────────────────────────────

  function csv(rows: string[][], { header = HEADER } = {}): Buffer {
    return Buffer.from([header, ...rows].map((cells) => cells.join(',')).join('\n'));
  }

  function send(file: Buffer, name: string, dryRun: boolean, locale = 'fr') {
    return harness
      .as(direction)
      .post(`/api/students/bulk-import?dryRun=${dryRun}&locale=${locale}`)
      .attach('file', file, name);
  }

  async function test(file: Buffer, name = 'eleves.csv'): Promise<Report> {
    return (await send(file, name, true).expect(200)).body as Report;
  }

  async function commit(file: Buffer, name = 'eleves.csv'): Promise<Report> {
    return (await send(file, name, false).expect(200)).body as Report;
  }

  function pupils(): Promise<Student[]> {
    return harness.prisma.student.findMany({
      where: { tenantId: school.id },
      orderBy: { firstName: 'asc' },
    });
  }

  function firstNames(children: { firstName: string }[]): string[] {
    return children.map((child) => child.firstName).sort();
  }
});
