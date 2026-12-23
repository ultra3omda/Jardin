import { Module } from '@nestjs/common';

import { FamilyNoticesService } from './family-notices.service';

/**
 * What the modules of the classroom share: attendance, journal, activities,
 * homework, observations, discipline.
 */
@Module({
  providers: [FamilyNoticesService],
  exports: [FamilyNoticesService],
})
export class ClassroomModule {}
