import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { toDateColumn } from '../attendance/classroom/calendar-day';
import { schoolOf } from '../attendance/classroom/school-checks';
import { SchoolFilesService } from '../attendance/classroom/school-files.service';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import type {
  DailyLogResponseDto,
  JournalPhotoUploadResponseDto,
  ListJournalQueryDto,
  ListJournalResponseDto,
} from './dto/journal.dto';
import { journalFolder } from './journal-writer.service';
import { toDailyLogDto, WITH_PUPIL } from './journal.mapper';

const PHOTO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

/** Reads the daily journal; JournalWriterService writes it. */
@Injectable()
export class JournalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: SchoolFilesService,
  ) {}

  async getPhotoUploadUrl(
    contentType: string,
    user: AuthenticatedUser,
  ): Promise<JournalPhotoUploadResponseDto> {
    const tenantId = schoolOf(user);
    const ext = PHOTO_EXT[contentType];
    if (!ext) {
      throw new BadRequestException({
        code: 'PHOTO_CONTENT_TYPE_FORBIDDEN',
        message: 'Choisissez une photo au format JPEG, PNG ou WebP.',
      });
    }
    return this.files.openUpload(journalFolder(tenantId), contentType, ext);
  }

  private async parentStudentIds(tenantId: string, parentUserId: string): Promise<string[]> {
    const rows = await this.prisma.parentStudent.findMany({
      where: { tenantId, parentUserId },
      select: { studentId: true },
    });
    return rows.map((r) => r.studentId);
  }

  async list(
    { studentId, classId, date, page, pageSize }: ListJournalQueryDto,
    user: AuthenticatedUser,
  ): Promise<ListJournalResponseDto> {
    const tenantId = schoolOf(user);
    const where: Prisma.DailyLogEntryWhereInput = {
      tenantId,
      deletedAt: null,
      ...(studentId ? { studentId } : {}),
      ...(date ? { date: toDateColumn(date) } : {}),
      ...(classId ? { student: { classId } } : {}),
    };
    if (user.role === 'PARENT') {
      const ids = await this.parentStudentIds(tenantId, user.id);
      where.studentId = studentId && ids.includes(studentId) ? studentId : { in: ids };
    }
    const [entries, total] = await Promise.all([
      this.prisma.dailyLogEntry.findMany({
        where,
        include: WITH_PUPIL,
        orderBy: [
          { date: 'desc' },
          { student: { lastName: 'asc' } },
          { student: { firstName: 'asc' } },
          { id: 'asc' },
        ],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.dailyLogEntry.count({ where }),
    ]);
    return { items: entries.map(toDailyLogDto), total };
  }

  async getById(id: string, user: AuthenticatedUser): Promise<DailyLogResponseDto> {
    const tenantId = schoolOf(user);
    const entry = await this.prisma.dailyLogEntry.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: WITH_PUPIL,
    });
    if (!entry) {
      throw new NotFoundException({
        code: 'DAILY_LOG_NOT_FOUND',
        message: 'Cette entrée du journal est introuvable.',
      });
    }
    if (user.role === 'PARENT') {
      const ids = await this.parentStudentIds(tenantId, user.id);
      if (!ids.includes(entry.studentId)) {
        throw new ForbiddenException({
          code: 'STUDENT_NOT_OWNED_BY_PARENT',
          message: "Cet élève n'est pas rattaché à votre compte.",
        });
      }
    }
    return toDailyLogDto(entry);
  }
}
