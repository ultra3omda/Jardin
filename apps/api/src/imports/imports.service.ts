import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { DemoSchoolsService } from '../common/demo/demo-schools.service';
import { PrismaService } from '../common/prisma/prisma.service';
import {
  BulkAccountsService,
  type AccountCredentials,
  type SkippedPerson,
} from '../users/accounts/bulk-accounts.service';
import type { ImportEntityDef, ImportResult, ImportRowError } from './import-types';
import { readImportFile, type SentFile } from './read-import-file';
import { getImportEntity, IMPORT_ENTITIES } from './registry';
import { isPeopleEntity, type PeopleEntityDef } from './registry/people.entities';
import type { Sheet } from './workbook/first-sheet';

/** A file holds up to 2000 rows, and each may take several queries. */
const IMPORT_TRANSACTION = { timeout: 60_000, maxWait: 10_000 } as const;
/** Anybody can sign in to a demonstration school: enough to see how it works. */
const MAX_PEOPLE_IN_A_DEMO_FILE = 20;
/** Every error class of the Prisma client is named that way. */
const DATABASE_ERROR_PREFIX = 'PrismaClient';

interface ValidRow<TRow> {
  /** 1-based data row (excludes header), as in {@link ImportRowError}. */
  row: number;
  data: TRow;
}

/** Result of a file of people. */
export interface PeopleImportResult extends ImportResult {
  /** Rows left out: the school already knows them, or the file repeats them. */
  skipped: SkippedPerson[];
  /** How the new people sign in. Shown this once; absent from a trial run. */
  accounts?: AccountCredentials[];
}

@Injectable()
export class ImportsService {
  private readonly logger = new Logger(ImportsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly bulkAccounts: BulkAccountsService,
    private readonly demoSchools: DemoSchoolsService,
  ) {}

  /** Entities the current user is allowed to import (for the UI menu). */
  listEntities(user: AuthenticatedUser): { id: string; label: string }[] {
    return IMPORT_ENTITIES.filter((e) => e.roles.includes(user.role)).map((e) => ({
      id: e.id,
      label: e.label,
    }));
  }

  getEntityOrThrow(id: string, user: AuthenticatedUser): ImportEntityDef {
    const entity = getImportEntity(id);
    if (!entity) throw new NotFoundException({ code: 'IMPORT_ENTITY_UNKNOWN' });
    if (!entity.roles.includes(user.role)) {
      throw new ForbiddenException({ code: 'IMPORT_ENTITY_FORBIDDEN' });
    }
    return entity;
  }

  /**
   * Validate (and optionally insert) an uploaded file for an entity.
   * Atomic: any row error ⇒ 0 insert. dryRun=true validates only.
   */
  async run(
    entityId: string,
    file: SentFile,
    dryRun: boolean,
    user: AuthenticatedUser,
  ): Promise<ImportResult | PeopleImportResult> {
    if (!user.tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const entity = this.getEntityOrThrow(entityId, user);
    const school = await this.demoSchools.countedAs(user.tenantId);
    const records = byTitle(await readImportFile(file, school));
    if (isPeopleEntity(entity)) await this.assertDemoSize(user.tenantId, records.length);

    try {
      return isPeopleEntity(entity)
        ? await this.importPeople(entity, records, dryRun, user, user.tenantId)
        : await this.importRows(entity, records, dryRun, user, user.tenantId);
    } catch (e) {
      throw this.toImportFailure(entityId, e);
    }
  }

  private async assertDemoSize(tenantId: string, people: number): Promise<void> {
    if (people <= MAX_PEOPLE_IN_A_DEMO_FILE || !(await this.demoSchools.isDemo(tenantId))) return;
    throw new ForbiddenException({
      code: 'DEMO_SCHOOL_LIMIT',
      message: `L'école de démonstration accepte ${MAX_PEOPLE_IN_A_DEMO_FILE} personnes par fichier. Gardez-en quelques-unes, puis réessayez.`,
    });
  }

  /** Inserts atomically. A thrown row (e.g. missing parent/class) rolls back all. */
  private async importRows(
    entity: ImportEntityDef,
    records: Record<string, string>[],
    dryRun: boolean,
    user: AuthenticatedUser,
    tenantId: string,
  ): Promise<ImportResult> {
    const { rows, result } = this.validate(entity, records, dryRun);
    if (dryRun || result.errors.length > 0) return result;

    const imported = await this.prisma.$transaction(
      (tx) =>
        entity.insert(
          rows.map(({ data }) => data),
          { tenantId, user, tx },
        ),
      IMPORT_TRANSACTION,
    );
    await this.writeAudit(entity.id, user, imported);
    return { ...result, imported };
  }

  /** Opens an account for each row, and gives back who was left out and why. */
  private async importPeople(
    entity: PeopleEntityDef,
    records: Record<string, string>[],
    dryRun: boolean,
    user: AuthenticatedUser,
    tenantId: string,
  ): Promise<PeopleImportResult> {
    const { rows, result } = this.validate(entity, records, dryRun);
    const people = rows.map(({ row, data }) => ({ row, ...data }));
    if (dryRun || result.errors.length > 0) {
      return { ...result, skipped: await this.bulkAccounts.findSkipped(tenantId, people) };
    }

    const { accounts, skipped } = await this.bulkAccounts.create(
      tenantId,
      entity.accountRole,
      people,
    );
    await this.writeAudit(entity.id, user, accounts.length);
    return { ...result, imported: accounts.length, skipped, accounts };
  }

  private validate<TRow>(
    entity: ImportEntityDef<TRow>,
    records: Record<string, string>[],
    dryRun: boolean,
  ): { rows: ValidRow<TRow>[]; result: ImportResult } {
    // Map header labels → schema keys (templates use human labels).
    const labelToKey = new Map(entity.columns.map((c) => [c.label.toLowerCase(), c.key]));
    const knownKeys = new Set(entity.columns.map((c) => c.key));

    const errors: ImportRowError[] = [];
    const rows: ValidRow<TRow>[] = [];

    records.forEach((rec, idx) => {
      const remapped: Record<string, string> = {};
      for (const [header, value] of Object.entries(rec)) {
        const key = knownKeys.has(header) ? header : labelToKey.get(header.trim().toLowerCase());
        if (key) remapped[key] = value;
      }
      const parsed = entity.rowSchema.safeParse(remapped);
      if (parsed.success) {
        rows.push({ row: idx + 1, data: parsed.data });
      } else {
        const first = parsed.error.issues[0];
        errors.push({
          row: idx + 1,
          message: `${first.path.join('.') || 'ligne'} : ${first.message}`,
        });
      }
    });

    return {
      rows,
      result: {
        entity: entity.id,
        total: records.length,
        valid: rows.length,
        imported: 0,
        dryRun,
        errors,
      },
    };
  }

  /**
   * The explanation of a refused row goes to the user. The text of a database
   * error does not: it quotes the query, in English.
   */
  private toImportFailure(entityId: string, error: unknown): BadRequestException {
    if (error instanceof Error && !error.name.startsWith(DATABASE_ERROR_PREFIX)) {
      return new BadRequestException({ code: 'IMPORT_FAILED', message: error.message });
    }
    const reason = error instanceof Prisma.PrismaClientKnownRequestError ? error.code : 'unknown';
    this.logger.error(`import ${entityId} refused by the database (${reason})`);
    return new BadRequestException({
      code: 'IMPORT_FAILED',
      message:
        "L'import a échoué et rien n'a été enregistré. Vérifiez le fichier et réessayez ; " +
        'si le problème persiste, contactez le support.',
    });
  }

  private async writeAudit(entity: string, user: AuthenticatedUser, imported: number): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          id: createId(),
          action: 'import.completed',
          resource: `import:${entity}`,
          tenantId: user.tenantId,
          userId: user.id,
          metadata: { entity, imported },
        },
      });
    } catch (err) {
      this.logger.error(`audit import.completed failed: ${String(err)}`);
    }
  }
}

/** Each line by title. Of two columns of the same title, the first one counts. */
function byTitle({ headers, lines }: Sheet): Record<string, string>[] {
  const columns = headers.map((header, index) => [header, index] as const).reverse();
  return lines.map(({ cells }) =>
    Object.fromEntries(columns.map(([header, index]) => [header, cells[index] ?? ''])),
  );
}
