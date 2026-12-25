import type { Prisma } from '@prisma/client';

import type { AccountsHarness } from './accounts-harness';

/**
 * Makes a change in a transaction that stays open, as one that is still under way: whoever needs
 * the same rows waits for it. Answers once the change is made, with what ends the transaction.
 */
export async function heldOpen(
  { prisma }: AccountsHarness,
  change: (tx: Prisma.TransactionClient) => Promise<unknown>,
): Promise<() => Promise<void>> {
  let letGo: () => void = () => undefined;
  const isReleased = new Promise<void>((resolve) => (letGo = resolve));
  let transaction: Promise<void> = Promise.resolve();
  await new Promise<void>((isMade, failed) => {
    transaction = prisma.$transaction(async (tx) => {
      await change(tx);
      isMade();
      await isReleased;
    });
    transaction.catch(failed);
  });
  return async () => {
    letGo();
    await transaction;
  };
}
