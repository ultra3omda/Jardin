/**
 * Pupil directory e2e: GET /students/directory, the light list behind every
 * picker and class roster, and GET /students, the paginated list, which finds
 * and orders names the same way.
 *
 * Covers:
 *  - the four school roles (direction, teacher, staff: whole school; parent: own children)
 *  - tenant isolation, including a class id that belongs to another school
 *  - class filter, and search that ignores accents, case and word order
 *  - former pupils (removed or graduated) are left out
 *  - no medical, address or parent data in the answer
 *  - every pupil in one answer, even above the per-query row cap of the tenant guard
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { createId } from '@paralleldrive/cuid2';
import {
  Locale,
  Prisma,
  RelationType,
  Sex,
  StudentStatus,
  TenantType,
  UserRole,
} from '@prisma/client';
import * as bcrypt from 'bcrypt';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/common/prisma/prisma.service';

const SLUG_PREFIX = 'student-directory-';
const EMAIL_DOMAIN = 'student-directory-test.fr';
const PASSWORD = 'DirectoryTest1234!';

/** More pupils than the 1000 rows the tenant guard lets one query return. */
const LARGE_SCHOOL_SIZE = 1200;

interface DirectoryEntry {
  id: string;
  firstName: string;
  lastName: string;
  classId: string | null;
  className: string | null;
  photoUrl: string | null;
}

interface DirectoryBody {
  items: DirectoryEntry[];
  total: number;
  truncated?: boolean;
}

describe('Pupil directory (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let schoolA: string;
  let schoolB: string;
  let classA1: string;
  let classB1: string;

  let directionA: string;
  let teacherA: string;
  let staffA: string;
  let parentA: string;
  let directionB: string;
  let directionLarge: string;
  let commercial: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    app.setGlobalPrefix('api', { exclude: ['health'] });
    // Listening for good, as in AccountsHarness: requests are sent here at the same moment.
    await app.listen(0, '127.0.0.1');
    prisma = moduleRef.get(PrismaService);

    await cleanup();

    schoolA = await seedSchool('a');
    schoolB = await seedSchool('b');
    const largeSchool = await seedSchool('large');

    directionA = await seedAccount(schoolA, UserRole.SCHOOL_ADMIN, 'direction-a');
    teacherA = await seedAccount(schoolA, UserRole.TEACHER, 'teacher-a');
    staffA = await seedAccount(schoolA, UserRole.STAFF, 'staff-a');
    parentA = await seedAccount(schoolA, UserRole.PARENT, 'parent-a');
    directionB = await seedAccount(schoolB, UserRole.SCHOOL_ADMIN, 'direction-b');
    directionLarge = await seedAccount(largeSchool, UserRole.SCHOOL_ADMIN, 'direction-large');
    commercial = await seedAccount(null, UserRole.COMMERCIAL, 'commercial');

    classA1 = await seedClass(schoolA, 'CP Jasmin');
    classB1 = await seedClass(schoolB, 'CP Jasmin');

    await prisma.student.createMany({
      data: [
        // Same family name written two ways: case must not split them.
        pupil(schoolA, 'Zied', 'ben ali', { classId: classA1, classroom: 'CP Jasmin' }),
        pupil(schoolA, 'Amine', 'Ben Ali', { classId: classA1, classroom: 'CP Jasmin' }),
        pupil(schoolA, 'Élyès', 'Émani', {
          parentEmail: `parent-a@${EMAIL_DOMAIN}`,
          classroom: 'GS-B',
          photoUrl: 'https://assets.example.test/elyes.jpg',
          // Sensitive on purpose: none of it may come out of the directory.
          medicalNotes: 'Allergie arachide',
          addressLine: '12 rue des Roses',
          city: 'Tunis',
        }),
        pupil(schoolA, 'Sami', 'Zouari'),
        pupil(schoolA, 'Removed', 'Pupil', { deletedAt: new Date() }),
        pupil(schoolA, 'Graduated', 'Pupil', { status: StudentStatus.ALUMNI }),
        pupil(schoolB, 'Carol', 'Foreign', { classId: classB1, classroom: 'CP Jasmin' }),
        // Same parent address registered in the other school.
        pupil(schoolB, 'Cousin', 'Foreign', { parentEmail: `parent-a@${EMAIL_DOMAIN}` }),
        ...Array.from({ length: LARGE_SCHOOL_SIZE }, (_, i) =>
          pupil(largeSchool, `Pupil${i}`, `Family${i % 50}`),
        ),
      ],
    });
    await linkParent(schoolA, 'parent-a', 'Élyès');
  });

  afterAll(async () => {
    await cleanup();
    await app.close();
  });

  it('refuses an anonymous caller (401) and an account outside the school roles (403)', async () => {
    await request(app.getHttpServer()).get('/api/students/directory').expect(401);
    await request(app.getHttpServer())
      .get('/api/students/directory')
      .set('Authorization', `Bearer ${commercial}`)
      .expect(403);
  });

  it.each([
    ['the direction', () => directionA],
    ['a teacher', () => teacherA],
    ['a staff member', () => staffA],
  ])('gives %s every current pupil of the school, by last then first name', async (_who, token) => {
    const body = await directory(token());
    expect(body.items.map((s) => `${s.lastName} ${s.firstName}`)).toEqual([
      'Ben Ali Amine',
      'ben ali Zied',
      'Émani Élyès',
      'Zouari Sami',
    ]);
    expect(body.total).toBe(4);
    expect(body.truncated).toBeUndefined();
  });

  it('gives a parent only their own children, in their own school', async () => {
    const body = await directory(parentA);
    expect(body.items.map((s) => s.firstName)).toEqual(['Élyès']);
    expect(body.total).toBe(1);
  });

  it('never crosses the school boundary, not even through the class filter', async () => {
    const seenByB = await directory(directionB);
    expect(seenByB.items.map((s) => s.firstName).sort()).toEqual(['Carol', 'Cousin']);

    const otherSchoolClass = await directory(directionA, { classId: classB1 });
    expect(otherSchoolClass).toEqual({ items: [], total: 0 });
  });

  it('keeps only the pupils of the requested class', async () => {
    const body = await directory(directionA, { classId: classA1 });
    expect(body.items.map((s) => s.firstName)).toEqual(['Amine', 'Zied']);
    expect(body.items.every((s) => s.classId === classA1 && s.className === 'CP Jasmin')).toBe(
      true,
    );
  });

  it('treats empty filters as no filter', async () => {
    const body = await directory(directionA, { classId: '', search: '  ' });
    expect(body.total).toBe(4);
  });

  it.each([
    ['without its accents', 'elyes'],
    ['in capitals', 'ÉMANI'],
    ['last name first', 'emani elyes'],
    ['first name first', 'Elyes EMANI'],
    ['from a fragment of each word', ' ely   man '],
  ])('finds a pupil whose name is typed %s', async (_how, search) => {
    const body = await directory(directionA, { search });
    expect(body.items.map((s) => s.firstName)).toEqual(['Élyès']);
    expect(body.total).toBe(1);
  });

  it('needs every typed word to match', async () => {
    expect((await directory(directionA, { search: 'elyes zouari' })).items).toEqual([]);
  });

  describe('the paginated list', () => {
    it.each(['elyes', 'ÉMANI', 'emani elyes', ' ely   man '])(
      'finds a pupil whose name is typed "%s"',
      async (search) => {
        expect(await listed(directionA, { search })).toEqual({ names: ['Émani Élyès'], total: 1 });
      },
    );

    it.each(['_', '%', 'elyes zouari'])('finds nobody for "%s"', async (search) => {
      expect(await listed(directionA, { search })).toEqual({ names: [], total: 0 });
    });

    it('is in the order of a French dictionary, one page after the other', async () => {
      const pageOfOne = (page: number) => listed(directionA, { page: `${page}`, pageSize: '1' });
      const pages = await Promise.all([1, 2, 3, 4, 5].map(pageOfOne));

      expect(pages.map(({ total }) => total)).toEqual([4, 4, 4, 4, 4]);
      expect(pages.flatMap(({ names }) => names)).toEqual([
        'Ben Ali Amine',
        'ben ali Zied',
        'Émani Élyès',
        'Zouari Sami',
      ]);
    });

    it('gives each of many namesakes once', async () => {
      const pageOfHundred = (page: number) =>
        listed(directionLarge, { page: `${page}`, pageSize: '100' });
      const pages = await Promise.all(Array.from({ length: 12 }, (_, i) => pageOfHundred(i + 1)));

      expect(new Set(pages.flatMap(({ names }) => names)).size).toBe(LARGE_SCHOOL_SIZE);
    });

    it('stays inside the school and the children of a parent', async () => {
      expect(await listed(directionB, { search: 'elyes' })).toEqual({ names: [], total: 0 });
      expect((await listed(parentA, {})).names).toEqual(['Émani Élyès']);
      expect((await listed(parentA, { search: 'zouari' })).total).toBe(0);
    });
  });

  it('combines the class filter and the search', async () => {
    const body = await directory(directionA, { classId: classA1, search: 'zied' });
    expect(body.items.map((s) => s.lastName)).toEqual(['ben ali']);
  });

  it('holds no medical, address or parent data', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/students/directory')
      .set('Authorization', `Bearer ${directionA}`)
      .expect(200);

    for (const item of res.body.items as DirectoryEntry[]) {
      expect(Object.keys(item).sort()).toEqual([
        'classId',
        'className',
        'firstName',
        'id',
        'lastName',
        'photoUrl',
      ]);
    }
    expect(res.text).not.toMatch(/arachide|Roses|Tunis|@student-directory-test/i);
  });

  it('names the class of a pupil who is not attached to one yet, and gives the photo', async () => {
    const [elyes] = (await directory(directionA, { search: 'elyes' })).items;
    expect(elyes).toMatchObject({
      classId: null,
      className: 'GS-B',
      photoUrl: 'https://assets.example.test/elyes.jpg',
    });
  });

  it('returns a large school in one answer, each pupil once', async () => {
    const body = await directory(directionLarge);
    expect(body.items).toHaveLength(LARGE_SCHOOL_SIZE);
    expect(new Set(body.items.map((s) => s.id)).size).toBe(LARGE_SCHOOL_SIZE);
    expect(body.total).toBe(LARGE_SCHOOL_SIZE);
    expect(body.truncated).toBeUndefined();
  });

  it('rejects a query parameter it does not know (400)', async () => {
    await request(app.getHttpServer())
      .get('/api/students/directory?pageSize=500')
      .set('Authorization', `Bearer ${directionA}`)
      .expect(400);
  });

  it.each(['pageSize=500', 'pageSize=200', 'limit=200'])(
    'leaves the paginated list as strict as before (?%s is refused)',
    async (query) => {
      await request(app.getHttpServer())
        .get(`/api/students?${query}`)
        .set('Authorization', `Bearer ${directionA}`)
        .expect(400);
    },
  );

  // ==========================================================================
  // Helpers
  // ==========================================================================

  async function directory(
    token: string,
    query: Record<string, string> = {},
  ): Promise<DirectoryBody> {
    const res = await request(app.getHttpServer())
      .get('/api/students/directory')
      .query(query)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    return res.body as DirectoryBody;
  }

  /** The names of one page of the paginated list, and how many it has in all. */
  async function listed(
    token: string,
    query: Record<string, string>,
  ): Promise<{ names: string[]; total: number }> {
    const { body } = await request(app.getHttpServer())
      .get('/api/students')
      .query(query)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    const items = body.items as Array<{ firstName: string; lastName: string }>;
    return { names: items.map((s) => `${s.lastName} ${s.firstName}`), total: body.total };
  }

  async function seedSchool(name: string): Promise<string> {
    const school = await prisma.tenant.create({
      data: {
        id: createId(),
        name: `Directory ${name}`,
        slug: `${SLUG_PREFIX}${name}`,
        type: TenantType.PRIMARY_SCHOOL,
        locale: Locale.fr,
      },
    });
    return school.id;
  }

  async function seedClass(tenantId: string, name: string): Promise<string> {
    const created = await prisma.class.create({
      data: { id: createId(), tenantId, name, level: 'CP', schoolYear: '2026-2027' },
    });
    return created.id;
  }

  /** Creates the account and returns its access token. */
  async function seedAccount(
    tenantId: string | null,
    role: UserRole,
    name: string,
  ): Promise<string> {
    const email = `${name}@${EMAIL_DOMAIN}`;
    await prisma.user.create({
      data: {
        id: createId(),
        tenantId,
        email,
        passwordHash: await bcrypt.hash(PASSWORD, 4),
        firstName: name,
        lastName: 'E2E',
        role,
        emailVerifiedAt: new Date(),
      },
    });
    const login = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ email, password: PASSWORD })
      .expect(200);
    return login.body.accessToken as string;
  }

  async function linkParent(tenantId: string, name: string, childName: string): Promise<void> {
    const [parent, child] = await Promise.all([
      prisma.user.findFirstOrThrow({ where: { tenantId, email: `${name}@${EMAIL_DOMAIN}` } }),
      prisma.student.findFirstOrThrow({ where: { tenantId, firstName: childName } }),
    ]);
    await prisma.parentStudent.create({
      data: {
        id: createId(),
        tenantId,
        parentUserId: parent.id,
        studentId: child.id,
        relationType: RelationType.MOTHER,
      },
    });
  }

  function pupil(
    tenantId: string,
    firstName: string,
    lastName: string,
    extra: Partial<Prisma.StudentCreateManyInput> = {},
  ): Prisma.StudentCreateManyInput {
    return {
      id: createId(),
      tenantId,
      firstName,
      lastName,
      dateOfBirth: new Date('2018-09-15'),
      sex: Sex.F,
      classroom: 'CP-A',
      parentEmail: `somebody-else@${EMAIL_DOMAIN}`,
      ...extra,
    };
  }

  async function cleanup(): Promise<void> {
    const inTestSchools = { tenant: { slug: { startsWith: SLUG_PREFIX } } };
    const byTestAccounts = { user: { email: { endsWith: `@${EMAIL_DOMAIN}` } } };
    await prisma.auditLog.deleteMany({ where: { OR: [inTestSchools, byTestAccounts] } });
    await prisma.refreshToken.deleteMany({ where: byTestAccounts });
    await prisma.student.deleteMany({ where: inTestSchools });
    await prisma.class.deleteMany({ where: inTestSchools });
    await prisma.user.deleteMany({ where: { email: { endsWith: `@${EMAIL_DOMAIN}` } } });
    await prisma.tenant.deleteMany({ where: { slug: { startsWith: SLUG_PREFIX } } });
  }
});
