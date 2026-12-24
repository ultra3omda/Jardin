/* eslint-disable no-console */
/**
 * Removes what an earlier seed invented for the sales pages (prospects, a contract, an
 * agent), which has nothing to do in production. The demo schools stay: people open them
 * from the sign-in page, and the platform pages already leave them out.
 *
 * Running it again changes nothing. The output holds counts only: it can go to a public
 * log.
 *
 * On the server: `maintenance.sh <env> purge-demo-fixtures` (docs/deploy/vps.md).
 * From apps/api, DATABASE_URL set: `pnpm exec tsx scripts/purge-demo-fixtures.ts`.
 */
import { PrismaClient } from '@prisma/client';

import { failureOf } from '../prisma/demo/failure';
import { removeSalesContent } from '../prisma/demo/sales-content';

async function main(): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const { requests, contracts, agents } = await removeSalesContent(prisma);
    console.log('Contenu commercial inventé : retiré.');
    console.log(`  Lignes de demandes de démo : ${requests}`);
    console.log(`  Contrats : ${contracts}`);
    console.log(`  Comptes commerciaux : ${agents}`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(`Échec : ${failureOf(error)}`);
  process.exitCode = 1;
});
