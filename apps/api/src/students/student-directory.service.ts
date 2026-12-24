import { matchesSearch } from '@ecole-saas/shared';
import { Injectable, Logger } from '@nestjs/common';
import { Prisma, StudentStatus } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { MAX_PAGE_SIZE } from '../common/prisma/tenant.extension';
import type {
  StudentDirectoryEntryDto,
  StudentDirectoryQueryDto,
  StudentDirectoryResponseDto,
} from './dto/student-directory.dto';
import { compareByName } from './student-name-search';
import { visibleStudentsWhere } from './student-visibility';

/**
 * Safety limit of one directory answer. The directory is not paginated on
 * purpose (a picker needs everybody); this only protects the API from an absurd
 * volume. Beyond it the answer is cut and flagged `truncated`.
 */
export const STUDENT_DIRECTORY_LIMIT = 5000;

const DIRECTORY_SELECT = {
  id: true,
  firstName: true,
  lastName: true,
  classId: true,
  classroom: true,
  photoUrl: true,
  class: { select: { name: true } },
} satisfies Prisma.StudentSelect;

type DirectoryRow = Prisma.StudentGetPayload<{ select: typeof DIRECTORY_SELECT }>;

/** The current pupils an account may see, in one light answer: pickers, rosters, names. */
@Injectable()
export class StudentDirectoryService {
  private readonly logger = new Logger(StudentDirectoryService.name);

  constructor(private readonly prisma: PrismaService) {}

  async list(
    query: StudentDirectoryQueryDto,
    currentUser: AuthenticatedUser,
  ): Promise<StudentDirectoryResponseDto> {
    const classId = query.classId?.trim();
    const search = query.search?.trim();

    const rows = await this.readRows({
      ...visibleStudentsWhere(currentUser),
      status: StudentStatus.ACTIVE,
      ...(classId ? { classId } : {}),
    });
    const truncated = rows.length > STUDENT_DIRECTORY_LIMIT;
    if (truncated) {
      this.logger.warn(
        `Pupil directory cut at ${STUDENT_DIRECTORY_LIMIT} entries for tenant ${currentUser.tenantId}`,
      );
    }

    // Matched here rather than in SQL: ILIKE does not see through accents.
    const items = rows
      .slice(0, STUDENT_DIRECTORY_LIMIT)
      .filter((row) => !search || matchesSearch(`${row.firstName} ${row.lastName}`, search))
      .sort(compareByName)
      .map(toEntry);

    return { items, total: items.length, ...(truncated ? { truncated } : {}) };
  }

  /**
   * Reads step by step because the tenant guard silently caps every query at
   * MAX_PAGE_SIZE rows, and stops once the safety limit is passed. `id` makes
   * the order total: without it, namesakes could be skipped or read twice.
   */
  private async readRows(where: Prisma.StudentWhereInput): Promise<DirectoryRow[]> {
    let rows: DirectoryRow[] = [];
    let step: DirectoryRow[];
    do {
      step = await this.prisma.student.findMany({
        where,
        select: DIRECTORY_SELECT,
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }, { id: 'asc' }],
        skip: rows.length,
        take: MAX_PAGE_SIZE,
      });
      rows = [...rows, ...step];
    } while (step.length === MAX_PAGE_SIZE && rows.length <= STUDENT_DIRECTORY_LIMIT);
    return rows;
  }
}

function toEntry(row: DirectoryRow): StudentDirectoryEntryDto {
  return {
    id: row.id,
    firstName: row.firstName,
    lastName: row.lastName,
    classId: row.classId,
    className: row.class?.name ?? (row.classroom || null),
    photoUrl: row.photoUrl,
  };
}
