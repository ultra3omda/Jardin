/* eslint-disable no-console */
/**
 * Ops helper — ties the pupils of every school to their class (`classId`) and to
 * their parents (`ParentStudent`), for the files written when a class name and an
 * e-mail address were enough. To run once after the deployment that stops reading
 * those two texts; running it again changes nothing.
 *
 * Without `--apply` it only counts. The output holds counts and school ids, no
 * name and no address: it can go to a public log.
 *
 * Usage (from apps/api, DATABASE_URL set):
 *   pnpm exec tsx scripts/backfill-student-links.ts                  # counts only
 *   pnpm exec tsx scripts/backfill-student-links.ts --apply
 *   pnpm exec tsx scripts/backfill-student-links.ts --tenant <id>    # one school
 *   pnpm exec tsx scripts/backfill-student-links.ts --second-parents # see below
 *
 * `--second-parents` also links the parents counted under « à vérifier »: the
 * address on the file of a child who already has another parent. Some of them may
 * have been removed on purpose (a separation, a court order), and nothing in the
 * data tells: leave it out unless the school said that it never removed anybody.
 */
import { PrismaClient } from '@prisma/client';

import { type LinksRepair, repairSchoolLinks } from '../src/students/backfill/repair-school-links';

const LABELS: Record<keyof LinksRepair, string> = {
  classesAttached: 'élèves rattachés à leur classe',
  classNamesCopied: 'élèves dont le nom de classe est remis à jour',
  pupilsToPlace: 'élèves à placer à la main (filtre « Sans classe »)',
  parentsLinked: 'enfants rattachés à leur parent',
  parentsToReview: "parents à vérifier (l'enfant a déjà un autre parent, ou le lien a été retiré)",
  parentsWithoutAccount: 'enfants dont le parent n’a pas encore de compte',
};
const COUNTS = Object.keys(LABELS) as (keyof LinksRepair)[];

const args = process.argv.slice(2);
const apply = args.includes('--apply');
const linkSecondParents = args.includes('--second-parents');
const onlyTenant = args.includes('--tenant') ? args[args.indexOf('--tenant') + 1] : undefined;

async function main(): Promise<void> {
  if (args.includes('--tenant') && !onlyTenant) throw new Error('--tenant attend un identifiant.');
  const prisma = new PrismaClient();
  try {
    const schools = await prisma.tenant.findMany({
      where: { deletedAt: null, ...(onlyTenant ? { id: onlyTenant } : {}) },
      select: { id: true },
      orderBy: { createdAt: 'asc' },
    });
    console.log(
      apply ? 'Écriture en base.' : "Simulation : rien n'est écrit (--apply pour écrire).",
    );
    const done: LinksRepair[] = [];
    for (const { id } of schools) {
      const repair = await repairSchoolLinks(prisma, id, { apply, linkSecondParents });
      done.push(repair);
      if (COUNTS.some((count) => repair[count] > 0)) report(`École ${id}`, repair);
    }
    report(`Total : ${schools.length} école(s)`, sumOf(done));
  } finally {
    await prisma.$disconnect();
  }
}

function sumOf(repairs: readonly LinksRepair[]): LinksRepair {
  const sum = (count: keyof LinksRepair) => repairs.reduce((total, one) => total + one[count], 0);
  return Object.fromEntries(COUNTS.map((count) => [count, sum(count)])) as unknown as LinksRepair;
}

function report(title: string, repair: LinksRepair): void {
  console.log(`\n${title}`);
  for (const count of COUNTS)
    console.log(`  ${String(repair[count]).padStart(6)}  ${LABELS[count]}`);
}

main().catch((error: unknown) => {
  const { name, message, code = '' } = error as Error & { code?: string };
  // The message of a database error can quote a row, or the address of the server.
  console.error(name === 'Error' ? message : `Échec : ${name} ${code}`.trim());
  process.exit(1);
});
