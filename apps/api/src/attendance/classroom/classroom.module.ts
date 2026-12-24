import { Module } from '@nestjs/common';

import { FamilyNoticesService } from './family-notices.service';
import { SchoolFilesService } from './school-files.service';

/**
 * What the modules of the classroom share: attendance, journal, activities,
 * homework, observations, discipline.
 */
@Module({
  providers: [FamilyNoticesService, SchoolFilesService],
  exports: [FamilyNoticesService, SchoolFilesService],
})
export class ClassroomModule {}
