import { randomBytes } from 'node:crypto';

import { isoDateIn } from '@ecole-saas/shared';
import { createId } from '@paralleldrive/cuid2';
import { Prisma, type PrismaClient, type Tenant } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import { foldName } from '../../classes/class-lookup';
import { applyPlan } from './apply-plan';
import { type EducakidsExport, type Manifest, readExport } from './export-files';
import { ImportRefusal } from './import-refusal';
import { importYear } from './import-year';
import type { ImportOptions } from './options';
import { readPaymentFiles } from './payment-rows';
import { buildPlan } from './plan';
import { type ImportReport, reportOn } from './report';
import { loadSnapshot } from './school-snapshot';

const BCRYPT_ROUNDS = 12;
const PASSWORD_BYTES = 32;
const MAX_WAIT_MS = 10_000;
/** A year of payments is some thousands of rows, and the ones to complete go one by one. */
const IMPORT_TIMEOUT_MS = 300_000;
/** One picture of the school, and a refusal if somebody changes what is about to be written. */
const IMPORT_TRANSACTION = {
  isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
  maxWait: MAX_WAIT_MS,
  timeout: IMPORT_TIMEOUT_MS,
} as const;
/** Holds the lock for as long as the import may take. */
const LOCK_TRANSACTION = {
  maxWait: MAX_WAIT_MS,
  timeout: IMPORT_TIMEOUT_MS + 2 * MAX_WAIT_MS,
} as const;
/** Somebody changed, in the meantime, a row that the import was about to write. */
const WRITE_CONFLICT = 'P2034';

type Tx = Prisma.TransactionClient;
type School = Pick<Tenant, 'id' | 'timezone'>;

/**
 * Reads an export and, with `apply`, writes it: the whole of it, or nothing. Without
 * `apply` the database itself refuses any write.
 */
export async function runImport(
  prisma: PrismaClient,
  options: ImportOptions & { dataDir: string },
  now: Date = new Date(),
): Promise<ImportReport> {
  const content = await readExport(options.dataDir);
  // Slow on purpose: never inside a transaction.
  const password = randomBytes(PASSWORD_BYTES).toString('base64url');
  const passwordHash = options.apply ? await bcrypt.hash(password, BCRYPT_ROUNDS) : '';
  try {
    return await prisma.$transaction(async (guard) => {
      const school = await findSchool(guard, options);
      await lockSchool(guard, school.id);
      // A transaction of its own: opened before the lock was held, it could miss what
      // the import before this one has just written, and write it again.
      return prisma.$transaction(
        (tx) => importInto(tx, school, content, options, { passwordHash, now }),
        IMPORT_TRANSACTION,
      );
    }, LOCK_TRANSACTION);
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === WRITE_CONFLICT) {
      throw new ImportRefusal(
        "L'école a été modifiée pendant l'import : rien n'a été écrit, recommencez.",
      );
    }
    throw error;
  }
}

async function importInto(
  tx: Tx,
  { id: tenantId, timezone: timeZone }: School,
  content: EducakidsExport,
  options: ImportOptions,
  { passwordHash, now }: { passwordHash: string; now: Date },
): Promise<ImportReport> {
  const { apply, accepted, defaultSex, schoolYear } = options;
  if (!apply) await tx.$executeRaw`SET TRANSACTION READ ONLY`;

  const extractedOn = extractionDay(content.manifest, timeZone, now);
  const today = extractedOn ?? isoDateIn(timeZone, now);
  const files = readPaymentFiles(content, today);
  const year = importYear({
    given: schoolYear,
    extractedOn,
    paymentDays: files.flatMap(({ rows }) => rows.map(({ paidOn }) => paidOn)),
    today: isoDateIn(timeZone, now),
  });
  const school = await loadSnapshot(tx, tenantId, year.schoolYear);
  const plan = buildPlan(content, school, {
    ...{ year, files, today, timeZone, defaultSex },
    newId: createId,
  });
  const report = reportOn(plan, { tenantId, accepted, apply });
  if (apply && report.isAccepted) {
    await applyPlan(tx, plan, { tenantId, passwordHash, accepted, now });
  }
  return report;
}

/** The school named twice, by its address and by its name: one alone is easily mistaken. */
async function findSchool(tx: Tx, { slug, name }: ImportOptions): Promise<School> {
  const school = await tx.tenant.findUnique({
    where: { slug, deletedAt: null },
    select: { id: true, name: true, timezone: true },
  });
  if (!school) {
    throw new ImportRefusal(
      "Aucune école ouverte n'a cette adresse (--slug). Créez-la d'abord dans la console de la plateforme.",
    );
  }
  if (foldName(school.name) !== foldName(name)) {
    throw new ImportRefusal(
      "L'école qui a cette adresse (--slug) porte un autre nom que celui donné avec --name.",
    );
  }
  return school;
}

/** Two imports at once would both find the same payments missing: no index refuses a double. */
export async function lockSchool(tx: Tx, tenantId: string): Promise<void> {
  const key = `educakids-import:${tenantId}`;
  const [lock] = await tx.$queryRaw<{ isFree: boolean }[]>`
    SELECT pg_try_advisory_xact_lock(hashtextextended(${key}, 0)) AS "isFree"`;
  if (!lock?.isFree) throw new ImportRefusal('Un autre import de cette école est en cours.');
}

/** A clock that is ahead would let through payments that are still to come. */
function extractionDay(manifest: Manifest | null, timeZone: string, now: Date): string | null {
  if (!manifest) return null;
  const readAt = new Date(manifest.extractedAt);
  return isoDateIn(timeZone, readAt < now ? readAt : now);
}
