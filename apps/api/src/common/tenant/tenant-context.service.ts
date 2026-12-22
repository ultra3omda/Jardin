import { AsyncLocalStorage } from 'node:async_hooks';
import { Injectable } from '@nestjs/common';
import type { Prisma, UserRole } from '@prisma/client';

/**
 * Per-request tenant context, propagated through async calls via
 * AsyncLocalStorage so any code path (controllers, services, Prisma
 * extension) can read who the current user is and which tenant they're
 * scoped to — without having to thread it through every function signature.
 */
export interface TenantContext {
  /** Tenant ID the request is scoped to. Null for SUPER_ADMIN cross-tenant ops. */
  tenantId: string | null;
  /** Authenticated user ID. */
  userId: string;
  /** Role of the authenticated user. */
  role: UserRole;
  /**
   * If true, the Prisma tenant extension will NOT inject `where.tenantId`.
   * Reserved for SUPER_ADMIN platform-wide operations. Defaults to false.
   */
  skipTenantFilter: boolean;
  /**
   * R1.1 (RLS) — request-scoped Prisma transaction client. When
   * `RLS_SESSION_ENABLED` is on, `TenantContextInterceptor` opens one
   * transaction per request, sets `app.current_tenant` on it, and stores it
   * here; `PrismaService` then routes the request's queries to it so the
   * Postgres RLS session variable is in scope. Undefined when the flag is off
   * or outside an HTTP request (system/seed/migration paths).
   */
  rlsTx?: Prisma.TransactionClient;
  /**
   * Detached work ({@link TenantContextService.runDetached}) waiting for the
   * request transaction to commit. Set by `TenantContextInterceptor` together
   * with `rlsTx`; the interceptor settles it with `flushDetached` (commit) or
   * `discardDetached` (rollback).
   */
  afterCommit?: DetachedWorkQueue;
}

/**
 * Detached work parked until the request transaction that scheduled it
 * settles. Once drained it is closed for good: later work is refused, so the
 * caller starts it right away instead of parking it on a queue nobody will
 * drain again.
 */
export class DetachedWorkQueue {
  private pending: Array<() => void> | null = [];

  /** Parks `start`. Returns false when the transaction has already settled. */
  enqueue(start: () => void): boolean {
    if (this.pending === null) return false;
    this.pending.push(start);
    return true;
  }

  /** Closes the queue and returns the work that was waiting on it. */
  drain(): Array<() => void> {
    const waiting = this.pending ?? [];
    this.pending = null;
    return waiting;
  }
}

@Injectable()
export class TenantContextService {
  private readonly als = new AsyncLocalStorage<TenantContext>();

  /**
   * Runs the given callback inside a tenant context. The context is
   * accessible via {@link get} from anywhere in the async chain.
   */
  run<T>(ctx: TenantContext, callback: () => T): T {
    return this.als.run(ctx, callback);
  }

  /** Returns the current context, or undefined if running outside one. */
  get(): TenantContext | undefined {
    return this.als.getStore();
  }

  /** Returns the current tenantId, or null if missing or in bypass mode. */
  getTenantId(): string | null {
    return this.als.getStore()?.tenantId ?? null;
  }

  /** Returns whether the current context bypasses tenant filtering. */
  shouldSkipTenantFilter(): boolean {
    return this.als.getStore()?.skipTenantFilter ?? false;
  }

  /**
   * R1.1 (RLS) — run fire-and-forget background work (e.g. notification
   * fan-out) DETACHED from the current request's transaction. It keeps the
   * tenant identity (tenantId/role/userId) but drops `rlsTx`, so its queries go
   * to the normal pooled client instead of the request transaction (otherwise:
   * P2028 "transaction already closed"). Errors are swallowed (callers log
   * their own).
   *
   * While a request transaction is open, the work is QUEUED until that
   * transaction commits: the pooled client is another connection, which cannot
   * see the request's uncommitted rows. Starting earlier made the work read
   * stale data (e.g. domain provisioning not finding the tenant it was just
   * asked to provision). If the transaction rolls back the work is dropped —
   * nothing it would act on exists.
   *
   * Without a request transaction (RLS sessions off, sockets, jobs) the work is
   * deferred to a microtask so it never adds latency to the caller.
   */
  runDetached(work: () => Promise<unknown>): void {
    const current = this.als.getStore();
    const run =
      current === undefined
        ? work
        : () => this.als.run({ ...current, rlsTx: undefined, afterCommit: undefined }, work);
    const start = (): void => {
      void Promise.resolve()
        .then(run)
        .catch(() => undefined);
    };

    const isParked = current?.afterCommit?.enqueue(start) === true;
    if (!isParked) start();
  }

  /**
   * The request transaction of `ctx` committed: start the detached work queued
   * on it. Work scheduled later on the same context starts immediately.
   */
  flushDetached(ctx: TenantContext): void {
    for (const start of ctx.afterCommit?.drain() ?? []) {
      start();
    }
  }

  /** The request transaction of `ctx` rolled back: drop its queued detached work. */
  discardDetached(ctx: TenantContext): void {
    ctx.afterCommit?.drain();
  }
}
