import type { Locale } from '@ecole-saas/shared';
import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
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
import { type NamedColumn, namedColumns } from './named-columns';
import { readImportFile, type SentFile } from './read-import-file';
import { inWordsOf, refusal } from './refusal';
import { getImportEntity, IMPORT_ENTITIES } from './registry';
import { textsForSchool } from './school-texts';
import type { ImportTexts } from './texts';
import type { Sheet } from './workbook/first-sheet';

/** A file holds up to 2000 rows, and each may take several queries. */
const IMPORT_TRANSACTION = { timeout: 60_000, maxWait: 10_000 } as const;
/** Anybody can sign in to a demonstration school: enough to see how it works. */
const MAX_PEOPLE_IN_A_DEMO_FILE = 20;
/** Every error class of the Prisma client is named that way. */
const DATABASE_ERROR_PREFIX = 'PrismaClient';

/** Somebody of the file who gets no account, and why, in words. */
export interface PersonLeftOut extends SkippedPerson {
  message: string;
}

/** Result of a file of people. */
export interface PeopleImportResult extends ImportResult {
  /** Rows left out: the school already knows them, or the file repeats them. */
  skipped: PersonLeftOut[];
  /** How the new people sign in. Shown this once; absent from a trial run. */
  accounts?: AccountCredentials[];
}

/** Who sends the file, and whether it is for real. */
export interface ImportRequest {
  user: AuthenticatedUser;
  dryRun: boolean;
  /** The language of whoever reads the report. */
  locale: Locale;
  meta?: RequestMeta;
}

/** The same, once it is known to which school and with which words. */
interface SchoolImport extends Required<ImportRequest> {
  tenantId: string;
  texts: ImportTexts;
}

/** What a file of a list looks like, to whoever will fill it in. */
export interface ImportModel {
  name: string;
  columns: NamedColumn[];
  texts: ImportTexts;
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
  async listEntities(user: AuthenticatedUser, locale: Locale): Promise<ImportList[]> {
    const { lists } = await textsForSchool(this.prisma, user.tenantId, locale);
    return IMPORT_ENTITIES.filter((e) => e.roles.includes(user.role)).map((e) => ({
      id: e.id,
      label: lists[e.id].label,
      maxRows: e.maxRows ?? MAX_IMPORT_ROWS,
    }));
  }

  async modelOf(entityId: string, user: AuthenticatedUser, locale: Locale): Promise<ImportModel> {
    const entity = this.getEntityOrThrow(entityId, user);
    const texts = await textsForSchool(this.prisma, user.tenantId, locale);
    return {
      name: texts.lists[entity.id].label,
      columns: namedColumns(entity, texts),
      texts,
    };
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
    { meta = {}, ...request }: ImportRequest,
  ): Promise<ImportResult | PeopleImportResult> {
    const { tenantId } = request.user;
    if (!tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const entity = this.getEntityOrThrow(entityId, request.user);
    const texts = await textsForSchool(this.prisma, tenantId, request.locale);
    const toDo = { ...request, meta, tenantId, texts };

    try {
      if (entity.kind === 'pupils') return await this.importPupils(entity, file, toDo);
      const sheet = await readImportFile(file, await this.demoSchools.countedAs(tenantId));
      return entity.kind === 'people'
        ? await this.importPeople(entity, sheet, toDo)
        : await this.importRecords(entity, sheet, toDo);
    } catch (error) {
      throw inWordsOf(texts, this.explained(entityId, error));
    }
  }

  private async importRecords(
    entity: RecordsEntity,
    sheet: Sheet,
    { user, tenantId, texts, dryRun, meta }: SchoolImport,
  ): Promise<ImportResult> {
    const report = (examined: FileExamination, imported = 0): ImportResult => ({
      ...summary(entity, dryRun, sheet, examined.errors.length),
      toImport: examined.toImport,
      imported,
      errors: examined.errors,
      notices: examined.notices,
      ignoredColumns: examined.ignoredColumns,
    });
    if (dryRun) return report(await entity.examine(sheet, { tenantId, texts, db: this.prisma }));

    return this.prisma.$transaction(async (tx) => {
      // Two clicks on « Importer » would both find the lines missing: one at a time.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`import:${tenantId}`}, 0))`;
      const examined = await entity.examine(sheet, { tenantId, texts, db: tx });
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
    request: SchoolImport,
  ): Promise<PeopleImportResult> {
    const { tenantId, texts, dryRun } = request;
    await this.assertDemoSize(tenantId, sheet.lines.length);
    const { rows, errors, ignoredColumns } = entity.read(sheet, texts);
    const people = rows.map(({ row, data }) => ({ row, ...data }));
    const report = (skipped: SkippedPerson[], imported = 0): PeopleImportResult => ({
      ...summary(entity, dryRun, sheet, errors.length),
      toImport: people.length - skipped.length,
      imported,
      errors,
      notices: [],
      ignoredColumns,
      skipped: skipped.map((one) => ({ ...one, message: whyLeftOut(one, texts) })),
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
    request: SchoolImport,
  ): Promise<ImportResult> {
    const { rows, errors, ...report } = await this.pupils.importFile(file, request);
    return {
      entity: entity.id,
      dryRun: request.dryRun,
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
    throw refusal('DEMO_SCHOOL_LIMIT', { max: MAX_PEOPLE_IN_A_DEMO_FILE });
  }

  /**
   * The accounts are open and their passwords are shown only once: a trace that
   * cannot be written must not hide them.
   */
  private async traceAccounts(
    entity: PeopleEntity,
    accounts: readonly AccountCredentials[],
    { user, tenantId, meta }: SchoolImport,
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
    return refusal('IMPORT_FAILED');
  }
}

function whyLeftOut({ email, reason, role }: SkippedPerson, { person }: ImportTexts): string {
  if (reason === 'DUPLICATE_ROW') return person.repeated(email);
  if (reason === 'ACCOUNT_DEACTIVATED') return person.closed(email);
  const known = role && person.roles[role];
  return known ? person.takenAs(email, known) : person.taken(email);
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
