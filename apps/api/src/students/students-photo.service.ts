import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Student } from '@prisma/client';

import { SchoolFilesService, type UploadSlot } from '../attendance/classroom/school-files.service';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import type { AnnouncedFile } from '../common/r2/announced-file';
import { STUDENT_NOT_FOUND } from './student-visibility';

type Pupil = Pick<Student, 'id' | 'tenantId'>;

const folderOf = ({ tenantId, id }: Pupil) => `students/${tenantId}/${id}`;

/**
 * The photo of a pupil goes straight from the browser to our storage; its address
 * is then saved with `PATCH /students/:id`.
 */
@Injectable()
export class StudentsPhotoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly files: SchoolFilesService,
  ) {}

  async getPhotoUploadUrl(
    id: string,
    file: AnnouncedFile,
    { tenantId }: AuthenticatedUser,
  ): Promise<UploadSlot> {
    if (!tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });

    const pupil = await this.prisma.student.findFirst({
      where: { id, tenantId, deletedAt: null },
      select: { id: true, tenantId: true },
    });
    if (!pupil) throw new NotFoundException(STUDENT_NOT_FOUND);
    return this.files.openPhotoUpload({ tenantId, folder: folderOf(pupil) }, file);
  }

  /** The photo already there may be sent back; a new one is a file sent for this pupil. */
  assertOwn(address: string | null | undefined, pupil: Pupil & Pick<Student, 'photoUrl'>): void {
    if (!address || address === pupil.photoUrl) return;
    this.files.assertUploaded([address], folderOf(pupil));
  }
}
