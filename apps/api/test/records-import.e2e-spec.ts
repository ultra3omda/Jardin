/**
 * The classes, subjects, terms and bus lines of a school read from a file, and
 * its pupils. An import adds what is missing: it says what it leaves as it is,
 * and brings back what had been removed.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { type Tenant, TenantType, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { AuditTrailService } from '../src/common/audit/audit-trail.service';
import { type Account, SchoolHarness } from './support/school-harness';

const YEAR = '2026-2027';
const BROWSER = 'records-import-spec';

describe('Importing the records of a school (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let director: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('records-import');
  });

  afterAll(async () => {
    await harness.stop();
  });

  beforeEach(async () => {
    school = await harness.openSchool();
    director = await harness.account(school, UserRole.SCHOOL_ADMIN);
  });

  const send = async (entity: string, dryRun: boolean, lines: string[], locale = '') => {
    const { status, body } = await harness
      .as(director)
      .post(`/api/imports/${entity}?dryRun=${dryRun}&locale=${locale}`)
      .set('User-Agent', BROWSER)
      .attach('file', Buffer.from(lines.join('\n')), 'liste.csv');
    expect(status, JSON.stringify(body)).toBe(201);
    return body;
  };
  const tryFile = (entity: string, ...lines: string[]) => send(entity, true, lines);
  const importFile = (entity: string, ...lines: string[]) => send(entity, false, lines);

  it.each(['classes', 'subjects', 'grade-periods', 'bus-routes', 'parents', 'teachers', 'staff'])(
    'takes its own template of %s as it is',
    async (entity) => {
      const { text } = await harness
        .as(director)
        .get(`/api/imports/${entity}/template?format=csv`)
        .expect(200);

      expect(await tryFile(entity, text)).toMatchObject({
        total: 1,
        toImport: 1,
        imported: 0,
        errors: [],
        ignoredColumns: [],
      });
    },
  );

  it.each(['en', 'ar', 'es'])('takes back the models it hands over in %s', async (locale) => {
    const { body: lists } = await harness
      .as(director)
      .get(`/api/imports/entities?locale=${locale}`)
      .expect(200);
    const readAlone = ['classes', 'subjects', 'grade-periods', 'bus-routes'];

    for (const { id, label } of lists as { id: string; label: string }[]) {
      expect(label).not.toMatch(/Élèves|Enseignants|Matières|Cantine|Lignes/);
      if (!readAlone.includes(id)) continue;
      const { text } = await harness
        .as(director)
        .get(`/api/imports/${id}/template?format=csv&locale=${locale}`)
        .expect(200);
      expect(await send(id, true, [text], locale), id).toMatchObject({
        total: 1,
        toImport: 1,
        errors: [],
        ignoredColumns: [],
      });
    }
  });

  it('speaks to people in the language of their page, whatever the one of their file', async () => {
    const file = ['Nom;Année scolaire;Début;Fin', `;${YEAR};15/09/2026;demain`];

    const { errors } = await send('grade-periods', true, file, 'ar');
    const refused = await harness
      .as(director)
      .post('/api/imports/classes?dryRun=true&locale=es')
      .attach('file', Buffer.from('Classe;Niveau\nCP-A;CP'), 'classes.csv')
      .expect(400);
    const without = await harness.as(director).post('/api/imports/classes?locale=en').expect(400);

    expect(errors).toEqual([
      {
        row: 2,
        message: 'Nom: خانة يجب ملؤها؛ Fin: «demain» ليس تاريخًا (15/09/2026 أو \u200e2026-09-15)',
      },
    ]);
    expect(refused.body).toMatchObject({
      code: 'IMPORT_COLUMNS_MISSING',
      message: 'Faltan columnas en la primera línea del archivo: Nombre, Curso escolar.',
    });
    expect(without.body).toMatchObject({
      code: 'FILE_REQUIRED',
      message: 'Choose a file to import.',
    });
  });

  it('uses the words of a kindergarten', async () => {
    const nursery = await harness.openSchool({ type: TenantType.KINDERGARTEN });
    const owner = await harness.account(nursery, UserRole.SCHOOL_ADMIN);

    const { body } = await harness.as(owner).get('/api/imports/entities').expect(200);

    const labels = (body as { label: string }[]).map(({ label }) => label);
    expect(labels).toEqual(expect.arrayContaining(['Enfants', 'Groupes', 'Animateurs']));
  });

  it('says every problem of every line in words, with the numbers of the spreadsheet', async () => {
    const file = [
      'Nom;Année scolaire;Début;Fin;Remarque',
      `T1;${YEAR};15/09/2026;20/12/2026;`,
      '',
      `;${YEAR};31/02/2026;20/03/2027;`,
      `T3;${YEAR};30/06/2027;01/04/2027;`,
    ];

    for (const dryRun of [true, false]) {
      expect(await send('grade-periods', dryRun, file)).toMatchObject({
        total: 3,
        valid: 1,
        imported: 0,
        ignoredColumns: ['Remarque'],
        errors: [
          { row: 4, message: expect.stringMatching(/^Nom : à remplir ; Début : « 31\/02\/2026 »/) },
          { row: 5, message: 'Fin : doit venir après le début' },
        ],
      });
    }
    expect(await harness.prisma.gradePeriod.count({ where: { tenantId: school.id } })).toBe(0);
  });

  it('refuses a file without the columns it needs, and names them', async () => {
    const { body } = await harness
      .as(director)
      .post('/api/imports/classes?dryRun=true')
      .attach('file', Buffer.from('Classe;Niveau\nCP-A;CP'), 'classes.csv')
      .expect(400);

    expect(body).toMatchObject({
      code: 'IMPORT_COLUMNS_MISSING',
      message: expect.stringContaining('Nom, Année scolaire'),
    });
  });

  describe('of classes', () => {
    const HEADER = 'Nom;Niveau;Année scolaire';

    it('knows a class however its name is typed, and leaves it as it is', async () => {
      await harness.addClass(school, { name: 'CP-A', level: 'CP', schoolYear: YEAR });
      const file = [HEADER, ` cp a ;CP;${YEAR}`, `CP A;CE1;${YEAR}`, `CP-B;CP;${YEAR}`];

      const report = await importFile('classes', ...file);

      expect(report).toMatchObject({ valid: 3, toImport: 1, imported: 1, errors: [] });
      expect(report.notices).toEqual([{ row: 3, message: expect.stringContaining('ligne 2') }]);
      const { items } = (await harness.as(director).get(`/api/classes?schoolYear=${YEAR}`)).body;
      expect(
        items.map(({ name, level }: { name: string; level: string }) => [name, level]),
      ).toEqual([
        ['CP-A', 'CP'],
        ['CP-B', 'CP'],
      ]);
    });

    it('says that a class keeps its level', async () => {
      await harness.addClass(school, { name: 'CP-A', level: 'CP', schoolYear: YEAR });

      expect(await tryFile('classes', HEADER, `CP-A;CE1;${YEAR}`)).toMatchObject({
        toImport: 0,
        notices: [{ row: 2, message: expect.stringContaining('« CP »') }],
      });
    });

    it('gives the name of a removed class to a new one', async () => {
      // Deleted before deletion renamed: the unique key still holds the name.
      const removed = await harness.addClass(school, {
        name: 'CP-A',
        schoolYear: YEAR,
        deletedAt: new Date(),
      });

      expect(await importFile('classes', HEADER, `CP-A;CP;${YEAR}`)).toMatchObject({ imported: 1 });

      const live = await harness.prisma.class.findMany({
        where: { tenantId: school.id, name: 'CP-A' },
      });
      expect(live).toMatchObject([{ deletedAt: null }]);
      expect(live[0]?.id).not.toBe(removed.id);
    });
  });

  describe('of subjects', () => {
    const HEADER = 'Nom;Code;Coefficient;Niveaux';
    const subjects = async () =>
      (await harness.as(director).get('/api/subjects').expect(200)).body.items;

    it('brings an archived subject back, and keeps what the file does not say', async () => {
      const { body: old } = await harness
        .as(director)
        .post('/api/subjects')
        .send({ name: 'Arabe', code: 'AR', coefficient: 3 })
        .expect(201);
      await harness.as(director).patch(`/api/subjects/${old.id}`).send({ archived: true });
      expect(await subjects()).toEqual([]);
      const file = [HEADER, 'arabe;;4;'];

      expect(await tryFile('subjects', ...file)).toMatchObject({
        toImport: 1,
        notices: [{ row: 2, message: expect.stringContaining('archivée') }],
      });
      expect(await subjects()).toEqual([]);
      expect(await importFile('subjects', ...file)).toMatchObject({ imported: 1 });

      expect(await subjects()).toMatchObject([
        { id: old.id, name: 'Arabe', code: 'AR', coefficient: 4, archivedAt: null },
      ]);
    });

    it('does not change the settings of a subject in use, and says so', async () => {
      await importFile('subjects', HEADER, 'Mathématiques;MATH;4;CP;');

      expect(
        await importFile('subjects', 'Nom;Coefficient', 'Mathematiques;2', 'Dessin;1,5'),
      ).toMatchObject({
        toImport: 1,
        imported: 1,
        notices: [{ row: 2, message: expect.stringContaining('« Mathématiques »') }],
      });
      expect(await subjects()).toMatchObject([
        { name: 'Dessin', coefficient: 1.5, levels: [] },
        { name: 'Mathématiques', coefficient: 4 },
      ]);
    });

    it('tells the levels apart whatever the comma, French or Arabic', async () => {
      await importFile(
        'subjects',
        HEADER,
        'Dessin;;1;CP, CE1',
        'رياضيات;;4;السنة الأولى، السنة الثانية',
      );

      expect(await subjects()).toMatchObject([
        { name: 'Dessin', levels: ['CP', 'CE1'] },
        { name: 'رياضيات', levels: ['السنة الأولى', 'السنة الثانية'] },
      ]);
    });
  });

  it('adds terms and bus lines once', async () => {
    const terms = ['Nom;Année scolaire;Début;Fin', `T1;${YEAR};15/09/2026;2026-12-20`];
    const lines = ['Nom;Départ;Retour;Capacité', 'Ligne A - Nord;7h30;16:45:00;30'];

    expect(await importFile('grade-periods', ...terms)).toMatchObject({ imported: 1 });
    expect(await importFile('grade-periods', ...terms)).toMatchObject({ imported: 0, notices: [] });
    expect(await importFile('bus-routes', ...lines)).toMatchObject({ imported: 1 });
    expect(await importFile('bus-routes', ...lines)).toMatchObject({ imported: 0, notices: [] });

    const where = { where: { tenantId: school.id } };
    expect(await harness.prisma.gradePeriod.findMany(where)).toMatchObject([
      { startDate: new Date('2026-09-15'), endDate: new Date('2026-12-20'), isClosed: false },
    ]);
    expect(await harness.prisma.busRoute.findMany(where)).toMatchObject([
      { departureTime: '07:30', returnTime: '16:45', capacity: 30, driverName: null },
    ]);
  });

  it('enrols pupils by the rules of their own import', async () => {
    const parent = await harness.account(school, UserRole.PARENT);
    const schoolClass = await harness.addClass(school);
    const file = [
      'Prénom;Nom;Date de naissance;Sexe;Classe;Email parent;Lien parent',
      `Lina;Ben Ali;15/09/2019;Fille;cp a;${parent.user.email};Mère`,
      'Adam;Trabelsi;2019-01-02;M;CP-A;nobody@example.test;',
    ];

    expect(await tryFile('students', ...file)).toMatchObject({ total: 2, toImport: 2, errors: [] });
    expect(await importFile('students', ...file)).toMatchObject({ imported: 2 });
    expect(await importFile('students', ...file)).toMatchObject({
      imported: 0,
      notices: [
        { row: 2, message: expect.stringContaining('Déjà inscrit') },
        { row: 3, message: expect.stringContaining('Déjà inscrit') },
      ],
    });

    const { items } = (await harness.as(parent).get('/api/students').expect(200)).body;
    expect(items).toMatchObject([{ firstName: 'Lina', classId: schoolClass.id }]);
    expect(await harness.traces(school, 'student.bulk_imported')).toHaveLength(1);
    expect(await harness.traces(school, 'import.')).toEqual([]);
  });

  it('keeps what was imported, by whom and from where, with the records themselves', async () => {
    await importFile('classes', 'Nom;Niveau;Année scolaire', `CP-A;CP;${YEAR}`);
    // Nothing is written the second time, so there is nothing to keep.
    await importFile('classes', 'Nom;Niveau;Année scolaire', `CP-A;CP;${YEAR}`);

    const created = await harness.prisma.class.findFirstOrThrow({ where: { tenantId: school.id } });
    expect(await harness.traces(school, 'import.')).toMatchObject([
      {
        action: 'import.completed',
        resource: 'import:classes',
        userId: director.user.id,
        userAgent: BROWSER,
        ip: expect.any(String),
        metadata: { entity: 'classes', imported: 1, records: [{ id: created.id }] },
      },
    ]);
  });

  it('writes nothing when its trace cannot be kept', async () => {
    const audit = harness.accounts.moduleRef.get(AuditTrailService);
    vi.spyOn(audit, 'record').mockRejectedValueOnce(new Error('the disk is full'));

    await harness
      .as(director)
      .post('/api/imports/classes?dryRun=false')
      .attach('file', Buffer.from(`Nom;Niveau;Année scolaire\nCP-A;CP;${YEAR}`), 'classes.csv')
      .expect(500);

    expect(await harness.prisma.class.count({ where: { tenantId: school.id } })).toBe(0);
  });
});
