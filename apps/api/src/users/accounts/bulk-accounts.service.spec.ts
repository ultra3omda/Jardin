import type { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcrypt';
import { describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../../common/prisma/prisma.service';
import type { TenantContextService } from '../../common/tenant/tenant-context.service';
import type { ParentLinksService } from '../../parent-relations/parent-links.service';
import { BulkAccountsService, type AccountToOpen } from './bulk-accounts.service';
import type { WelcomeMailService } from './welcome-mail.service';

vi.mock('bcrypt', () => ({ hash: vi.fn() }));

const parents = (count: number): AccountToOpen[] =>
  Array.from({ length: count }, (_, index) => ({
    role: 'PARENT',
    row: index + 1,
    email: `person-${index}@example.test`,
    firstName: 'Prénom',
    lastName: 'Nom',
  }));

/** A database where nobody is known, and where everybody can be written. */
function emptyDatabase(): PrismaService {
  const user = {
    findMany: ({ where }: { where: { id?: { in: string[] } } }) =>
      Promise.resolve((where.id?.in ?? []).map((id) => ({ id }))),
    createMany: () => Promise.resolve(),
  };
  const findUniqueOrThrow = ({ where }: { where: { id: string } }) =>
    Promise.resolve({ id: where.id, locale: 'fr' });
  return {
    tenant: { findUniqueOrThrow },
    user,
    $transaction: (work: (tx: { user: typeof user }) => unknown) => work({ user }),
  } as unknown as PrismaService;
}

describe('BulkAccountsService', () => {
  it('leaves a thread to the people who sign in, however many files come at once', async () => {
    let running = 0;
    let most = 0;
    vi.mocked(bcrypt.hash).mockImplementation(async () => {
      running += 1;
      most = Math.max(most, running);
      await new Promise((resolve) => setTimeout(resolve, 1));
      running -= 1;
      return 'hash';
    });
    const service = new BulkAccountsService(
      emptyDatabase(),
      { get: () => 4 } as unknown as ConfigService,
      { schedule: vi.fn() } as unknown as WelcomeMailService,
      {} as ParentLinksService,
      {} as TenantContextService,
    );

    const trace = () => Promise.resolve();
    const imports = await Promise.all([
      service.create('school-1', parents(9), trace),
      service.create('school-2', parents(9), trace),
      service.create('school-3', parents(9), trace),
    ]);

    expect(imports.map(({ accounts }) => accounts.length)).toEqual([9, 9, 9]);
    expect(most).toBe(3);
  });
});
