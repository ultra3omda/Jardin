import { Module } from '@nestjs/common';

import { ClassroomModule } from '../attendance/classroom/classroom.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ObservationNoticesService } from './observation-notices.service';
import { ObservationWritingService } from './observation-writing.service';
import { ObservationsController } from './observations.controller';
import { ObservationsService } from './observations.service';

/** G3 — Observations structurées. */
@Module({
  imports: [ClassroomModule, NotificationsModule],
  controllers: [ObservationsController],
  providers: [ObservationsService, ObservationWritingService, ObservationNoticesService],
})
export class ObservationsModule {}
