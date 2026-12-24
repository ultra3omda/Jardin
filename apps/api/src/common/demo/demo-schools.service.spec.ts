import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../prisma/prisma.service';
import { DemoSchoolsService } from './demo-schools.service';

const SLUGS: Record<string, string> = {
  demo: 'demo-ecole',
  otherDemo: 'demo-jardin',
  real: 'ecole-les-oliviers',
};

function build() {
  const findUnique = vi.fn(({ where }: { where: { id: string } }) =>
    Promise.resolve(SLUGS[where.id] ? { slug: SLUGS[where.id] } : null),
  );
  const service = new DemoSchoolsService({ tenant: { findUnique } } as unknown as PrismaService);
  return { service, findUnique };
}

describe('DemoSchoolsService', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('recognises a demo school by its address', async () => {
    const { service } = build();

    expect(await service.isDemo('demo')).toBe(true);
    expect(await service.isDemo('real')).toBe(false);
  });

  it('does not take Klasso itself, which has no school, for a demo', async () => {
    const { service, findUnique } = build();

    expect(await service.isDemo(null)).toBe(false);
    expect(findUnique).not.toHaveBeenCalled();
  });

  it('counts all the demo schools as one: anybody can sign in to each of them', async () => {
    const { service } = build();

    expect(await service.countedAs('real')).toBe('real');
    expect(await service.countedAs('demo')).toBe(await service.countedAs('otherDemo'));
  });

  it('asks the database once for a whole class of parents told at the same time', async () => {
    const { service, findUnique } = build();

    await Promise.all(Array.from({ length: 30 }, () => service.isDemo('demo')));

    expect(findUnique).toHaveBeenCalledTimes(1);
  });

  it('notices within a minute that a demo school became a customer', async () => {
    const { service, findUnique } = build();
    await service.isDemo('demo');

    findUnique.mockResolvedValue({ slug: 'ecole-les-jasmins' });
    vi.advanceTimersByTime(61_000);

    expect(await service.isDemo('demo')).toBe(false);
  });

  it('does not remember an answer it could not get', async () => {
    const { service, findUnique } = build();
    findUnique.mockRejectedValueOnce(new Error('connection lost'));

    await expect(service.isDemo('demo')).rejects.toThrow('connection lost');
    expect(await service.isDemo('demo')).toBe(true);
  });
});
