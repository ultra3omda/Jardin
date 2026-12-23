import { describe, it, expect, vi } from 'vitest';
import { UserRole, type Prisma } from '@prisma/client';
import {
  DetachedWorkQueue,
  TenantContextService,
  type TenantContext,
} from './tenant-context.service';

/** Lets every pending microtask (and the detached work behind it) run. */
const flushMicrotasks = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

const REQUEST_TX = {} as Prisma.TransactionClient;

function makeContext(overrides: Partial<TenantContext> = {}): TenantContext {
  return {
    tenantId: 'tenant-1',
    userId: 'user-1',
    role: UserRole.SCHOOL_ADMIN,
    skipTenantFilter: false,
    ...overrides,
  };
}

/** Context as the interceptor builds it while a request transaction is open. */
function makeRequestTxContext(): TenantContext {
  return makeContext({ rlsTx: REQUEST_TX, afterCommit: new DetachedWorkQueue() });
}

describe('TenantContextService.runDetached', () => {
  it('starts the work on a later tick when no request transaction is open', async () => {
    const service = new TenantContextService();
    const work = vi.fn().mockResolvedValue(undefined);

    service.run(makeContext(), () => service.runDetached(work));

    expect(work).not.toHaveBeenCalled();
    await flushMicrotasks();
    expect(work).toHaveBeenCalledTimes(1);
  });

  it('starts the work when called outside any tenant context', async () => {
    const service = new TenantContextService();
    const work = vi.fn().mockResolvedValue(undefined);

    service.runDetached(work);
    await flushMicrotasks();

    expect(work).toHaveBeenCalledTimes(1);
  });

  it('keeps the tenant identity but drops the request transaction in the detached context', async () => {
    const service = new TenantContextService();
    const requestContext = makeRequestTxContext();
    let seen: TenantContext | undefined;

    service.run(requestContext, () =>
      service.runDetached(async () => {
        seen = service.get();
      }),
    );
    service.flushDetached(requestContext);
    await flushMicrotasks();

    expect(seen).toMatchObject({
      tenantId: 'tenant-1',
      userId: 'user-1',
      role: UserRole.SCHOOL_ADMIN,
    });
    expect(seen?.rlsTx).toBeUndefined();
    expect(seen?.afterCommit).toBeUndefined();
  });

  it('does not start the work while the request transaction is still open', async () => {
    const service = new TenantContextService();
    const requestContext = makeRequestTxContext();
    const work = vi.fn().mockResolvedValue(undefined);

    service.run(requestContext, () => service.runDetached(work));
    await flushMicrotasks();

    // The request transaction has not committed: rows it wrote are invisible
    // to other connections, so the detached work must not have started yet.
    expect(work).not.toHaveBeenCalled();
  });

  it('starts the queued work once the request transaction has committed', async () => {
    const service = new TenantContextService();
    const requestContext = makeRequestTxContext();
    const first = vi.fn().mockResolvedValue(undefined);
    const second = vi.fn().mockResolvedValue(undefined);

    service.run(requestContext, () => {
      service.runDetached(first);
      service.runDetached(second);
    });
    service.flushDetached(requestContext);
    await flushMicrotasks();

    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);
  });

  it('never starts the queued work when the request transaction rolled back', async () => {
    const service = new TenantContextService();
    const requestContext = makeRequestTxContext();
    const work = vi.fn().mockResolvedValue(undefined);

    service.run(requestContext, () => service.runDetached(work));
    service.discardDetached(requestContext);
    await flushMicrotasks();
    // A later flush must not resurrect discarded work.
    service.flushDetached(requestContext);
    await flushMicrotasks();

    expect(work).not.toHaveBeenCalled();
  });

  it('starts work immediately when it is scheduled after the transaction settled', async () => {
    const service = new TenantContextService();
    const requestContext = makeRequestTxContext();
    const lateWork = vi.fn().mockResolvedValue(undefined);

    service.flushDetached(requestContext);
    service.run(requestContext, () => service.runDetached(lateWork));
    await flushMicrotasks();

    // Nothing will flush this context again, so late work must not be queued.
    expect(lateWork).toHaveBeenCalledTimes(1);
  });

  it('does not let one failing queued work prevent the others from starting', async () => {
    const service = new TenantContextService();
    const requestContext = makeRequestTxContext();
    const failing = vi.fn().mockRejectedValue(new Error('boom'));
    const healthy = vi.fn().mockResolvedValue(undefined);

    service.run(requestContext, () => {
      service.runDetached(failing);
      service.runDetached(healthy);
    });
    service.flushDetached(requestContext);
    await flushMicrotasks();

    expect(failing).toHaveBeenCalledTimes(1);
    expect(healthy).toHaveBeenCalledTimes(1);
  });
});
