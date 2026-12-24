import type { Locale } from '@ecole-saas/shared';
import { ForbiddenException, Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { DemoSchoolsService } from '../common/demo/demo-schools.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { namedColumns } from '../imports/named-columns';
import { readLines } from '../imports/read-rows';
import { inWordsOf, refusal } from '../imports/refusal';
import { STUDENTS_ENTITY } from '../imports/registry/students.entity';
import { textsForSchool } from '../imports/school-texts';
import type { ImportTexts } from '../imports/texts';
import { type LinkAuthor, ParentLinksService } from '../parent-relations/parent-links.service';
import { type BulkImportResponseDto, ImportVerdict } from './dto/bulk-import.dto';
import { type ExaminedLine, examinePupils } from './import/examine-pupils';
import { pupilRow } from './import/import-row';
import { type ImportTable, readTable } from './import/import-table';
import { registerPupils } from './import/register-pupils';

/**
 * V2 — Import en masse des élèves (CSV ou Excel).
 * Décision : 1 erreur sur n'importe quelle ligne = 0 insert (atomique).
 * dryRun=true (défaut) → verdict sur chaque ligne, aucun insert.
 * Limites : 1000 lignes / 5 MB par upload.
 */
const MAX_ROWS = 1000;
const MEGABYTE = 1024 * 1024;
export const MAX_PUPILS_FILE_BYTES = 5 * MEGABYTE;

/** A school of a thousand pupils takes a few queries, but large ones. */
const IMPORT_TRANSACTION = { timeout: 60_000, maxWait: 10_000 } as const;

type SentFile = Pick<Express.Multer.File, 'buffer' | 'originalname'>;

export interface PupilsImportRequest {
  user: AuthenticatedUser;
  dryRun: boolean;
  /** The language of whoever reads the report. */
  locale: Locale;
  meta?: RequestMeta;
}

@Injectable()
export class StudentsBulkImportService {
  private readonly logger = new Logger(StudentsBulkImportService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly parentLinks: ParentLinksService,
    private readonly audit: AuditTrailService,
    private readonly demoSchools: DemoSchoolsService,
  ) {}

  async importFile(file: SentFile, request: PupilsImportRequest): Promise<BulkImportResponseDto> {
    const { tenantId } = request.user;
    if (!tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    const texts = await textsForSchool(this.prisma, tenantId, request.locale);
    try {
      return await this.importTable(await this.read(file, tenantId), tenantId, texts, request);
    } catch (error) {
      throw inWordsOf(texts, error);
    }
  }

  private async read({ buffer, originalname }: SentFile, tenantId: string): Promise<ImportTable> {
    if (buffer.byteLength > MAX_PUPILS_FILE_BYTES) {
      throw refusal('CSV_TOO_LARGE', { megabytes: MAX_PUPILS_FILE_BYTES / MEGABYTE });
    }
    const school = await this.demoSchools.countedAs(tenantId);
    const table = await readTable(buffer, originalname, { maxLines: MAX_ROWS, school });
    if (table.lines.length === 0) throw refusal('EMPTY_FILE');
    if (table.lines.length > MAX_ROWS) throw refusal('CSV_TOO_MANY_ROWS', { max: MAX_ROWS });
    return table;
  }

  private async importTable(
    table: ImportTable,
    tenantId: string,
    texts: ImportTexts,
    { dryRun, user, meta = {} }: PupilsImportRequest,
  ): Promise<BulkImportResponseDto> {
    const reader = { columns: namedColumns(STUDENTS_ENTITY, texts), rowSchema: pupilRow };
    const { lines, ignoredColumns, titleOf } = readLines(reader, table, texts);
    const wording = { texts, titleOf };
    const report = (examined: readonly ExaminedLine[], imported: number) => ({
      dryRun,
      imported,
      ...countLines(examined, texts),
      ignoredColumns,
    });

    if (dryRun) return report(await examinePupils(this.prisma, tenantId, lines, wording), 0);

    return this.prisma.$transaction(async (tx) => {
      // Two clicks on « Importer » would both find the pupils missing: one at a time.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`student-import:${tenantId}`}, 0))`;
      const examined = await examinePupils(tx, tenantId, lines, wording);
      const imported = await this.register(tx, tenantId, examined, { actor: user, meta });
      return report(examined, imported);
    }, IMPORT_TRANSACTION);
  }

  /** All the new pupils, or nobody while a line is wrong. */
  private async register(
    tx: Prisma.TransactionClient,
    tenantId: string,
    examined: readonly ExaminedLine[],
    author: LinkAuthor,
  ): Promise<number> {
    const newPupils = examined.flatMap(({ newPupil }) => (newPupil ? [newPupil] : []));
    const isWrong = examined.some(({ verdict }) => verdict === ImportVerdict.ERROR);
    if (isWrong || newPupils.length === 0) return 0;

    const { studentIds, links } = await registerPupils(tx, tenantId, newPupils);
    await this.parentLinks.openMany(tx, links, 'student_imported', author);
    await this.audit.record(
      {
        action: 'student.bulk_imported',
        resource: 'student',
        metadata: { rowCount: studentIds.length, studentIds },
      },
      author.actor,
      author.meta,
      tx,
    );
    this.logger.log(`bulk import: ${studentIds.length} rows for tenant ${tenantId}`);
    return studentIds.length;
  }
}

function countLines(
  examined: readonly ExaminedLine[],
  { separator }: ImportTexts,
): Pick<BulkImportResponseDto, 'errors' | 'known' | 'rows' | 'valid'> {
  const withVerdict = (verdict: ImportVerdict) =>
    examined.filter((line) => line.verdict === verdict);
  return {
    valid: withVerdict(ImportVerdict.NEW).length,
    known: withVerdict(ImportVerdict.KNOWN).length,
    errors: withVerdict(ImportVerdict.ERROR).map(({ line, messages }) => ({
      row: line,
      message: messages.join(separator),
    })),
    rows: examined.map(({ line, name, verdict, messages }) => ({
      row: line,
      name,
      verdict,
      messages,
    })),
  };
}
