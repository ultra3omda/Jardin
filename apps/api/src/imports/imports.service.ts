import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { DemoSchoolsService } from '../common/demo/demo-schools.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { ImportVerdict } from '../students/dto/bulk-import.dto';
import { StudentsBulkImportService } from '../students/students-bulk-import.service';
import {
  type AccountCredentials,
  BulkAccountsService,
  type SkippedPerson,
} from '../users/accounts/bulk-accounts.service';
import { MAX_IMPORT_ROWS } from './file-parse.util';
import type {
  FileExamination,
  ImportEntity,
  ImportList,
  ImportResult,
  PeopleEntity,
  PupilsEntity,
  RecordsEntity,
} from './import-types';
import { readImportFile, type SentFile } from './read-import-file';
import { getImportEntity, IMPORT_ENTITIES } from './registry';
import type { Sheet } from './workbook/first-sheet';

/** A file holds up to 2000 rows, and each may take several queries. */
const IMPORT_TRANSACTION = { timeout: 60_000, maxWait: 10_000 } as const;
/** Anybody can sign in to a demonstration school: enough to see how it works. */
const MAX_PEOPLE_IN_A_DEMO_FILE = 20;
/** Every error class of the Prisma client is named that way. */
const DATABASE_ERROR_PREFIX = 'PrismaClient';

/** Result of a file of people. */
export interface PeopleImportResult extends ImportResult {
  /** Rows left out: the school already knows them, or the file repeats them. */
  skipped: SkippedPerson[];
  /** How the new people sign in. Shown this once; absent from a trial run. */
  accounts?: AccountCredentials[];
}

/** Who sends the file, to which school, and whether it is for real. */
interface ImportRequest {
  user: AuthenticatedUser;
  tenantId: string;
  dryRun: boolean;
  meta: RequestMeta;
}

@Injectable()
export class ImportsService {
  private readonly logger = new Logger(ImportsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly bulkAccounts: BulkAccountsService,
    private readonly pupils: StudentsBulkImportService,
    private readonly demoSchools: DemoSchoolsService,
    private readonly audit: AuditTrailService,
  ) {}

  /** Entities the current user is allowed to import (for the UI menu). */
  listEntities(user: AuthenticatedUser): ImportList[] {
    return IMPORT_ENTITIES.filter((e) => e.roles.includes(user.role)).map((e) => ({
      id: e.id,
      label: e.label,
      maxRows: e.maxRows ?? MAX_IMPORT_ROWS,
    }));
  }

  getEntityOrThrow(id: string, user: AuthenticatedUser): ImportEntity {
    const entity = getImportEntity(id);
    if (!entity) throw new NotFoundException({ code: 'IMPORT_ENTITY_UNKNOWN' });
    if (!entity.roles.includes(user.role)) {
      throw new ForbiddenException({ code: 'IMPORT_ENTITY_FORBIDDEN' });
    }
    return entity;
  }

  /**
   * Says what a file would do (`dryRun`), or does it. A single line to correct
   * and nothing at all is written.
   */
  async run(
    entityId: string,
    file: SentFile,
    dryRun: boolean,
    user: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<ImportResult | PeopleImportResult> {
    const { tenantId } = user;
    if (!tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const entity = this.getEntityOrThrow(entityId, user);
    const request = { user, tenantId, dryRun, meta };

    try {
      if (entity.kind === 'pupils') return await this.importPupils(entity, file, request);
      const sheet = await readImportFile(file, await this.demoSchools.countedAs(tenantId));
      return entity.kind === 'people'
        ? await this.importPeople(entity, sheet, request)
        : await this.importRecords(entity, sheet, request);
    } catch (error) {
      throw this.explained(entityId, error);
    }
  }

  private async importRecords(
    entity: RecordsEntity,
    sheet: Sheet,
    { user, tenantId, dryRun, meta }: ImportRequest,
  ): Promise<ImportResult> {
    const report = (examined: FileExamination, imported = 0): ImportResult => ({
      ...summary(entity, dryRun, sheet, examined.errors.length),
      toImport: examined.toImport,
      imported,
      errors: examined.errors,
      notices: examined.notices,
      ignoredColumns: examined.ignoredColumns,
    });
    if (dryRun) return report(await entity.examine(sheet, { tenantId, db: this.prisma }));

    return this.prisma.$transaction(async (tx) => {
      // Two clicks on « Importer » would both find the lines missing: one at a time.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`import:${tenantId}`}, 0))`;
      const examined = await entity.examine(sheet, { tenantId, db: tx });
      if (examined.errors.length > 0) return report(examined);
      const records = await examined.write();
      if (records.length > 0) {
        const event = importEvent(entity, records.length, { records });
        await this.audit.record(event, user, meta, tx);
      }
      return report(examined, records.length);
    }, IMPORT_TRANSACTION);
  }

  /** Opens an account for each row, and gives back who was left out and why. */
  private async importPeople(
    entity: PeopleEntity,
    sheet: Sheet,
    request: ImportRequest,
  ): Promise<PeopleImportResult> {
    const { tenantId, dryRun } = request;
    await this.assertDemoSize(tenantId, sheet.lines.length);
    const { rows, errors, ignoredColumns } = entity.read(sheet);
    const people = rows.map(({ row, data }) => ({ row, ...data }));
    const report = (skipped: SkippedPerson[], imported = 0): PeopleImportResult => ({
      ...summary(entity, dryRun, sheet, errors.length),
      toImport: people.length - skipped.length,
      imported,
      errors,
      notices: [],
      ignoredColumns,
      skipped,
    });
    if (dryRun || errors.length > 0) {
      return report(await this.bulkAccounts.findSkipped(tenantId, people));
    }

    const { accounts, skipped } = await this.bulkAccounts.create(
      tenantId,
      entity.accountRole,
      people,
    );
    await this.traceAccounts(entity, accounts, request);
    return { ...report(skipped, accounts.length), accounts };
  }

  private async importPupils(
    entity: PupilsEntity,
    file: SentFile,
    { user, dryRun, meta }: ImportRequest,
  ): Promise<ImportResult> {
    const { rows, errors, ...report } = await this.pupils.importFile(file, dryRun, user, meta);
    return {
      entity: entity.id,
      dryRun,
      total: rows.length,
      valid: rows.length - errors.length,
      toImport: report.valid,
      imported: report.imported,
      errors,
      notices: rows
        .filter(({ verdict, messages }) => verdict !== ImportVerdict.ERROR && messages.length > 0)
        .map(({ row, messages }) => ({ row, message: messages.join(' ') })),
      ignoredColumns: report.ignoredColumns,
    };
  }

  private async assertDemoSize(tenantId: string, people: number): Promise<void> {
    if (people <= MAX_PEOPLE_IN_A_DEMO_FILE || !(await this.demoSchools.isDemo(tenantId))) return;
    throw new ForbiddenException({
      code: 'DEMO_SCHOOL_LIMIT',
      message: `L'école de démonstration accepte ${MAX_PEOPLE_IN_A_DEMO_FILE} personnes par fichier. Gardez-en quelques-unes, puis réessayez.`,
    });
  }

  /**
   * The accounts are open and their passwords are shown only once: a trace that
   * cannot be written must not hide them.
   */
  private async traceAccounts(
    entity: PeopleEntity,
    accounts: readonly AccountCredentials[],
    { user, tenantId, meta }: ImportRequest,
  ): Promise<void> {
    if (accounts.length === 0) return;
    try {
      const opened = await this.prisma.user.findMany({
        where: { tenantId, email: { in: accounts.map(({ email }) => email) } },
        select: { id: true },
      });
      const accountIds = opened.map(({ id }) => id);
      await this.audit.record(importEvent(entity, accounts.length, { accountIds }), user, meta);
    } catch (error) {
      this.logger.error(`audit import.completed failed: ${String(error)}`);
    }
  }

  /**
   * What is wrong with the file is said as it is. The text of a database error is
   * not: it quotes the query, in English.
   */
  private explained(entityId: string, error: unknown): unknown {
    if (!(error instanceof Error) || !error.name.startsWith(DATABASE_ERROR_PREFIX)) return error;
    const reason = error instanceof Prisma.PrismaClientKnownRequestError ? error.code : 'unknown';
    this.logger.error(`import ${entityId} refused by the database (${reason})`);
    return new BadRequestException({
      code: 'IMPORT_FAILED',
      message:
        "L'import a échoué et rien n'a été enregistré. Vérifiez le fichier et réessayez ; " +
        'si le problème persiste, contactez le support.',
    });
  }
}

function summary(entity: ImportEntity, dryRun: boolean, { lines }: Sheet, inError: number) {
  return { entity: entity.id, dryRun, total: lines.length, valid: lines.length - inError };
}

function importEvent(entity: ImportEntity, imported: number, written: Prisma.InputJsonObject) {
  return {
    action: 'import.completed',
    resource: `import:${entity.id}`,
    metadata: { entity: entity.id, imported, ...written },
  };
}
