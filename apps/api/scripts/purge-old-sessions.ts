/* eslint-disable no-console */
/**
 * Removes the sessions and the links that ended long ago, and the old traces of the renewals,
 * for every school. How long each is kept is in the code (src/auth/retention/how-long.ts), and
 * the script takes no argument.
 *
 * It runs every night (deploy/systemd/klasso-purge@.timer) and can be run at any time: running
 * it again changes nothing. The output holds counts only: it can go to a public log.
 *
 * On the server: `maintenance.sh <env> purge-old-sessions` (docs/deploy/vps.md).
 * From apps/api, DATABASE_URL set: `pnpm exec tsx scripts/purge-old-sessions.ts`.
 */
import { PrismaClient } from '@prisma/client';

import { failureOf } from '../prisma/demo/failure';
import { purgeOldSessions } from '../src/auth/retention/purge-old-sessions';

async function main(): Promise<void> {
  if (process.argv.length > 2) {
    throw new Error('Refusé : ce script ne prend aucun argument, les durées sont dans le code.');
  }
  const prisma = new PrismaClient();
  try {
    const removed = await purgeOldSessions(prisma);
    console.log('Anciennes sessions : retirées.');
    console.log(`  Jetons de session : ${removed.sessionTokens}`);
    console.log(`  Liens de confirmation d'adresse : ${removed.addressLinks}`);
    console.log(`  Liens de mot de passe : ${removed.passwordLinks}`);
    console.log(`  Traces de renouvellement : ${removed.renewalTraces}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(`Échec : ${failureOf(error)}`);
  process.exitCode = 1;
});
