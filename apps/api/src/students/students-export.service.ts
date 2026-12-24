import { ForbiddenException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import type { ExportedStudentsDto } from './dto/student-export.dto';
import { contactAddress } from './student-file';

const EXPORTED_COLUMNS = {
  lastName: true,
  firstName: true,
  classroom: true,
  parentEmail: true,
  dateOfBirth: true,
} satisfies Prisma.StudentSelect;

/**
 * A list of children that leaves the application. The rows come from here, not
 * from what the screen already holds, so that every export says who took which
 * pupils and when: the first question asked after a leak.
 */
@Injectable()
export class StudentsExportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
  ) {}

  async export(
    studentIds: readonly string[],
    currentUser: AuthenticatedUser,
    meta?: RequestMeta,
  ): Promise<ExportedStudentsDto> {
    const { tenantId } = currentUser;
    if (!tenantId) {
      throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    }
    const pupils = await this.prisma.student.findMany({
      where: { tenantId, id: { in: [...new Set(studentIds)] } },
      select: { id: true, ...EXPORTED_COLUMNS },
      orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
    });
    if (pupils.length === 0) return { items: [] };

    await this.audit.record(
      {
        action: 'student.exported',
        resource: 'student',
        metadata: {
          count: pupils.length,
          columns: Object.keys(EXPORTED_COLUMNS),
          studentIds: pupils.map(({ id }) => id),
        },
      },
      currentUser,
      meta,
    );
    return {
      items: pupils.map(({ id: _id, dateOfBirth, parentEmail, ...pupil }) => ({
        ...pupil,
        parentEmail: contactAddress(parentEmail),
        dateOfBirth: dateOfBirth.toISOString().slice(0, 10),
      })),
    };
  }
}
