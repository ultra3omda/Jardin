/* eslint-disable no-console */
/**
 * Ops helper — brings a school that leaves EducaKids into Klasso: classes, pupils,
 * parents, teachers and payments, from the files of `tools/educakids-export`.
 *
 * Without `--apply` it writes nothing: it says what it would write, what the export
 * lacks, and whether the import would be accepted. Importing the same export again,
 * or a newer one, only writes what is new. The procedure, the options and the
 * meaning of each code are in `docs/educakids/import.md`.
 *
 * The output holds counts, amounts and ids. It goes to a public log: no name, no
 * phone and no address, not even in an error.
 *
 * Usage (from apps/api, DATABASE_URL set):
 *   pnpm exec tsx scripts/import-educakids.ts --slug <école> --name "<nom>"
 *   pnpm exec tsx scripts/import-educakids.ts --slug <école> --name "<nom>" --apply
 */
import { join } from 'node:path';

import { PrismaClient } from '@prisma/client';

import { errorKind } from '../src/common/logger/error-kind';
import { ImportRefusal } from '../src/imports/educakids/import-refusal';
import { readOptions } from '../src/imports/educakids/options';
import { runImport } from '../src/imports/educakids/run-import';

const EXPORT_DIR = join(__dirname, '../../../tools/educakids-export/output/data');

async function main(): Promise<void> {
  const options = readOptions(process.argv.slice(2));
  const prisma = new PrismaClient();
  try {
    const dataDir = options.dataDir ?? EXPORT_DIR;
    const { text, isAccepted } = await runImport(prisma, { ...options, dataDir });
    console.log(text);
    if (!isAccepted) process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  // Any other message may quote a row of the export, or the address of the database.
  const reason =
    error instanceof ImportRefusal
      ? error.message
      : `Échec (${errorKind(error)}). Un import est écrit en entier ou pas du tout : relancez-le, rien ne sera doublé.`;
  console.error(reason);
  process.exitCode = 1;
});
