import { ServiceUnavailableException } from '@nestjs/common';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { PrismaService } from '../common/prisma/prisma.service';
import { DATABASE_TIMEOUT_MS, HealthController } from './health.controller';

function buildController(query: () => Promise<unknown>): HealthController {
  return new HealthController({ $queryRaw: query } as unknown as PrismaService);
}

describe('HealthController', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('answers ok when the database answers', async () => {
    const answer = await buildController(async () => [{ '?column?': 1 }]).check();

    expect(answer.status).toBe('ok');
    expect(Date.parse(answer.timestamp)).not.toBeNaN();
  });

  it('answers 503 when the database cannot be reached, without saying why', async () => {
    const controller = buildController(async () => {
      throw new Error("Can't reach database server at postgres:5432");
    });

    const error = await controller.check().catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(ServiceUnavailableException);
    const body = (error as ServiceUnavailableException).getResponse();
    expect(body).toEqual({ status: 'unavailable', database: 'unreachable' });
  });

  it('answers 503 instead of hanging when the database is silent', async () => {
    vi.useFakeTimers();
    const controller = buildController(() => new Promise(() => undefined));

    const outcome = controller.check().catch((caught: unknown) => caught);
    await vi.advanceTimersByTimeAsync(DATABASE_TIMEOUT_MS);

    expect(await outcome).toBeInstanceOf(ServiceUnavailableException);
  });
});
