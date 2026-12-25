import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { PrismaClient } from '@prisma/client';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import type { GlobalSetupContext } from 'vitest/node';

import copyDatabase, { databaseOf, givenAddress } from './support/databases';

/**
 * Files run at the same time only because no two workers share a database.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, migrations).
 */
describe('The database of a worker (e2e)', () => {
  const prisma = new PrismaClient();

  afterEach(() => vi.unstubAllEnvs());
  afterAll(() => prisma.$disconnect());

  it('is a copy that no other worker has', async () => {
    const [found] = await prisma.$queryRaw<{ name: string }[]>`SELECT current_database() AS name`;

    expect(found?.name).toMatch(new RegExp(`_worker_${process.env.VITEST_POOL_ID}$`));
  });

  it('has the tables of the one it is made from', async () => {
    const [applied] = await prisma.$queryRaw<{ count: number }[]>`
      SELECT count(*)::int AS count FROM _prisma_migrations WHERE finished_at IS NOT NULL`;

    expect(applied?.count).toBeGreaterThan(0);
  });

  it('is found from the address given to the tests, whose parameters it keeps', () => {
    const given = 'postgresql://user:secret@127.0.0.1:5432/klasso?schema=public';
    const own = 'postgresql://user:secret@127.0.0.1:5432/klasso_worker_2?schema=public';

    expect(databaseOf(given, 2)).toBe(own);
    // The address may be the one of a copy already, when several files run in one process.
    expect(databaseOf(own, 2)).toBe(own);
  });

  it('is made from the address of the shell, or else from the file that the API reads', () => {
    const folder = mkdtempSync(join(tmpdir(), 'klasso-env-'));
    const file = join(folder, '.env');
    writeFileSync(file, 'NODE_ENV=development\nDATABASE_URL="postgresql://in-the-file/klasso"\n');

    try {
      expect(givenAddress({ DATABASE_URL: 'postgresql://shell/klasso' }, file)).toBe(
        'postgresql://shell/klasso',
      );
      expect(givenAddress({}, file)).toBe('postgresql://in-the-file/klasso');
      expect(givenAddress({}, join(folder, 'missing'))).toBeUndefined();
    } finally {
      rmSync(folder, { recursive: true });
    }
  });

  it('is not missed by the tests that need none, when no server answers', async () => {
    vi.stubEnv('DATABASE_URL', 'postgresql://nobody@127.0.0.1:1/klasso');

    const config = { maxWorkers: 1 } as GlobalSetupContext['config'];

    await expect(copyDatabase({ config, provide: vi.fn() })).resolves.toBeUndefined();
  });
});
