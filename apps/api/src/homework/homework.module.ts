import { Module } from '@nestjs/common';

import { ClassroomModule } from '../attendance/classroom/classroom.module';
import { FamilyHomeworkService } from './family-homework.service';
import { HomeworkTrackingService } from './homework-tracking.service';
import { HomeworkController } from './homework.controller';
import { HomeworkService } from './homework.service';

/** Devoirs (TAF). */
@Module({
  imports: [ClassroomModule],
  controllers: [HomeworkController],
  providers: [HomeworkService, HomeworkTrackingService, FamilyHomeworkService],
})
export class HomeworkModule {}
