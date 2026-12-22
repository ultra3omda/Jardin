import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import type { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PLATFORM_SUPER_ADMIN_EMAIL, ensurePlatformSuperAdmin } from './platform-super-admin';

const DEMO_PASSWORD = 'a-documented-demo-password';

function buildPrismaMock(existing: { id: string } | null) {
  const user = {
    findFirst: vi.fn(async () => existing),
    create: vi.fn(async (args: { data: { id: string } }) => ({ id: args.data.id })),
    update: vi.fn(),
    upsert: vi.fn(),
  };
  return { user, client: { user } as unknown as Pick<PrismaClient, 'user'> };
}

describe('ensurePlatformSuperAdmin', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('creates the tenant-less super-admin when it does not exist yet', async () => {
    const { user, client } = buildPrismaMock(null);

    const created = await ensurePlatformSuperAdmin(client);

    expect(user.findFirst).toHaveBeenCalledWith({
      where: { tenantId: null, email: PLATFORM_SUPER_ADMIN_EMAIL },
    });
    expect(user.create).toHaveBeenCalledTimes(1);
    const { data } = user.create.mock.calls[0][0] as unknown as {
      data: { id: string; tenantId: null; email: string; role: string; passwordHash: string };
    };
    expect(data.tenantId).toBeNull();
    expect(data.email).toBe('support@klasso.tn');
    expect(data.role).toBe('SUPER_ADMIN');
    expect(created.id).toBe(data.id);
  });

  it('never gives a new super-admin the demo password', async () => {
    vi.stubEnv('DEMO_PASSWORD', DEMO_PASSWORD);
    const { user, client } = buildPrismaMock(null);

    await ensurePlatformSuperAdmin(client);

    const { data } = user.create.mock.calls[0][0] as unknown as { data: { passwordHash: string } };
    expect(data.passwordHash).toMatch(/^\$2[aby]\$12\$/);
    await expect(bcrypt.compare(DEMO_PASSWORD, data.passwordHash)).resolves.toBe(false);
  });

  it('leaves an existing super-admin untouched, password included', async () => {
    const { user, client } = buildPrismaMock({ id: 'existing-super-admin' });

    const found = await ensurePlatformSuperAdmin(client);

    expect(found.id).toBe('existing-super-admin');
    expect(user.create).not.toHaveBeenCalled();
    expect(user.update).not.toHaveBeenCalled();
    expect(user.upsert).not.toHaveBeenCalled();
  });
});

describe('prisma/seed.ts', () => {
  const seedSource = readFileSync(join(__dirname, '../../../prisma/seed.ts'), 'utf8');

  it('creates the super-admin through ensurePlatformSuperAdmin', () => {
    expect(seedSource).toContain('await ensurePlatformSuperAdmin(prisma)');
  });

  it('never routes a SUPER_ADMIN through upsertUser, which applies the demo password', () => {
    const upsertUserCalls = seedSource.match(/upsertUser\(\{[^}]*\}\)/g) ?? [];

    expect(upsertUserCalls.length).toBeGreaterThan(0);
    expect(upsertUserCalls.filter((call) => call.includes('SUPER_ADMIN'))).toEqual([]);
    expect(upsertUserCalls.filter((call) => call.includes('support@klasso.tn'))).toEqual([]);
  });
});
