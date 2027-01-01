/**
 * The audit log as the platform reads it: everything done to a school whoever did it,
 * without the visitors of the public demonstrations nor its own consultations.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, JWT_*_SECRET, migrations).
 */
import { createId } from '@paralleldrive/cuid2';
import { TenantType, UserRole, type Prisma, type Tenant, type User } from '@prisma/client';
import type request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { AccountsHarness } from './support/accounts-harness';

const VIEWED = 'admin.audit.viewed';

interface Entry {
  id: string;
  action: string;
  tenantName: string | null;
  isDemo: boolean;
  userEmail: string | null;
  metadata: Record<string, unknown>;
  listLengths: Record<string, number>;
}

describe('The audit log of the platform (e2e)', () => {
  let api: AccountsHarness;
  let platform: User;
  let token: string;
  let school: Tenant;
  let demo: Tenant;
  let director: User;

  beforeAll(async () => {
    api = await AccountsHarness.start('platform-audit');
    platform = await api.createAccount(null, UserRole.SUPER_ADMIN);
    token = (await api.login(platform)).accessToken;
    school = await api.createSchool({ name: 'École des Oliviers' });
    demo = await api.createSchool({ name: 'École démo', slug: `demo-${api.scope}` });
    director = await api.createAccount(school.id, UserRole.SCHOOL_ADMIN, {
      firstName: 'Rim',
      lastName: 'Gharbi',
    });
  });

  afterAll(() => api.stop());

  const ask = (query: object, who = token): request.Test =>
    api.http.get('/api/admin/audit').query(query).auth(who, { type: 'bearer' });

  async function entries(query: object): Promise<Entry[]> {
    const { body } = await ask(query).expect(200);
    return body.items;
  }

  const actionsOf = async (query: object): Promise<string[]> =>
    (await entries(query)).map(({ action }) => action);

  const write = (data: Partial<Prisma.AuditLogUncheckedCreateInput>) =>
    api.prisma.auditLog.create({
      data: { id: createId(), action: 'student.deleted', resource: 'student', ...data },
    });

  const newSchool = (name: string) => ({
    name,
    slug: `${api.scope}-${createId().slice(0, 8)}`,
    type: TenantType.PRIMARY_SCHOOL,
    adminEmail: api.email('directrice'),
    adminFirstName: 'Lina',
    adminLastName: 'Ben Ali',
  });

  it('finds what the platform did to a school, under its name', async () => {
    const { body } = await api.http
      .post('/api/admin/tenants')
      .auth(token, { type: 'bearer' })
      .send(newSchool('École des Pins'))
      .expect(201);

    const found = await entries({ tenantId: body.tenant.id });

    expect(found).toContainEqual(
      expect.objectContaining({ action: 'admin.tenant.created', tenantName: 'École des Pins' }),
    );
  });

  it('finds what a sales agent did to a school', async () => {
    const agent = await api.createAccount(null, UserRole.COMMERCIAL);
    const { accessToken } = await api.login(agent);
    const { body } = await api.http
      .post('/api/commercial/organizations')
      .auth(accessToken, { type: 'bearer' })
      .send(newSchool('École signée'))
      .expect(201);

    const found = await entries({ tenantId: body.organization.id });

    expect(found).toContainEqual(
      expect.objectContaining({
        action: 'commercial.organization.created',
        userEmail: agent.email,
        tenantName: 'École signée',
      }),
    );
  });

  it('leaves the public demonstrations out, unless they are asked for', async () => {
    await write({ tenantId: demo.id, action: 'demo.login', userId: director.id });
    await write({ tenantId: school.id, userId: director.id });
    const actor = director.email;

    expect(await actionsOf({ actor })).toEqual(['student.deleted']);
    expect(await entries({ actor, includeDemo: 'false' })).toHaveLength(1);
    expect(await entries({ actor, includeDemo: 'true' })).toEqual([
      expect.objectContaining({ action: 'student.deleted', isDemo: false }),
      expect.objectContaining({ action: 'demo.login', isDemo: true }),
    ]);
    expect(await actionsOf({ tenantId: demo.id })).toEqual(['demo.login']);
  });

  it('is asked for what one person did, by a part of their name or of their address', async () => {
    const teacher = await api.createAccount(school.id, UserRole.TEACHER, {
      firstName: 'Sami',
      lastName: `Jaziri ${api.scope}`,
    });
    await write({ tenantId: school.id, action: 'homework.deleted', userId: teacher.id });

    expect(await actionsOf({ actor: `jaziri ${api.scope}` })).toEqual(['homework.deleted']);
    expect(await actionsOf({ actor: teacher.email.slice(0, -6).toUpperCase() })).toEqual([
      'homework.deleted',
    ]);
    expect(await actionsOf({ actor: 'nobody-has-this-name' })).toEqual([]);
  });

  it('includes the last day asked for', async () => {
    const tenantId = (await api.createSchool()).id;
    await write({
      tenantId,
      action: 'student.created',
      createdAt: new Date('2026-10-04T21:00:00Z'),
    });
    await write({
      tenantId,
      action: 'student.updated',
      createdAt: new Date('2026-10-05T15:00:00Z'),
    });
    await write({
      tenantId,
      action: 'student.deleted',
      createdAt: new Date('2026-10-05T23:30:00Z'),
    });

    // In Tunis, one hour ahead: the 4th at 22:00, the 5th at 16:00, the 6th at 00:30.
    expect(await actionsOf({ tenantId, from: '2026-10-05', to: '2026-10-05' })).toEqual([
      'student.updated',
    ]);
    expect(await actionsOf({ tenantId, to: '2026-10-05T16:00:00Z' })).toEqual([
      'student.updated',
      'student.created',
    ]);
  });

  it('tells that a salary was changed, and never what it is', async () => {
    await write({
      tenantId: school.id,
      action: 'contract.updated',
      resource: 'contract',
      metadata: {
        contractId: 'c1',
        fields: ['baseSalary'],
        values: { baseSalary: { from: '900', to: '1400.5' } },
      },
    });

    const items = await entries({ resource: 'contract', tenantId: school.id });

    expect(items).toHaveLength(1);
    expect(items[0]?.metadata).toEqual({ contractId: 'c1', fields: ['baseSalary'], values: {} });
  });

  it('shortens the lists of a big import', async () => {
    const tenantId = (await api.createSchool()).id;
    const studentIds = Array.from({ length: 45 }, () => createId());
    await write({ tenantId, action: 'student.bulk_imported', metadata: { studentIds } });

    const [entry] = await entries({ tenantId });

    expect(entry!.metadata.studentIds).toEqual(studentIds.slice(0, 30));
    expect(entry!.listLengths).toEqual({ studentIds: 45 });
  });

  describe('its own consultations', () => {
    const viewsOf = (userId: string) =>
      api.prisma.auditLog.count({ where: { userId, action: VIEWED } });

    it('are written once for a while, however many pages and filters are read', async () => {
      const reader = await api.createAccount(null, UserRole.SUPER_ADMIN);
      const { accessToken } = await api.login(reader);

      await ask({}, accessToken).expect(200);
      await ask({ action: 'student' }, accessToken).expect(200);
      await ask({ page: 2 }, accessToken).expect(200);
      expect(await viewsOf(reader.id)).toBe(1);

      const longAgo = new Date(Date.now() - 11 * 60_000);
      await api.prisma.auditLog.updateMany({
        where: { userId: reader.id, action: VIEWED },
        data: { createdAt: longAgo },
      });
      await ask({ page: 2 }, accessToken).expect(200);
      expect(await viewsOf(reader.id)).toBe(1);
      await ask({}, accessToken).expect(200);
      expect(await viewsOf(reader.id)).toBe(2);
    });

    it('only show when they are asked for', async () => {
      await ask({}).expect(200);
      const actor = platform.email;

      expect(await actionsOf({ actor })).not.toContain(VIEWED);
      expect(await actionsOf({ actor, action: 'admin' })).not.toContain(VIEWED);
      expect(await actionsOf({ actor, action: 'admin.audit' })).toEqual([VIEWED]);
    });
  });
});
