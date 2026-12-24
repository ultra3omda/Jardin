import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  PayloadTooLargeException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { DemoSchoolsService } from '../common/demo/demo-schools.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { type LinkAuthor, ParentLinksService } from '../parent-relations/parent-links.service';
import { type BulkImportResponseDto, ImportVerdict } from './dto/bulk-import.dto';
import { type ExaminedLine, examinePupils, type ReadLine } from './import/examine-pupils';
import { type ColumnMap, readHeader, toCells } from './import/import-columns';
import { readRow } from './import/import-row';
import { type ImportTable, readTable, type TableLine } from './import/import-table';
import { registerPupils } from './import/register-pupils';

/**
 * V2 — Import en masse des élèves (CSV ou Excel).
 * Décision : 1 erreur sur n'importe quelle ligne = 0 insert (atomique).
 * dryRun=true (défaut) → verdict sur chaque ligne, aucun insert.
 * Limites : 1000 lignes / 5 MB par upload.
 */
const MAX_ROWS = 1000;
const MAX_BYTES = 5 * 1024 * 1024;

/** A school of a thousand pupils takes a few queries, but large ones. */
const IMPORT_TRANSACTION = { timeout: 60_000, maxWait: 10_000 } as const;

@Injectable()
export class StudentsBulkImportService {
  private readonly logger = new Logger(StudentsBulkImportService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly parentLinks: ParentLinksService,
    private readonly audit: AuditTrailService,
    private readonly demoSchools: DemoSchoolsService,
  ) {}

  async importFile(
    file: Pick<Express.Multer.File, 'buffer' | 'originalname'>,
    dryRun: boolean,
    currentUser: AuthenticatedUser,
    meta: RequestMeta = {},
  ): Promise<BulkImportResponseDto> {
    const { tenantId } = currentUser;
    if (!tenantId) {
      throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    }
    if (file.buffer.byteLength > MAX_BYTES) {
      throw new PayloadTooLargeException({
        code: 'CSV_TOO_LARGE',
        message: `Fichier trop volumineux (max ${MAX_BYTES / 1024 / 1024} Mo).`,
      });
    }
    const table = await readTable(file.buffer, file.originalname, {
      maxLines: MAX_ROWS,
      school: await this.demoSchools.countedAs(tenantId),
    });
    refuseSize(table);
    const columns = readHeader(table.headers);
    const lines = table.lines.map((line) => readLine(line, columns, table.headers.length));

    if (dryRun) {
      const examined = await examinePupils(this.prisma, tenantId, lines);
      return toReport(examined, columns, { dryRun, imported: 0 });
    }

    return this.prisma.$transaction(async (tx) => {
      // Two clicks on « Importer » would both find the pupils missing: one at a time.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`student-import:${tenantId}`}, 0))`;
      const examined = await examinePupils(tx, tenantId, lines);
      const author = { actor: currentUser, meta };
      const imported = await this.register(tx, tenantId, examined, author);
      return toReport(examined, columns, { dryRun, imported });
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

function refuseSize({ lines }: ImportTable): void {
  if (lines.length === 0) {
    throw new BadRequestException({
      code: 'EMPTY_FILE',
      message: 'Le fichier ne contient aucun élève.',
    });
  }
  if (lines.length > MAX_ROWS) {
    throw new BadRequestException({
      code: 'CSV_TOO_MANY_ROWS',
      message: `Ce fichier a plus de ${MAX_ROWS} lignes : importez-en ${MAX_ROWS} au plus à la fois.`,
    });
  }
}

function readLine({ line, cells }: TableLine, columns: ColumnMap, width: number): ReadLine {
  const values = toCells(cells, columns);
  const name = `${values.firstName} ${values.lastName}`.trim();
  // A separator inside an address shifts all the cells after it: nothing can be trusted.
  const isShifted = cells.slice(width).some((cell) => cell !== '');
  const read = isShifted
    ? {
        problems: [
          `La ligne a ${cells.length} colonnes au lieu de ${width} : mettez entre guillemets le texte qui contient le séparateur.`,
        ],
      }
    : readRow(values);
  return { line, name, read };
}

function toReport(
  examined: readonly ExaminedLine[],
  { ignored }: ColumnMap,
  outcome: Pick<BulkImportResponseDto, 'dryRun' | 'imported'>,
): BulkImportResponseDto {
  const withVerdict = (verdict: ImportVerdict) =>
    examined.filter((line) => line.verdict === verdict);
  return {
    ...outcome,
    valid: withVerdict(ImportVerdict.NEW).length,
    known: withVerdict(ImportVerdict.KNOWN).length,
    errors: withVerdict(ImportVerdict.ERROR).map(({ line, messages }) => ({
      row: line,
      message: messages.join(' ; '),
    })),
    rows: examined.map(({ line, name, verdict, messages }) => ({
      row: line,
      name,
      verdict,
      messages,
    })),
    ignoredColumns: ignored,
  };
}
