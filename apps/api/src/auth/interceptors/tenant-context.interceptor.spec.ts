import { afterEach, describe, it, expect, vi } from 'vitest';
import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { defer, lastValueFrom } from 'rxjs';
import type { PrismaService } from '../../common/prisma/prisma.service';
import type { AuthenticatedUser } from '../decorators/current-user.decorator';

/** Lets every pending microtask (and the detached work behind it) run. */
const flushMicrotasks = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

const USER = {
  id: 'user-1',
  tenantId: 'tenant-1',
  role: UserRole.SCHOOL_ADMIN,
} as AuthenticatedUser;

function httpContext(user: AuthenticatedUser | undefined): ExecutionContext {
  return { switchToHttp: () => ({ getRequest: () => ({ user }) }) } as unknown as ExecutionContext;
}

function handlerOf(handler: () => Promise<unknown>): CallHandler {
  return { handle: () => defer(handler) };
}

/** A promise the test settles by hand — stands in for the database COMMIT. */
function createCommitGate(): { promise: Promise<void>; open: () => void } {
  let open: () => void = () => undefined;
  const promise = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { promise, open };
}

/**
 * The interceptor reads RLS_SESSION_ENABLED once at import time, so each test
 * stubs the env var first and then loads a fresh copy of the module.
 */
async function loadInterceptor(rlsEnabled: boolean, prisma: unknown) {
  vi.resetModules();
  vi.stubEnv('RLS_SESSION_ENABLED', rlsEnabled ? 'true' : 'false');
  const { TenantContextInterceptor } = await import('./tenant-context.interceptor');
  const { TenantContextService } = await import('../../common/tenant/tenant-context.service');
  const tenantContext = new TenantContextService();
  const interceptor = new TenantContextInterceptor(tenantContext, prisma as PrismaService);
  return { interceptor, tenantContext };
}

function makeTx() {
  return { $queryRawUnsafe: vi.fn().mockResolvedValue([]) };
}

describe('TenantContextInterceptor — detached work vs request transaction', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('starts detached work only after the request transaction has committed', async () => {
    const commit = createCommitGate();
    const tx = makeTx();
    const prisma = {
      $transaction: vi.fn(async (run: (client: typeof tx) => Promise<unknown>) => {
        const result = await run(tx);
        await commit.promise; // COMMIT still in flight
        return result;
      }),
    };
    const { interceptor, tenantContext } = await loadInterceptor(true, prisma);
    const work = vi.fn().mockResolvedValue(undefined);

    const response = lastValueFrom(
      interceptor.intercept(
        httpContext(USER),
        handlerOf(async () => {
          tenantContext.runDetached(work);
          return 'handler-result';
        }),
      ),
    );
    await flushMicrotasks();

    // Handler finished, COMMIT not acknowledged yet: rows written by the
    // request are still invisible to the pooled connection the work would use.
    expect(work).not.toHaveBeenCalled();

    commit.open();
    await expect(response).resolves.toBe('handler-result');
    await flushMicrotasks();

    expect(work).toHaveBeenCalledTimes(1);
  });

  it('exposes the request transaction to the handler through the tenant context', async () => {
    const tx = makeTx();
    const prisma = {
      $transaction: vi.fn((run: (client: typeof tx) => Promise<unknown>) => run(tx)),
    };
    const { interceptor, tenantContext } = await loadInterceptor(true, prisma);
    let seenTx: unknown;
    let seenTenantId: string | null | undefined;

    await lastValueFrom(
      interceptor.intercept(
        httpContext(USER),
        handlerOf(async () => {
          // PrismaService routes the request's queries to this client.
          seenTx = tenantContext.get()?.rlsTx;
          seenTenantId = tenantContext.get()?.tenantId;
          return 'handler-result';
        }),
      ),
    );

    expect(seenTx).toBe(tx);
    expect(seenTenantId).toBe('tenant-1');
    expect(tx.$queryRawUnsafe).toHaveBeenCalledWith(expect.any(String), 'tenant-1', 'off');
  });

  it('drops detached work when the commit itself fails after the handler succeeded', async () => {
    const tx = makeTx();
    const prisma = {
      $transaction: vi.fn(async (run: (client: typeof tx) => Promise<unknown>) => {
        await run(tx);
        throw new Error('commit failed');
      }),
    };
    const { interceptor, tenantContext } = await loadInterceptor(true, prisma);
    const work = vi.fn().mockResolvedValue(undefined);

    const response = lastValueFrom(
      interceptor.intercept(
        httpContext(USER),
        handlerOf(async () => {
          tenantContext.runDetached(work);
          return 'handler-result';
        }),
      ),
    );

    await expect(response).rejects.toThrow('commit failed');
    await flushMicrotasks();

    expect(work).not.toHaveBeenCalled();
  });

  it('drops detached work when the request transaction rolls back', async () => {
    const tx = makeTx();
    const prisma = {
      $transaction: vi.fn((run: (client: typeof tx) => Promise<unknown>) => run(tx)),
    };
    const { interceptor, tenantContext } = await loadInterceptor(true, prisma);
    const work = vi.fn().mockResolvedValue(undefined);

    const response = lastValueFrom(
      interceptor.intercept(
        httpContext(USER),
        handlerOf(async () => {
          tenantContext.runDetached(work);
          throw new Error('handler failed');
        }),
      ),
    );

    await expect(response).rejects.toThrow('handler failed');
    await flushMicrotasks();

    expect(work).not.toHaveBeenCalled();
  });

  it('starts detached work right away when RLS sessions are off (no request transaction)', async () => {
    const prisma = { $transaction: vi.fn() };
    const { interceptor, tenantContext } = await loadInterceptor(false, prisma);
    const work = vi.fn().mockResolvedValue(undefined);

    const response = lastValueFrom(
      interceptor.intercept(
        httpContext(USER),
        handlerOf(async () => {
          tenantContext.runDetached(work);
          return 'handler-result';
        }),
      ),
    );

    await expect(response).resolves.toBe('handler-result');
    await flushMicrotasks();

    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(work).toHaveBeenCalledTimes(1);
  });

  it('passes unauthenticated requests through untouched', async () => {
    const prisma = { $transaction: vi.fn() };
    const { interceptor } = await loadInterceptor(true, prisma);

    const response = lastValueFrom(
      interceptor.intercept(
        httpContext(undefined),
        handlerOf(async () => 'public-result'),
      ),
    );

    await expect(response).resolves.toBe('public-result');
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
