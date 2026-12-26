/**
 * Integration — the activity journal of a school: who did what, for its director only.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { createId } from '@paralleldrive/cuid2';
import { type Prisma, type Tenant, UserRole } from '@prisma/client';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { type Account, SchoolHarness } from './support/school-harness';

const JOURNAL = '/api/audit';

describe('Activity journal of a school (e2e)', () => {
  let harness: SchoolHarness;
  let school: Tenant;
  let director: Account;

  beforeAll(async () => {
    harness = await SchoolHarness.start('activity');
  });
  beforeEach(async () => {
    school = await harness.openSchool();
    director = await harness.account(school, UserRole.SCHOOL_ADMIN, {
      firstName: 'Amel',
      lastName: 'Trabelsi',
    });
  });
  afterAll(() => harness.stop());

  const read = (query: Record<string, string | number> = {}, reader = director) =>
    harness.as(reader).get(JOURNAL).query(query);

  const actionsOf = ({ body }: { body: { items: { action: string }[] } }) =>
    body.items.map(({ action }) => action);

  const write = (data: Partial<Prisma.AuditLogUncheckedCreateInput> = {}) =>
    harness.prisma.auditLog.create({
      data: {
        id: createId(),
        tenantId: school.id,
        userId: director.user.id,
        action: 'student.updated',
        resource: 'student',
        ...data,
      },
    });

  it('tells who archived a pupil, which one, and from where', async () => {
    const pupil = await harness.addPupil(school, null, { firstName: 'Lina', lastName: 'Ayari' });
    await harness.as(director).delete(`/api/students/${pupil.id}`).expect(204);

    const { body } = await read({ action: 'student.deleted' }).expect(200);

    expect(body).toMatchObject({ total: 1, page: 1, pageSize: 25 });
    expect(body.items[0]).toMatchObject({
      action: 'student.deleted',
      resource: 'student',
      actor: { id: director.user.id, name: 'Amel Trabelsi', role: 'SCHOOL_ADMIN' },
      details: { studentId: pupil.id },
      ip: expect.any(String),
      createdAt: expect.any(String),
    });
    expect(body.names[pupil.id]).toBe('Lina Ayari');
  });

  it('shows a director nothing of another school', async () => {
    const elsewhere = await harness.openSchool();
    const other = await harness.account(elsewhere, UserRole.SCHOOL_ADMIN);
    const pupil = await harness.addPupil(school, null);
    await write({ metadata: { studentId: pupil.id } });
    await write({
      tenantId: elsewhere.id,
      userId: other.user.id,
      metadata: { studentId: pupil.id },
    });

    const answer = await read({}, other).expect(200);

    expect(actionsOf(answer)).toEqual(['student.updated', 'auth.login.success']);
    expect(answer.body.names).toEqual({});
    await read({ tenantId: school.id }, other).expect(400);
    expect((await read({ personId: director.user.id }, other)).body.items).toEqual([]);
    const { body: people } = await harness.as(other).get(`${JOURNAL}/people`).expect(200);
    expect(people.map(({ id }: { id: string }) => id)).toEqual([other.user.id]);
  });

  it.each([UserRole.TEACHER, UserRole.STAFF, UserRole.PARENT])(
    'is closed to a %s',
    async (role) => {
      const reader = await harness.account(school, role);

      await read({}, reader).expect(403);
      await harness.as(reader).get(`${JOURNAL}/people`).expect(403);
    },
  );

  it('keeps the address of the parents to itself', async () => {
    const [parent, teacher] = [
      await harness.account(school, UserRole.PARENT),
      await harness.account(school, UserRole.TEACHER),
    ];

    const { body } = await read({ action: 'auth.login.' }).expect(200);

    const ipOf = ({ user }: Account) =>
      body.items.find(({ actor }: { actor: { id: string } }) => actor.id === user.id).ip;
    expect(ipOf(parent)).toBeNull();
    expect(ipOf(teacher)).toEqual(expect.any(String));
  });

  it('does not say that a parent has a child in another school', async () => {
    const email = harness.accounts.email('parent');
    await write({
      action: 'auth.login.failed',
      resource: 'auth',
      metadata: { email, reason: 'bad-password', accounts: 2 },
    });

    const { body } = await read({ action: 'auth.login.failed' }).expect(200);

    expect(body.items).toHaveLength(1);
    expect(body.items[0].details).toEqual({ email, reason: 'bad-password' });
  });

  it('finds what a person did, on some days, of one kind', async () => {
    const teacher = await harness.account(school, UserRole.TEACHER);
    const at = (iso: string, action: string, userId = teacher.user.id) =>
      write({ action, userId, createdAt: new Date(iso) });
    await at('2026-03-01T22:59:59Z', 'grade.created'); // The 1st, just before midnight.
    await at('2026-03-01T23:00:00Z', 'grade.updated'); // The 2nd has begun at the school.
    await at('2026-03-02T10:00:00Z', 'grade.deleted', director.user.id);
    await at('2026-03-02T11:00:00Z', 'homework.updated');
    await at('2026-03-02T22:59:59Z', 'grade.deleted');
    await at('2026-03-02T23:00:00Z', 'grade.created');
    await harness.prisma.tenant.update({
      where: { id: school.id },
      data: { timezone: 'Africa/Tunis' },
    });

    const that = { personId: teacher.user.id, from: '2026-03-02', to: '2026-03-02' };

    expect(actionsOf(await read({ ...that, action: 'grade.' }))).toEqual([
      'grade.deleted',
      'grade.updated',
    ]);
    expect(actionsOf(await read({ ...that, action: 'grade.updated' }))).toEqual(['grade.updated']);
    const first = await read({ ...that, pageSize: 2 });
    const second = await read({ ...that, pageSize: 2, page: 2 });
    expect(first.body.total).toBe(3);
    expect([...actionsOf(first), ...actionsOf(second)]).toEqual([
      'grade.deleted',
      'homework.updated',
      'grade.updated',
    ]);
  });

  it.each<Record<string, string | number>>([
    { from: '02/03/2026' },
    { to: '2026-13-01' },
    { page: 0 },
    { pageSize: 101 },
    { action: "grade.'" },
  ])('refuses the question %j', async (query) => {
    await read(query).expect(400);
  });

  it('leaves out the sessions that renew themselves', async () => {
    const { refreshToken } = await harness.accounts.login(director.user);
    await harness.accounts.refresh(refreshToken).expect(200);
    await write({ action: 'auth.refresh.grace_window', resource: 'auth' });

    expect(new Set(actionsOf(await read()))).toEqual(new Set(['auth.login.success']));
  });

  it('shortens the long lists, and says how long they were', async () => {
    const pupil = await harness.addPupil(school, null, { firstName: 'Sami', lastName: 'Gharbi' });
    const studentIds = [pupil.id, ...Array.from({ length: 499 }, () => createId())];
    await write({ action: 'student.bulk_imported', metadata: { rowCount: 500, studentIds } });

    const { body } = await read({ action: 'student.bulk_imported' }).expect(200);

    const [entry] = body.items;
    expect(entry.details.rowCount).toBe(500);
    expect(entry.details.studentIds).toHaveLength(30);
    expect(entry.listLengths).toEqual({ studentIds: 500 });
    expect(body.names).toEqual({ [pupil.id]: 'Sami Gharbi' });
  });

  it('names the people, classes, subjects and terms it is about, archived ones included', async () => {
    const parent = await harness.account(school, UserRole.PARENT, {
      firstName: 'Nour',
      lastName: 'Ayari',
    });
    const cpA = await harness.addClass(school, { name: 'CP-A', deletedAt: new Date() });
    const maths = await harness.prisma.subject.create({
      data: { id: createId(), tenantId: school.id, name: 'Mathématiques' },
    });
    await write({
      action: 'evaluation.updated',
      metadata: {
        parentUserId: parent.user.id,
        values: { classId: { from: null, to: cpA.id } },
        links: [{ subjectId: maths.id }],
      },
    });

    const { body } = await read({ action: 'evaluation.' }).expect(200);

    expect(body.names).toEqual({
      [parent.user.id]: 'Nour Ayari',
      [cpA.id]: 'CP-A',
      [maths.id]: 'Mathématiques',
    });
  });

  it('says that Klasso did it when nobody of the school was signed in', async () => {
    const support = await harness.accounts.createAccount(null, UserRole.SUPER_ADMIN);
    await write({ action: 'ops.tenant_admin.password_set', userId: null });
    await write({ action: 'ops.tenant_admin.password_set', userId: support.id, ip: '192.0.2.7' });

    const { body } = await read({ action: 'ops.' }).expect(200);

    expect(body.items).toHaveLength(2);
    for (const { actor, ip } of body.items)
      expect({ actor, ip }).toEqual({ actor: null, ip: null });
  });

  it('lists those who did something, to choose from', async () => {
    const teacher = await harness.account(school, UserRole.TEACHER, {
      firstName: 'Karim',
      lastName: 'Ben Amor',
    });
    await harness.accounts.createAccount(school.id, UserRole.PARENT);

    const { body } = await harness.as(director).get(`${JOURNAL}/people`).expect(200);

    expect(body).toEqual([
      { id: teacher.user.id, name: 'Karim Ben Amor', role: 'TEACHER' },
      { id: director.user.id, name: 'Amel Trabelsi', role: 'SCHOOL_ADMIN' },
    ]);
  });
});
