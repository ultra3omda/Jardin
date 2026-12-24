/* eslint-disable no-console */
/**
 * Puts both demo schools back as they should be today. What visitors typed, changed or
 * sent is gone; the schools and the accounts of the demo buttons keep their ids. No other
 * school is read or written: the list is closed, in the code, and the script takes no name.
 *
 * It runs every night (deploy/systemd/klasso-demo-reset@.timer) and can be run at any
 * time: a failure leaves the schools as they were. The output holds no name of a person:
 * it can go to a public log.
 *
 * On the server: `maintenance.sh <env> reset-demo-tenants` (docs/deploy/vps.md).
 * From apps/api, DATABASE_URL set: `pnpm exec tsx scripts/reset-demo-tenants.ts`.
 */
import { PrismaClient } from '@prisma/client';

import { demoNow } from '../prisma/demo/demo-clock';
import { failureOf } from '../prisma/demo/failure';
import { resetDemoSchools, type ResetSchool } from '../prisma/demo/reset-demo-schools';
import { fileStore, removeFiles } from '../prisma/demo/school-files';

async function main(): Promise<void> {
  if (process.argv.length > 2) {
    throw new Error(
      'Refusé : ce script ne connaît que les écoles de démonstration, sans argument.',
    );
  }
  const prisma = new PrismaClient();
  try {
    const schools = await resetDemoSchools(prisma, demoNow());
    for (const { slug } of schools) console.log(`École de démonstration remise à neuf : ${slug}`);
    await removeSentFiles(schools);
  } finally {
    await prisma.$disconnect();
  }
}

/** After the schools: until then, their pages still show these files. */
async function removeSentFiles(schools: ResetSchool[]): Promise<void> {
  const store = fileStore();
  if (!store) {
    console.log('Fichiers envoyés par les visiteurs : aucun stockage configuré, rien à retirer.');
    return;
  }
  try {
    console.log(
      `Fichiers envoyés par les visiteurs : ${await removeFiles(store, schools)} retirés.`,
    );
  } catch (error: unknown) {
    throw new Error(
      `les fichiers envoyés par les visiteurs restent à retirer (${failureOf(error)}). Relancer la tâche.`,
    );
  }
}

main().catch((error: unknown) => {
  console.error(`Échec : ${failureOf(error)}`);
  process.exitCode = 1;
});
