import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import type { Attendance, Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { rosterOf } from '../students/student-roster';
import { cleanNote, compareWithStored, type Correction } from './attendance-changes';
import { AttendanceNoticesService, type StatusChange } from './attendance-notices.service';
import { toAttendanceDto } from './attendance.mapper';
import { fromDateColumn, toDateColumn } from './classroom/calendar-day';
import { findClassOfSchool, schoolOf } from './classroom/school-checks';
import { refuseDayToCome } from './classroom/school-clock';
import { waitForTurn } from './classroom/turn';
import type {
  AttendanceEntryDto,
  AttendanceResponseDto,
  BulkAttendanceDto,
  UpdateAttendanceDto,
} from './dto/attendance.dto';

type StoredEntry = Attendance & { class: { deletedAt: Date | null } | null };

/** Where and by whom the lines being written are recorded. */
interface Sheet {
  tenantId: string;
  classId: string | null;
  day: string;
  author: AuthenticatedUser;
  meta: RequestMeta;
}

/**
 * Two saves of the same day wait for each other: both would otherwise read the
 * same previous status, and tell the parents twice.
 */
const turnOf = (tenantId: string, day: string): string => `attendance:${tenantId}:${day}`;

/**
 * Writes the roll call. Only the lines that differ from what is stored are
 * written and signed, a correction keeps a trace of what it replaces, and the
 * parents hear only of what changed.
 */
@Injectable()
export class AttendanceRecorderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
    private readonly notices: AttendanceNoticesService,
  ) {}

  /** Saves the sheet of a class for a day, and gives back its lines as stored. */
  async saveSheet(
    { classId, date: day, entries }: BulkAttendanceDto,
    author: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<AttendanceResponseDto[]> {
    const tenantId = schoolOf(author);
    const sheet: Sheet = { tenantId, classId, day, author, meta };
    const ofThePupils = {
      tenantId,
      date: toDateColumn(day),
      studentId: { in: entries.map((entry) => entry.studentId) },
    } satisfies Prisma.AttendanceWhereInput;

    const { lines, changes } = await this.prisma.$transaction(async (tx) => {
      await refuseDayToCome(tx, tenantId, day);
      await waitForTurn(tx, turnOf(tenantId, day));
      await findClassOfSchool(tx, tenantId, classId);
      const stored = await tx.attendance.findMany({
        where: ofThePupils,
        include: { class: { select: { deletedAt: true } } },
      });
      await this.assertPupilsOnSheet(tx, tenantId, classId, entries, stored);
      return {
        changes: await this.write(tx, sheet, entries, stored),
        lines: await tx.attendance.findMany({ where: ofThePupils }),
      };
    });

    this.notices.schedule(sheet, changes);
    const lineOf = new Map(lines.map((line) => [line.studentId, line]));
    return entries.flatMap(({ studentId }) => {
      const line = lineOf.get(studentId);
      return line ? [toAttendanceDto(line)] : [];
    });
  }

  /** Corrects one line, on whichever sheet it was recorded. */
  async correctLine(
    id: string,
    asked: UpdateAttendanceDto,
    author: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<AttendanceResponseDto> {
    const tenantId = schoolOf(author);
    const { day, line, change } = await this.prisma.$transaction(async (tx) => {
      const found = await this.findLine(tx, tenantId, id);
      const day = fromDateColumn(found.date);
      await waitForTurn(tx, turnOf(tenantId, day));

      const stored = await this.findLine(tx, tenantId, id);
      const correction = compareWithStored(stored, asked, stored.classId);
      if (!correction) return { day, line: stored, change: null };
      const sheet: Sheet = { tenantId, classId: stored.classId, day, author, meta };
      await this.correct(tx, sheet, [{ id, ...correction }]);
      return { day, line: await this.findLine(tx, tenantId, id), change: correction.trace };
    });

    const sheet = { tenantId, classId: line.classId, day };
    this.notices.schedule(sheet, change ? [change] : []);
    return toAttendanceDto(line);
  }

  private async findLine(
    tx: Prisma.TransactionClient,
    tenantId: string,
    id: string,
  ): Promise<Attendance> {
    const line = await tx.attendance.findFirst({ where: { id, tenantId } });
    if (!line) {
      throw new NotFoundException({
        code: 'ATTENDANCE_NOT_FOUND',
        message: 'Ce pointage est introuvable.',
      });
    }
    return line;
  }

  /** A sheet holds the pupils of the class, and those recorded on it before they left the class. */
  private async assertPupilsOnSheet(
    tx: Prisma.TransactionClient,
    tenantId: string,
    classId: string,
    entries: readonly AttendanceEntryDto[],
    stored: readonly StoredEntry[],
  ): Promise<void> {
    const alreadyOnSheet = new Set(
      stored.filter((line) => line.classId === classId).map((line) => line.studentId),
    );
    const others = entries.map((e) => e.studentId).filter((id) => !alreadyOnSheet.has(id));
    const known = await tx.student.count({
      where: { ...rosterOf(tenantId, classId), id: { in: others } },
    });
    if (known !== others.length) {
      throw new BadRequestException({
        code: 'STUDENT_NOT_IN_CLASS',
        message: 'La liste contient un élève qui ne fait pas partie de cette classe. Rechargez-la.',
      });
    }
  }

  private async write(
    tx: Prisma.TransactionClient,
    sheet: Sheet,
    entries: readonly AttendanceEntryDto[],
    stored: readonly StoredEntry[],
  ): Promise<StatusChange[]> {
    const storedOf = new Map(stored.map((line) => [line.studentId, line]));
    const isRecordedElsewhere = (line: StoredEntry): boolean =>
      line.classId !== sheet.classId && line.class !== null && line.class.deletedAt === null;

    const firstTime = entries.filter((entry) => !storedOf.has(entry.studentId));
    const corrections = entries.flatMap((entry) => {
      const line = storedOf.get(entry.studentId);
      if (!line || isRecordedElsewhere(line)) return [];
      const correction = compareWithStored(line, entry, sheet.classId);
      return correction ? [{ id: line.id, ...correction }] : [];
    });

    await this.recordFirstTime(tx, sheet, firstTime);
    await this.correct(tx, sheet, corrections);
    return [
      ...firstTime.map(({ studentId, status }) => ({ studentId, from: null, to: status })),
      ...corrections.map(({ trace }) => trace),
    ];
  }

  private async recordFirstTime(
    tx: Prisma.TransactionClient,
    { tenantId, classId, day, author }: Sheet,
    entries: readonly AttendanceEntryDto[],
  ): Promise<void> {
    if (entries.length === 0) return;
    await tx.attendance.createMany({
      data: entries.map(({ studentId, status, notes }) => ({
        id: createId(),
        tenantId,
        studentId,
        classId,
        date: toDateColumn(day),
        status,
        notes: cleanNote(notes) ?? null,
        recordedById: author.id,
      })),
    });
  }

  private async correct(
    tx: Prisma.TransactionClient,
    { tenantId, classId, day, author, meta }: Sheet,
    corrections: readonly (Correction & { id: string })[],
  ): Promise<void> {
    if (corrections.length === 0) return;
    for (const { id, data } of corrections) {
      await tx.attendance.update({
        where: { id, tenantId },
        data: { ...data, recordedById: author.id },
      });
    }
    await this.audit.record(
      {
        action: 'attendance.corrected',
        resource: 'attendance',
        metadata: { classId, date: day, changes: corrections.map(({ trace }) => trace) },
      },
      author,
      meta,
      tx,
    );
  }
}
