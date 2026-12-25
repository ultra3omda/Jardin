import type { Prisma } from '@prisma/client';

import type { AccountsHarness } from './accounts-harness';

const LONGEST_WAIT_MS = 2_000;
const BETWEEN_TWO_LOOKS_MS = 20;

/** Ends a transaction that was left open. */
export interface Release {
  (): Promise<void>;
  /** The connection the transaction is on. */
  pid: number;
}

/**
 * Makes a change in a transaction that stays open, as one that is still under way: whoever needs
 * the same rows waits for it. Answers once the change is made, with what ends the transaction.
 */
export async function heldOpen(
  { prisma }: AccountsHarness,
  change: (tx: Prisma.TransactionClient) => Promise<unknown>,
): Promise<Release> {
  let letGo: () => void = () => undefined;
  const isReleased = new Promise<void>((resolve) => (letGo = resolve));
  let transaction: Promise<void> = Promise.resolve();
  const pid = await new Promise<number>((isMade, failed) => {
    transaction = prisma.$transaction(async (tx) => {
      await change(tx);
      const [self] = await tx.$queryRaw<[{ pid: number }]>`SELECT pg_backend_pid() AS pid`;
      isMade(self.pid);
      await isReleased;
    });
    transaction.catch(failed);
  });
  const release = async () => {
    letGo();
    await transaction;
  };
  return Object.assign(release, { pid });
}

/** Comes back once a request waits for that very transaction, or gives up like the next one. */
export async function untilTheyWaitFor(
  { prisma }: AccountsHarness,
  { pid }: Release,
): Promise<void> {
  const limit = Date.now() + LONGEST_WAIT_MS;
  while (Date.now() < limit) {
    const [{ waiting }] = await prisma.$queryRaw<[{ waiting: number }]>`
      SELECT count(*)::int AS waiting FROM pg_stat_activity
      WHERE ${pid}::int = ANY(pg_blocking_pids(pid))`;
    if (waiting > 0) return;
    await new Promise((resolve) => setTimeout(resolve, BETWEEN_TWO_LOOKS_MS));
  }
}

/**
 * Comes back once that many requests wait for another one, so that two of them overlap for sure.
 * Gives up after a while: when nobody waits, it is for the spec to say what went wrong.
 */
export async function untilTheyWait({ prisma }: AccountsHarness, requests: number): Promise<void> {
  const limit = Date.now() + LONGEST_WAIT_MS;
  while (Date.now() < limit) {
    const [{ waiting }] = await prisma.$queryRaw<[{ waiting: number }]>`
      SELECT count(*)::int AS waiting FROM pg_stat_activity
      WHERE datname = current_database() AND wait_event_type = 'Lock'`;
    if (waiting >= requests) return;
    await new Promise((resolve) => setTimeout(resolve, BETWEEN_TWO_LOOKS_MS));
  }
}
