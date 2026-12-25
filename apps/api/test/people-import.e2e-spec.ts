/**
 * Importing the teachers, staff or parents of a whole school from a file.
 *
 * Runs with the request transaction off, as in production: there, the import's
 * own transaction is the only one, with its own time limit.
 */
import { ConfigService } from '@nestjs/config';
import { UserRole, type Tenant } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { AccountsHarness, FIXTURE_PASSWORD } from './support/accounts-harness';

vi.hoisted(() => vi.stubEnv('RLS_SESSION_ENABLED', 'false'));

/** Cost used in production: about 200 ms per password. */
const REAL_BCRYPT_ROUNDS = 12;
const FAST_BCRYPT_ROUNDS = 4;
/** Hashed one after the other, these need more than the 5 s a transaction lasts by default. */
const MORE_THAN_A_TRANSACTION = 60;
const WHOLE_SCHOOL = 1_000;
const FILES_A_MINUTE = 20;
const PEOPLE_IN_A_DEMO_FILE = 20;
const PACE_MS = 200;
const TIMER_TOLERANCE_MS = 100;
const SLOW_TEST_MS = 60_000;
const SPREADSHEET_USER = 'people-import-spec';

interface Row {
  firstName: string;
  lastName: string;
  email: string;
}

interface Credentials extends Row {
  role: UserRole;
  tempPassword: string;
}

describe('Importing people (e2e)', () => {
  let harness: AccountsHarness;
  let school: Tenant;
  let adminToken: string;

  beforeAll(async () => {
    harness = await AccountsHarness.start('people-import');
  });

  afterAll(async () => {
    await harness.stop();
    vi.unstubAllEnvs();
  });

  beforeEach(async () => {
    useBcryptRounds(FAST_BCRYPT_ROUNDS);
    school = await harness.createSchool();
    const admin = await harness.createAccount(school.id, UserRole.SCHOOL_ADMIN);
    adminToken = (await harness.login(admin)).accessToken;
  });

  function useBcryptRounds(rounds: number): void {
    harness.moduleRef.get(ConfigService).set('bcryptRounds', rounds);
  }

  function rows(count: number): Row[] {
    return Array.from({ length: count }, (_, index) => ({
      firstName: 'Prénom',
      lastName: `Nom ${index}`,
      email: harness.email('person'),
    }));
  }

  function importFile(entity: string, people: Row[], { dryRun = false, locale = 'fr' } = {}) {
    const lines = people.map((row) => [row.firstName, row.lastName, row.email].join(','));
    return harness.http
      .post(`/api/imports/${entity}?dryRun=${dryRun}&locale=${locale}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .set('User-Agent', SPREADSHEET_USER)
      .attach('file', Buffer.from(['Prénom,Nom,Email', ...lines].join('\n')), `${entity}.csv`);
  }

  function countPeople(role: UserRole): Promise<number> {
    return harness.prisma.user.count({ where: { tenantId: school.id, role } });
  }

  it(
    'imports a list whose passwords take longer to hash than a transaction may last',
    async () => {
      useBcryptRounds(REAL_BCRYPT_ROUNDS);

      const res = await importFile('parents', rows(MORE_THAN_A_TRANSACTION)).expect(201);

      expect(res.body).toMatchObject({
        imported: MORE_THAN_A_TRANSACTION,
        errors: [],
        skipped: [],
      });
      expect(await countPeople(UserRole.PARENT)).toBe(MORE_THAN_A_TRANSACTION);
    },
    SLOW_TEST_MS,
  );

  it(
    'imports a whole school in one go',
    async () => {
      const res = await importFile('parents', rows(WHOLE_SCHOOL)).expect(201);

      const accounts: Credentials[] = res.body.accounts;
      expect(res.body.imported).toBe(WHOLE_SCHOOL);
      expect(await countPeople(UserRole.PARENT)).toBe(WHOLE_SCHOOL);
      expect(new Set(accounts.map((account) => account.tempPassword)).size).toBe(WHOLE_SCHOOL);
    },
    SLOW_TEST_MS,
  );

  it('lets the visitor of a demonstration school try with a few people only', async () => {
    school = await harness.createSchool({ slug: `demo-${harness.scope}` });
    const visitor = await harness.createAccount(school.id, UserRole.SCHOOL_ADMIN);
    adminToken = (await harness.login(visitor)).accessToken;

    await importFile('parents', rows(PEOPLE_IN_A_DEMO_FILE)).expect(201);
    const refused = await importFile('parents', rows(PEOPLE_IN_A_DEMO_FILE + 1)).expect(403);

    expect(refused.body.code).toBe('DEMO_SCHOOL_LIMIT');
    expect(await countPeople(UserRole.PARENT)).toBe(PEOPLE_IN_A_DEMO_FILE);
  });

  it('takes so many files a minute from one place, and no more', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const statuses: number[] = [];
    try {
      for (let file = 0; file <= FILES_A_MINUTE; file += 1) {
        statuses.push((await importFile('parents', rows(1), { dryRun: true })).status);
      }
    } finally {
      vi.stubEnv('NODE_ENV', 'test');
    }

    expect(statuses).toEqual([...Array<number>(FILES_A_MINUTE).fill(201), 429]);
  });

  it.each([
    { entity: 'parents', role: UserRole.PARENT },
    { entity: 'teachers', role: UserRole.TEACHER },
    { entity: 'staff', role: UserRole.STAFF },
  ])(
    'hands out, once, passwords that open the accounts of the $entity',
    async ({ entity, role }) => {
      const [first, second] = rows(2);
      const typed = { ...first!, email: first!.email.toUpperCase() };

      const res = await importFile(entity, [typed, second!]).expect(201);

      expect(res.body.accounts).toEqual([
        { ...first, role, tempPassword: expect.any(String) },
        { ...second, role, tempPassword: expect.any(String) },
      ]);
      for (const { email, tempPassword } of res.body.accounts as Credentials[]) {
        await harness.http
          .post('/api/auth/login')
          .send({ email, password: tempPassword })
          .expect(200);
      }
      const opened = await harness.prisma.user.findMany({ where: { tenantId: school.id, role } });
      const audit = await harness.prisma.auditLog.findFirstOrThrow({
        where: { tenantId: school.id, action: 'import.completed' },
      });
      expect(audit).toMatchObject({
        userAgent: SPREADSHEET_USER,
        ip: expect.any(String),
        metadata: { entity, imported: 2, accountIds: expect.any(Array) },
      });
      const { accountIds } = audit.metadata as { accountIds: string[] };
      expect([...accountIds].sort()).toEqual(opened.map(({ id }) => id).sort());
    },
  );

  it('mails everybody a link, at a pace two imports share', async () => {
    const [parents, teachers] = [rows(3), rows(3)];
    const everybody = [...parents, ...teachers];
    const start = Date.now();

    await Promise.all([
      importFile('parents', parents).then((res) => res),
      importFile('teachers', teachers).then((res) => res),
    ]);
    await harness.eventually(
      () => everybody.filter((person) => harness.mailsTo(person.email).length === 1).length,
      (mailed) => mailed === everybody.length,
    );

    const paced = (everybody.length - 1) * PACE_MS;
    expect(Date.now() - start).toBeGreaterThan(paced - TIMER_TOLERANCE_MS);
  });

  it('mails nothing to somebody removed before their turn', async () => {
    const people = rows(3);
    const res = await importFile('parents', people).expect(201);
    const last = (res.body.accounts as Credentials[])[2]!;
    await harness.prisma.user.updateMany({
      where: { tenantId: school.id, email: last.email },
      data: { deletedAt: new Date() },
    });

    await harness.eventually(
      () => harness.mailsTo(people[1]!.email).length,
      (count) => count > 0,
    );
    await new Promise((resolve) => setTimeout(resolve, 3 * PACE_MS));

    expect(harness.mailsTo(last.email)).toEqual([]);
  });

  describe('people the school already knows', () => {
    async function knownPeople() {
      const parent = await harness.createAccount(school.id, UserRole.PARENT);
      const former = await harness.createAccount(school.id, UserRole.TEACHER, {
        deletedAt: new Date(),
      });
      const [newcomer] = rows(1);
      const row = ({ email }: { email: string }): Row => ({ ...newcomer!, email });
      return {
        parent,
        newcomer: newcomer!,
        file: [row(parent), newcomer!, row(former), row(newcomer!)],
        skipped: [
          {
            row: 2,
            email: parent.email,
            reason: 'EMAIL_ALREADY_USED',
            accountId: parent.id,
            role: UserRole.PARENT,
          },
          {
            row: 4,
            email: former.email,
            reason: 'ACCOUNT_DEACTIVATED',
            accountId: former.id,
            role: UserRole.TEACHER,
          },
          { row: 5, email: newcomer!.email, reason: 'DUPLICATE_ROW' },
        ],
      };
    }

    it('are left as they are, and named in the result', async () => {
      const { parent, newcomer, file, skipped } = await knownPeople();

      const res = await importFile('parents', file).expect(201);

      expect(res.body).toMatchObject({ total: 4, valid: 4, imported: 1, skipped });
      expect(res.body.accounts).toEqual([expect.objectContaining({ email: newcomer.email })]);
      await harness.login(parent, FIXTURE_PASSWORD);
      expect(await countPeople(UserRole.PARENT)).toBe(2);
    });

    it('are announced by the trial run, which writes nothing', async () => {
      const { file, skipped } = await knownPeople();

      const res = await importFile('parents', file, { dryRun: true }).expect(201);

      expect(res.body).toMatchObject({ dryRun: true, imported: 0, skipped });
      expect(res.body.accounts).toBeUndefined();
      expect(await countPeople(UserRole.PARENT)).toBe(1);
    });

    it('are told apart in the words of whoever sends the file', async () => {
      const { file } = await knownPeople();
      const reasonsIn = async (locale: string) => {
        const res = await importFile('parents', file, { dryRun: true, locale }).expect(201);
        return (res.body.skipped as { email: string; message: string }[]).map(
          ({ email, message }) => message.replace(email, 'X'),
        );
      };

      expect(await reasonsIn('fr')).toEqual([
        'X a déjà un compte (parent).',
        "X a un compte fermé : rouvrez-le au lieu d'en créer un autre.",
        'X est déjà sur une autre ligne.',
      ]);
      expect(await reasonsIn('es')).toEqual([
        'X ya tiene una cuenta (familiar).',
        'X tiene una cuenta cerrada: vuelve a abrirla en lugar de crear otra.',
        'X ya está en otra línea.',
      ]);
    });

    it('are those of this school only', async () => {
      const other = await harness.createSchool();
      const stranger = await harness.createAccount(other.id, UserRole.PARENT);
      const [newcomer] = rows(1);

      const res = await importFile('parents', [{ ...newcomer!, email: stranger.email }]);

      expect(res.body).toMatchObject({ imported: 1, skipped: [] });
      const untouched = await harness.prisma.user.findUniqueOrThrow({ where: { id: stranger.id } });
      expect(untouched).toEqual(stranger);
    });
  });

  it('answers in plain words when the database refuses the file', async () => {
    const [row] = rows(1);

    for (const [entity, csv] of [
      ['parents', `Prénom,Nom,Email\nA\0,B,${row!.email}`],
      ['classes', 'Nom,Niveau,Année scolaire\nCP\0,CP,2026-2027'],
    ] as const) {
      const res = await harness.http
        .post(`/api/imports/${entity}?dryRun=false`)
        .set('Authorization', `Bearer ${adminToken}`)
        .attach('file', Buffer.from(csv), `${entity}.csv`)
        .expect(400);

      expect(res.body.code).toBe('IMPORT_FAILED');
      expect(res.body.message).toMatch(/rien n'a été enregistré/i);
    }
  });
});
