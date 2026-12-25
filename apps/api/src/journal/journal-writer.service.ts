import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import type { DailyLogEntry, Prisma } from '@prisma/client';

import { fromDateColumn, toDateColumn } from '../attendance/classroom/calendar-day';
import { findClassOfSchool, schoolOf } from '../attendance/classroom/school-checks';
import { refuseDayToCome } from '../attendance/classroom/school-clock';
import { SchoolFilesService } from '../attendance/classroom/school-files.service';
import { waitForTurn } from '../attendance/classroom/turn';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { rosterOf } from '../students/student-roster';
import type {
  CreateDailyLogDto,
  DailyLogResponseDto,
  GroupJournalDto,
  ListJournalResponseDto,
  UpdateDailyLogDto,
} from './dto/journal.dto';
import {
  changedFields,
  filledFields,
  isEmpty,
  NO_CONTENT,
  saysSomething,
  sentFields,
  traceOf,
  type JournalContent,
} from './journal-content';
import { JournalNoticesService } from './journal-notices.service';
import { toDailyLogDto, WITH_PUPIL } from './journal.mapper';

interface Addition {
  studentId: string;
  content: Partial<JournalContent>;
}

/** The day being written, and by whom. */
interface Page {
  tenantId: string;
  day: string;
  author: AuthenticatedUser;
  meta: RequestMeta;
}

export function journalFolder(tenantId: string): string {
  return `journal/${tenantId}`;
}

/**
 * Writes the daily journal. A child has one entry a day, completed as the day
 * goes: what several people add ends up in it, whoever saves first.
 */
@Injectable()
export class JournalWriterService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
    private readonly files: SchoolFilesService,
    private readonly notices: JournalNoticesService,
  ) {}

  /** Adds to the day of one child. */
  async save(
    { studentId, date: day, ...content }: CreateDailyLogDto,
    author: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<DailyLogResponseDto> {
    const tenantId = schoolOf(author);
    const addition = { studentId, content: filledFields(content) };
    if (isEmpty(addition.content)) {
      throw new BadRequestException({
        code: 'JOURNAL_ENTRY_EMPTY',
        message: "Notez au moins une chose sur la journée de l'enfant.",
      });
    }
    const entry = await this.prisma.$transaction(async (tx) => {
      const pupil = await tx.student.findFirst({
        where: { id: studentId, tenantId, deletedAt: null },
        select: { id: true },
      });
      if (!pupil) {
        throw new NotFoundException({
          code: 'STUDENT_NOT_FOUND',
          message: "Cet élève est introuvable ou a quitté l'école.",
        });
      }
      await this.write(tx, { tenantId, day, author, meta }, [addition]);
      return tx.dailyLogEntry.findFirstOrThrow({
        where: { tenantId, studentId, date: toDateColumn(day) },
        include: WITH_PUPIL,
      });
    });
    this.notices.schedule(tenantId, day, [studentId]);
    return toDailyLogDto(entry);
  }

  /**
   * Writes the day of many children of a class at once: all of it is saved, or
   * nothing. A field left out is kept as it is; one sent empty is erased.
   */
  async saveGroup(
    { classId, date: day, entries }: GroupJournalDto,
    author: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<ListJournalResponseDto> {
    const tenantId = schoolOf(author);
    const additions = entries
      .map(({ studentId, ...content }) => ({ studentId, content: sentFields(content) }))
      .filter(({ content }) => !isEmpty(content));
    const studentIds = additions.map(({ studentId }) => studentId);
    const described = additions.filter(({ content }) => saysSomething(content));

    const written = await this.prisma.$transaction(async (tx) => {
      await findClassOfSchool(tx, tenantId, classId);
      await this.assertPupilsOfClass(tx, tenantId, classId, studentIds);
      await this.write(tx, { tenantId, day, author, meta }, additions);
      return tx.dailyLogEntry.findMany({
        where: {
          tenantId,
          date: toDateColumn(day),
          studentId: { in: studentIds },
          deletedAt: null,
        },
        include: WITH_PUPIL,
      });
    });
    this.notices.schedule(
      tenantId,
      day,
      described.map(({ studentId }) => studentId),
    );
    return { items: written.map(toDailyLogDto), total: written.length };
  }

  /** Corrects an entry: a field sent empty is erased. */
  async update(
    id: string,
    dto: UpdateDailyLogDto,
    author: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<DailyLogResponseDto> {
    const tenantId = schoolOf(author);
    return this.prisma.$transaction(async (tx) => {
      const stored = await this.findEntry(tx, tenantId, id);
      const changes = changedFields(stored, dto);
      this.assertPhotoIsOurs(tenantId, changes);
      const entry = await tx.dailyLogEntry.update({
        where: { id, tenantId },
        data: changes,
        include: WITH_PUPIL,
      });
      const page = { tenantId, day: fromDateColumn(stored.date), author, meta };
      if (!isEmpty(changes)) {
        await this.trace(tx, 'journal.updated', page, [traceOf(stored, changes)]);
      }
      return toDailyLogDto(entry);
    });
  }

  async remove(id: string, author: AuthenticatedUser, meta: RequestMeta): Promise<void> {
    const tenantId = schoolOf(author);
    await this.prisma.$transaction(async (tx) => {
      const stored = await this.findEntry(tx, tenantId, id);
      await tx.dailyLogEntry.update({ where: { id, tenantId }, data: { deletedAt: new Date() } });
      const page = { tenantId, day: fromDateColumn(stored.date), author, meta };
      await this.trace(tx, 'journal.deleted', page, [traceOf(stored)]);
    });
  }

  private async findEntry(
    tx: Prisma.TransactionClient,
    tenantId: string,
    id: string,
  ): Promise<DailyLogEntry> {
    const entry = await tx.dailyLogEntry.findFirst({ where: { id, tenantId, deletedAt: null } });
    if (!entry) {
      throw new NotFoundException({
        code: 'DAILY_LOG_NOT_FOUND',
        message: 'Cette entrée du journal est introuvable.',
      });
    }
    return entry;
  }

  private async assertPupilsOfClass(
    tx: Prisma.TransactionClient,
    tenantId: string,
    classId: string,
    studentIds: string[],
  ): Promise<void> {
    const known = await tx.student.count({
      where: { ...rosterOf(tenantId, classId), id: { in: studentIds } },
    });
    if (known !== studentIds.length) {
      throw new BadRequestException({
        code: 'STUDENT_NOT_IN_CLASS',
        message: 'La liste contient un élève qui ne fait pas partie de cette classe. Rechargez-la.',
      });
    }
  }

  private async write(
    tx: Prisma.TransactionClient,
    page: Page,
    additions: readonly Addition[],
  ): Promise<void> {
    const { tenantId, day } = page;
    await refuseDayToCome(tx, tenantId, day);
    await waitForTurn(tx, `journal:${tenantId}:${day}`);
    const stored = await tx.dailyLogEntry.findMany({
      where: {
        tenantId,
        date: toDateColumn(day),
        studentId: { in: additions.map(({ studentId }) => studentId) },
      },
    });
    const storedOf = new Map(stored.map((entry) => [entry.studentId, entry]));

    const traces: Prisma.InputJsonObject[] = [];
    for (const { studentId, content } of additions) {
      const previous = storedOf.get(studentId);
      if (previous && !previous.deletedAt) {
        const changes = changedFields(previous, content);
        this.assertPhotoIsOurs(tenantId, changes);
        if (isEmpty(changes)) continue;
        await tx.dailyLogEntry.update({ where: { id: previous.id, tenantId }, data: changes });
        traces.push(traceOf(previous, changes));
      } else if (saysSomething(content)) {
        this.assertPhotoIsOurs(tenantId, content);
        await this.open(tx, page, { studentId, content }, previous?.id);
      }
    }
    if (traces.length > 0) await this.trace(tx, 'journal.updated', page, traces);
  }

  /** Written again after a deletion, the row is used again: what was removed does not come back. */
  private async open(
    tx: Prisma.TransactionClient,
    { tenantId, day, author }: Page,
    { studentId, content }: Addition,
    deletedId: string | undefined,
  ): Promise<void> {
    const written = { ...NO_CONTENT, ...content, authorId: author.id };
    if (deletedId) {
      const data = { ...written, deletedAt: null };
      await tx.dailyLogEntry.update({ where: { id: deletedId, tenantId }, data });
      return;
    }
    const whose = { id: createId(), tenantId, studentId, date: toDateColumn(day) };
    await tx.dailyLogEntry.create({ data: { ...whose, ...written } });
  }

  /** Only a new address is checked: entries written before the rule can still be corrected. */
  private assertPhotoIsOurs(tenantId: string, { photoUrl }: Partial<JournalContent>): void {
    if (photoUrl) this.files.assertUploaded([photoUrl], journalFolder(tenantId));
  }

  private async trace(
    tx: Prisma.TransactionClient,
    action: 'journal.updated' | 'journal.deleted',
    { day, author, meta }: Page,
    entries: Prisma.InputJsonObject[],
  ): Promise<void> {
    const metadata = { date: day, entries };
    await this.audit.record({ action, resource: 'journal', metadata }, author, meta, tx);
  }
}
