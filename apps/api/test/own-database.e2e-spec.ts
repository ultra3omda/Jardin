import { PrismaClient } from '@prisma/client';
import { afterAll, describe, expect, it } from 'vitest';

import { databaseOf } from './support/databases';

/**
 * Files run at the same time only because no two workers share a database.
 *
 * Requires the same env as the other e2e specs (DATABASE_URL, migrations).
 */
describe('The database of a worker (e2e)', () => {
  const prisma = new PrismaClient();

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
});
